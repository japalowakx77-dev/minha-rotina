import {
  CATEGORIES, RECIPES, RECIPE_GROUP_LABEL, FREEZER_GROUPS, SHOPPING, EXPENSE_CATEGORIES,
  STORE_BUDGET_CENTS, FOOD_SAFETY, seedDay,
} from './data.js';
import {
  STORAGE_KEY, defaultState, normalizeState, tasksFor, fillText, cycleInfo, prepDate, addDays,
  diffDays, weekdayMon, mondayOf, todayLocal, dowName, dowShort, ddmm, longDate, waterLiters,
  newId, parseBRL, fmtBRL, norm, validateBackup, isValidDate,
  weightSummary, parseKg, fmtKg, applyOpsToAllDays, taskPatch,
} from './logic.js';
import {
  isNative, syncReminders, permissionStatus, requestPermission, openExactAlarmSettings,
  testReminder, onResume, shareBackup,
} from './native.js';

const NATIVE = isNative();
const APK_URL = 'https://github.com/japalowakx77-dev/minha-rotina/releases/latest/download/minha-rotina.apk';
let reminderInfo = null; // { display, exact, count }
let syncTimer = null;
function scheduleSync(delay = 1200) {
  if (!NATIVE) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const r = await syncReminders(state);
      reminderInfo = { ...(reminderInfo || {}), count: r.count ?? 0, reason: r.reason || null, exact: r.exact };
    } catch (e) {
      console.warn('avisos', e);
      reminderInfo = { ...(reminderInfo || {}), reason: 'erro' };
    }
    if (ui.tab === 'dados') render();
  }, delay);
}

// ---------------------------------------------------------------- estado
let state = load();
let storageOk = true;
const ui = {
  tab: 'hoje',
  date: todayLocal(),
  weekStart: null,
  freezerKey: null,
  recipeQuery: '',
  recipeGroup: 'todos',
  shopCycle: null,
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.warn('Falha ao ler dados', e);
    return defaultState();
  }
}

function save(msg) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const back = localStorage.getItem(STORAGE_KEY);
    if (back === null) throw new Error('não gravou');
    storageOk = true;
    if (msg) toast(msg);
    scheduleSync();
    return true;
  } catch (e) {
    storageOk = false;
    toast('Não foi possível salvar no aparelho. Suas alterações estão só nesta tela. Exporte uma cópia na aba Dados.', true);
    render();
    return false;
  }
}

// ---------------------------------------------------------------- DOM helpers
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'checked' || k === 'value' || k === 'disabled' || k === 'selected') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const $ = (sel) => document.querySelector(sel);
const S = (s) => fillText(s, state.settings);

function toast(text, isError = false) {
  const box = $('#toast');
  box.textContent = text;
  box.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { box.className = 'toast'; }, isError ? 7000 : 2500);
}

// ---------------------------------------------------------------- modal
function openModal(title, bodyNodes, { wide = false, onClose } = {}) {
  closeModal();
  const close = () => { closeModal(); onClose && onClose(); };
  const dialog = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal-head' },
      h('h2', null, title),
      h('button', { class: 'icon-btn', 'aria-label': 'Fechar', onclick: close }, '✕')),
    h('div', { class: 'modal-body' }, bodyNodes));
  const backdrop = h('div', { class: 'backdrop', id: 'modal', onclick: (e) => { if (e.target === backdrop) close(); } }, dialog);
  document.body.append(backdrop);
  document.body.classList.add('no-scroll');
  const first = dialog.querySelector('input, select, textarea, button:not(.icon-btn)');
  (first || dialog.querySelector('button')).focus();
}
function closeModal() {
  const m = $('#modal');
  if (m) m.remove();
  document.body.classList.remove('no-scroll');
}
function confirmDialog(title, text, okLabel = 'Confirmar', danger = false) {
  return new Promise((resolve) => {
    const prev = $('#modal');
    if (prev) prev.style.display = 'none';
    const done = (v) => { box.remove(); if (prev) prev.style.display = ''; resolve(v); };
    const box = h('div', { class: 'backdrop confirm', onclick: (e) => { if (e.target === box) done(false); } },
      h('div', { class: 'modal small', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal-head' }, h('h2', null, title)),
        h('div', { class: 'modal-body' },
          h('p', null, text),
          h('div', { class: 'row end' },
            h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Cancelar'),
            h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => done(true) }, okLabel)))));
    document.body.append(box);
    box.querySelector('.btn.ghost').focus();
  });
}

// ---------------------------------------------------------------- receitas
const BASE_IDS = new Set(RECIPES.map((r) => r.id));
function allRecipes() {
  return RECIPES.map((r) => state.recipeOverrides[r.id] || r).concat(state.customRecipes || []);
}
function getRecipe(id) {
  if (state.recipeOverrides[id]) return state.recipeOverrides[id];
  return RECIPES.find((r) => r.id === id) || (state.customRecipes || []).find((r) => r.id === id) || null;
}
const isFreezable = (r) => r && (r.group === 'salgado' || r.group === 'doce' || r.group === 'refeicao' || r.freezable);

function recipeView(r) {
  const custom = !BASE_IDS.has(r.id);
  const edited = !custom && !!state.recipeOverrides[r.id];
  return h('article', { class: 'recipe' },
    h('p', { class: 'muted' }, `${RECIPE_GROUP_LABEL[r.group] || ''}${r.yieldText ? ' · Rende: ' + r.yieldText : ''}${custom ? ' · minha receita' : ''}${edited ? ' · editada' : ''}`),
    h('div', { class: 'row wrap' },
      h('button', { class: 'chip-btn', onclick: () => recipeForm(r) }, '✏️ Editar'),
      (state.stock[r.id] || 0) > 0 ? h('span', { class: 'pill' }, `❄️ ${state.stock[r.id]} no freezer`) : null,
      custom ? h('button', { class: 'chip-btn', onclick: async () => {
        if (!(await confirmDialog('Apagar receita', `Apagar "${r.title}"? As atividades ligadas a ela perdem o link.`, 'Apagar', true))) return;
        state.customRecipes = state.customRecipes.filter((x) => x.id !== r.id);
        delete state.stock[r.id];
        save('Receita apagada.'); closeModal(); render();
      } }, '🗑 Apagar') : null,
      edited ? h('button', { class: 'chip-btn', onclick: async () => {
        if (!(await confirmDialog('Voltar ao original', `Desfazer suas mudanças em "${r.title}"?`, 'Voltar ao original'))) return;
        delete state.recipeOverrides[r.id]; save('Receita original restaurada.'); closeModal(); render();
      } }, '↩️ Original') : null),
    r.ingredients.length ? h('h3', null, 'Ingredientes') : null,
    h('ul', null, r.ingredients.map((i) => h('li', null, i))),
    r.steps.length ? h('h3', null, 'Modo de preparo') : null,
    h('ol', null, r.steps.map((i) => h('li', null, i))),
    r.freezer ?h('div', { class: 'note c-prep' }, h('strong', null, '❄️ Conservação: '), r.freezer) : null,
    r.reheat ? h('div', { class: 'note c-water' }, h('strong', null, '🔥 Descongelar/aquecer: '), r.reheat) : null,
    r.notes ? h('div', { class: 'note c-family' }, h('strong', null, '💡 Atenção: '), r.notes) : null,
  );
}
function openRecipes(ids) {
  const list = ids.map((id) => getRecipe(id)).filter(Boolean);
  if (!list.length) { toast('Essa receita foi apagada.', true); return; }
  if (list.length === 1) { openModal(list[0].title, recipeView(list[0])); return; }
  openModal('Receitas', list.map((r) => h('section', { class: 'recipe-block' }, h('h2', { class: 'recipe-title' }, r.title), recipeView(r))));
}

function recipeForm(recipe) {
  const isNew = !recipe;
  const r = recipe || { id: newId('C'), title: '', group: 'salgado', yieldText: '', ingredients: [], steps: [], freezer: '', reheat: '', notes: '' };
  const form = h('form', { class: 'task-form', onsubmit: (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const lines = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 80).map((x) => x.slice(0, 1000));
    const nr = {
      ...r,
      title: f.title.value.trim().slice(0, 200),
      group: f.group.value,
      yieldText: f.yield.value.trim().slice(0, 100),
      ingredients: lines(f.ingr.value),
      steps: lines(f.steps.value),
      freezer: f.freezer.value.trim().slice(0, 1000),
      reheat: f.reheat.value.trim().slice(0, 1000),
      notes: f.notes.value.trim().slice(0, 1000),
    };
    if (!nr.title) { toast('Dê um nome para a receita.', true); return; }
    if (BASE_IDS.has(nr.id)) state.recipeOverrides[nr.id] = nr;
    else if (isNew) state.customRecipes = [...(state.customRecipes || []), nr];
    else state.customRecipes = state.customRecipes.map((x) => (x.id === nr.id ? nr : x));
    if (save(isNew ? 'Receita criada.' : 'Receita salva.')) { closeModal(); render(); }
  } },
    h('label', { class: 'field' }, 'Nome', h('input', { name: 'title', type: 'text', required: true, maxlength: '200', value: r.title })),
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, 'Tipo', h('select', { name: 'group' }, Object.entries(RECIPE_GROUP_LABEL).map(([k, v]) => h('option', { value: k, selected: r.group === k }, v)))),
      h('label', { class: 'field' }, 'Rende', h('input', { name: 'yield', type: 'text', maxlength: '100', placeholder: 'Ex.: 8 unidades', value: r.yieldText }))),
    h('label', { class: 'field' }, 'Ingredientes (um por linha)', h('textarea', { name: 'ingr', rows: '6' }, r.ingredients.join('\n'))),
    h('label', { class: 'field' }, 'Modo de preparo (um passo por linha)', h('textarea', { name: 'steps', rows: '6' }, r.steps.join('\n'))),
    h('label', { class: 'field' }, 'Como congelar ou guardar (opcional)', h('textarea', { name: 'freezer', rows: '2' }, r.freezer || '')),
    h('label', { class: 'field' }, 'Como descongelar ou aquecer (opcional)', h('textarea', { name: 'reheat', rows: '2' }, r.reheat || '')),
    h('label', { class: 'field' }, 'Observações (opcional)', h('textarea', { name: 'notes', rows: '2' }, r.notes || '')),
    h('div', { class: 'row end sticky-actions' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => closeModal() }, 'Cancelar'),
      h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Criar receita' : 'Salvar')));
  openModal(isNew ? 'Nova receita' : `Editar: ${r.title}`, form, { wide: true });
}

// ---------------------------------------------------------------- freezer: estoque
function changeStock(id, delta) {
  const cur = state.stock[id] || 0;
  const next = Math.max(0, Math.min(999, cur + delta));
  if (next === cur) return false;
  if (next) state.stock[id] = next; else delete state.stock[id];
  state.stockLog = [...(state.stockLog || []).slice(-300), { date: todayLocal(), recipeId: id, delta: next - cur }];
  save();
  return true;
}
function stockCount() { return Object.values(state.stock || {}).reduce((a, b) => a + b, 0); }

// ---------------------------------------------------------------- tarefas
function triggerLabel(t) {
  if (t.trigger.kind === 'time') return t.trigger.time.replace(':', 'h').replace('h00', 'h');
  return S(t.trigger.label || 'Flexível');
}
function isChecked(date, id) { return !!(state.checks[date] && state.checks[date][id]); }
function setChecked(date, id, v) {
  state.checks[date] = state.checks[date] || {};
  if (v) state.checks[date][id] = true; else delete state.checks[date][id];
  if (!Object.keys(state.checks[date]).length) delete state.checks[date];
  save();
}

function taskItem(date, t, compact = false) {
  const cat = CATEGORIES[t.category] || CATEGORIES.cook;
  const checkable = !t.info;
  const cbId = `cb-${date}-${t.id}`;
  const done = checkable && isChecked(date, t.id);
  const actions = [];
  if (t.recipeIds && t.recipeIds.length) {
    actions.push(h('button', { class: 'chip-btn', onclick: () => openRecipes(t.recipeIds) }, '📖 Ver receita'));
    if (t.category === 'food') {
      for (const rid of t.recipeIds) {
        const n = state.stock[rid] || 0;
        const r = getRecipe(rid);
        if (!n || !r) continue;
        actions.push(h('button', { class: 'chip-btn', 'aria-label': `Tirar 1 ${r.title} do freezer, sobram ${n - 1}`, onclick: () => {
          changeStock(rid, -1); toast(`Tirou 1 ${r.title}. Restam ${n - 1} no freezer.`); render();
        } }, `❄️ Tirar 1 do freezer (${n})`));
      }
    }
  }
  if (t.special === 'prep') {
    actions.push(h('button', { class: 'chip-btn', onclick: () => { ui.freezerKey = null; ui.freezerDate = date; go('freezer'); } }, '❄️ Abrir freezer'));
  }
  return h('li', { class: `task ${cat.cls}${done ? ' done' : ''}${compact ? ' compact' : ''}` },
    checkable
      ? h('input', { type: 'checkbox', id: cbId, class: 'check', checked: done, 'aria-label': `Marcar: ${S(t.title)}`, onchange: (e) => { setChecked(date, t.id, e.target.checked); render(); } })
      : h('span', { class: 'check-placeholder', 'aria-hidden': 'true' }, cat.icon),
    h('div', { class: 'task-main' },
      h('div', { class: 'task-meta' },
        h('span', { class: 'time' }, triggerLabel(t)),
        h('span', { class: 'cat' }, `${cat.icon} ${cat.label}`),
        t.optional ? h('span', { class: 'tag' }, 'opcional') : null),
      h(checkable ? 'label' : 'div', checkable ? { for: cbId, class: 'title' } : { class: 'title' }, S(t.title)),
      t.description && (!compact || t.category === 'food' || t.category === 'shop') ? h('p', { class: 'desc' }, S(t.description)) : null,
      actions.length && !compact ? h('div', { class: 'actions' }, actions) : null,
      actions.length && compact && t.recipeIds?.length ? h('button', { class: 'link-btn', onclick: () => openRecipes(t.recipeIds) }, 'receita') : null,
    ));
}

// ---------------------------------------------------------------- água
function waterCard(date) {
  const bottles = state.water[date] || [false, false, false, false, false];
  const buttons = bottles.map((on, i) => h('button', {
    class: 'drop' + (on ? ' on' : '') + (i === 4 ? ' optional' : ''),
    'aria-pressed': on ? 'true' : 'false',
    'aria-label': `Garrafa ${i + 1} de 600 ml${i === 4 ? ' (opcional)' : ''}`,
    onclick: () => {
      const next = bottles.slice(); next[i] = !next[i];
      if (next.some(Boolean)) state.water[date] = next; else delete state.water[date];
      save(); render();
    },
  }, '💧'));
  return h('section', { class: 'card c-water water' },
    h('div', { class: 'row between' },
      h('h2', null, '💧 Água'),
      h('strong', { class: 'liters', 'aria-live': 'polite' }, `${waterLiters(bottles)} L`)),
    h('div', { class: 'drops' }, buttons),
    h('p', { class: 'muted small' }, 'Cada gotinha é uma garrafa de 600 ml. A quinta é opcional, conforme a sede.'));
}

// ---------------------------------------------------------------- HOJE
function renderHoje() {
  const today = todayLocal();
  const date = ui.date;
  const start = state.settings.startDate;
  const isToday = date === today;
  const { tasks, source, ci } = tasksFor(state, date);
  const wrap = [];

  const rem = state.settings.reminders || {};
  if (NATIVE && !rem.enabled && !rem.asked) {
    wrap.push(h('section', { class: 'card c-water' },
      h('h2', null, '🔔 Quer receber avisos nos horários?'),
      h('p', { class: 'small' }, 'O celular avisa no café, nos lanches, no almoço, às 18h e às 19h, mesmo com o app fechado. Dá para mudar depois na aba Dados.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: () => enableReminders() }, 'Ligar avisos'),
        h('button', { class: 'btn ghost', onclick: () => { state.settings.reminders = { ...rem, asked: true }; save(); render(); } }, 'Agora não'))));
  }

  // Navegação de dia
  const mon = mondayOf(date);
  wrap.push(h('section', { class: 'daynav' },
    h('div', { class: 'row between' },
      h('button', { class: 'icon-btn big', 'aria-label': 'Dia anterior', onclick: () => { ui.date = addDays(date, -1); render(); } }, '‹'),
      h('div', { class: 'center' },
        h('div', { class: 'eyebrow' }, isToday ? 'Hoje' : (date < today ? 'Dia anterior' : 'Visualizando')),
        h('h2', { class: 'date-title' }, longDate(date))),
      h('button', { class: 'icon-btn big', 'aria-label': 'Próximo dia', onclick: () => { ui.date = addDays(date, 1); render(); } }, '›')),
    h('div', { class: 'week-chips', role: 'group', 'aria-label': 'Dias da semana' },
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(mon, i);
        return h('button', {
          class: 'daychip' + (d === date ? ' sel' : '') + (d === today ? ' today' : ''),
          'aria-current': d === date ? 'date' : null,
          onclick: () => { ui.date = d; render(); },
        }, h('span', null, dowShort(d)), h('strong', null, ddmm(d).slice(0, 2)));
      })),
    !isToday ? h('button', { class: 'link-btn', onclick: () => { ui.date = today; render(); } }, 'Voltar para hoje') : null,
  ));

  if (source === 'before') {
    const firstPrep = addDays(start, -1);
    wrap.push(h('section', { class: 'card c-header' },
      h('h2', null, '🌷 Sua programação ainda não começou'),
      h('p', null, `O cardápio de 14 dias começa na ${dowName(start).toLowerCase()}, ${ddmm(start)}.`),
      date <= firstPrep
        ? h('p', null, `Antes disso tem o primeiro preparo do freezer: domingo, ${ddmm(firstPrep)}, por volta das 14h (horário flexível).`)
        : null,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: () => { ui.date = start; render(); } }, `Ver o primeiro dia (${ddmm(start)})`),
        h('button', { class: 'btn', onclick: () => { ui.freezerDate = start; ui.freezerKey = null; go('freezer'); } }, '❄️ Preparo do freezer'))));
    wrap.push(waterCard(date));
    return wrap;
  }

  const checkable = tasks.filter((t) => !t.info);
  const doneCount = checkable.filter((t) => isChecked(date, t.id)).length;
  wrap.push(h('div', { class: 'row between info-line' },
    h('span', { class: 'pill' }, `Semana ${ci.weekIndex + 1} · dia ${ci.cycleDay + 1} de 14 · ciclo ${ci.cycleIndex + 1}`),
    h('span', { class: 'muted small' }, `${doneCount} de ${checkable.length} marcadas`)));
  if (source === 'override') {
    wrap.push(h('p', { class: 'note c-shop small' }, '✏️ Este dia tem uma alteração só para esta data.'));
  }
  wrap.push(h('ul', { class: 'tasks' }, tasks.map((t) => taskItem(date, t))));
  wrap.push(h('div', { class: 'row center wrap' },
    h('button', { class: 'btn', onclick: () => editDay(date) }, '✏️ Editar dia'),
    h('button', { class: 'btn', onclick: () => editDay(date, 'all') }, '🗓️ Editar rotina de todos os dias')));
  wrap.push(waterCard(date));
  wrap.push(h('p', { class: 'muted small center' }, 'Os horários são referências. Um dia diferente do planejado não é falha. 💗'));
  return wrap;
}

// ---------------------------------------------------------------- SEMANA
function renderSemana() {
  const today = todayLocal();
  const start = state.settings.startDate;
  if (!ui.weekStart) ui.weekStart = mondayOf(today < start ? start : today);
  const ws = ui.weekStart;
  const ci = cycleInfo(ws, start);
  const cycleStart = ci ? addDays(start, ci.cycleIndex * 14) : start;
  const nodes = [];
  nodes.push(h('section', { class: 'daynav' },
    h('div', { class: 'row between' },
      h('button', { class: 'icon-btn big', 'aria-label': 'Semana anterior', onclick: () => { ui.weekStart = addDays(ws, -7); render(); } }, '‹'),
      h('div', { class: 'center' },
        h('div', { class: 'eyebrow' }, ci ? `Semana ${ci.weekIndex + 1} · ciclo ${ci.cycleIndex + 1}` : 'Antes do início'),
        h('h2', { class: 'date-title' }, `${ddmm(ws)} a ${ddmm(addDays(ws, 6))}`)),
      h('button', { class: 'icon-btn big', 'aria-label': 'Próxima semana', onclick: () => { ui.weekStart = addDays(ws, 7); render(); } }, '›')),
    h('div', { class: 'row center wrap' },
      h('button', { class: 'btn small' + (ci && ci.weekIndex === 0 ? ' sel' : ''), onclick: () => { ui.weekStart = cycleStart; render(); } }, 'Semana 1'),
      h('button', { class: 'btn small' + (ci && ci.weekIndex === 1 ? ' sel' : ''), onclick: () => { ui.weekStart = addDays(cycleStart, 7); render(); } }, 'Semana 2'),
      h('button', { class: 'btn small ghost', onclick: () => { ui.weekStart = mondayOf(today); render(); } }, 'Esta semana'))));

  const cols = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    const { tasks, source } = tasksFor(state, d);
    cols.push(h('section', { class: 'daycol' + (d === today ? ' today' : ''), id: `col-${d}` },
      h('button', { class: 'daycol-head', onclick: () => { ui.date = d; go('hoje'); }, 'aria-label': `Abrir ${longDate(d)}` },
        h('strong', null, dowName(d)), h('span', null, ddmm(d) + (d === today ? ' · hoje' : '') + (source === 'override' ? ' ✏️' : ''))),
      source === 'before'
        ? h('p', { class: 'muted small pad' }, d === addDays(start, -1) ? '🍪 Primeiro preparo do freezer (14h, flexível).' : 'Antes do início da programação.')
        : h('ul', { class: 'tasks compact' }, tasks.filter((t) => t.id !== 'descanso' && t.id !== 'acordar').map((t) => taskItem(d, t, true))),
      source !== 'before' ? h('button', { class: 'btn small ghost full', onclick: () => editDay(d) }, '✏️ Editar') : null));
  }
  nodes.push(h('div', { class: 'week-scroll', tabindex: '0', 'aria-label': 'Semana, role para os lados' }, cols));
  return nodes;
}

// ---------------------------------------------------------------- FREEZER
function defaultFreezerKey(refDate) {
  // No domingo de preparo (ou antes do início), mostrar a semana que vai começar; nos outros dias, a semana em curso.
  const start = state.settings.startDate;
  const ci = cycleInfo(refDate, start);
  if (!ci) return addDays(start, -1);
  return addDays(refDate, -weekdayMon(refDate) - 1 + (weekdayMon(refDate) === 6 ? 7 : 0));
}
function weekPlan(prep) {
  if (state.freezerPlans[prep]) return state.freezerPlans[prep];
  const ci = cycleInfo(addDays(prep, 1), state.settings.startDate);
  const g = FREEZER_GROUPS[ci ? ci.weekIndex : 0];
  return [...g.savory, ...g.sweet];
}
function recipeSelect(name, filter, placeholder) {
  return h('select', { name, 'aria-label': placeholder },
    h('option', { value: '' }, placeholder),
    Object.entries(RECIPE_GROUP_LABEL).map(([g, label]) => {
      const list = allRecipes().filter((r) => r.group === g && filter(r));
      return list.length ? h('optgroup', { label }, list.map((r) => h('option', { value: r.id }, r.title))) : null;
    }));
}
function renderFreezer() {
  if (!ui.freezerKey) ui.freezerKey = defaultFreezerKey(ui.freezerDate || todayLocal());
  ui.freezerDate = null;
  const prep = ui.freezerKey;
  const from = addDays(prep, 1), to = addDays(prep, 7);
  const ci = cycleInfo(from, state.settings.startDate);
  const plan = weekPlan(prep).filter((id) => getRecipe(id));
  const custom = !!state.freezerPlans[prep];
  const log = state.freezer[prep] || {};
  const setPlan = (ids) => { state.freezerPlans[prep] = ids; save(); render(); };

  // --- estoque
  const stockIds = Object.keys(state.stock || {}).filter((id) => state.stock[id] > 0 && getRecipe(id))
    .sort((a, b) => getRecipe(a).title.localeCompare(getRecipe(b).title, 'pt-BR'));
  const stockSection = h('section', { class: 'card c-water' },
    h('div', { class: 'row between' }, h('h2', null, '🧊 No meu freezer agora'), h('strong', null, `${stockCount()} porções`)),
    stockIds.length
      ? h('ul', { class: 'stock-list' }, stockIds.map((id) => {
        const r = getRecipe(id); const n = state.stock[id];
        return h('li', null,
          h('button', { class: 'link-btn grow left', onclick: () => openRecipes([id]) }, r.title),
          h('button', { class: 'icon-btn round', 'aria-label': `Tirar 1 ${r.title}`, onclick: () => { changeStock(id, -1); render(); } }, '−'),
          h('strong', { class: 'count', 'aria-live': 'polite' }, String(n)),
          h('button', { class: 'icon-btn round', 'aria-label': `Pôr mais 1 ${r.title}`, onclick: () => { changeStock(id, 1); render(); } }, '+'));
      }))
      : h('p', { class: 'small muted' }, 'Vazio por enquanto. Depois de preparar, toque em "Guardar no freezer" na receita ou adicione abaixo.'),
    h('form', { class: 'row wrap add-stock', onsubmit: (ev) => {
      ev.preventDefault();
      const f = ev.target; const id = f.rid.value; const q = parseInt(f.qty.value, 10);
      if (!id) { toast('Escolha a receita.', true); return; }
      if (!(q >= 1 && q <= 99)) { toast('Quantidade de 1 a 99.', true); return; }
      changeStock(id, q); toast(`${q} porção(ões) de ${getRecipe(id).title} no freezer.`); render();
    } },
      recipeSelect('rid', () => true, 'Adicionar ao freezer…'),
      h('input', { name: 'qty', type: 'number', min: '1', max: '99', value: '1', inputmode: 'numeric', class: 'num', 'aria-label': 'Quantidade' }),
      h('button', { class: 'btn small primary', type: 'submit' }, '+ Guardar')));

  // --- plano da semana
  const item = (rid) => {
    const r = getRecipe(rid);
    const e = log[rid] || {};
    const qtyId = `q-${prep}-${rid}`;
    return h('li', { class: 'task c-prep' + (e.done ? ' done' : '') },
      h('span', { class: 'check-placeholder', 'aria-hidden': 'true' }, e.done ? '✅' : (r.group === 'doce' ? '🍫' : '🥟')),
      h('div', { class: 'task-main' },
        h('button', { class: 'link-btn title-btn', onclick: () => openRecipes([rid]) }, r.title),
        h('p', { class: 'desc' }, [r.yieldText ? `Rende ${r.yieldText}.` : '', r.freezer || ''].filter(Boolean).join(' ')),
        r.reheat ? h('p', { class: 'desc' }, `🔥 ${r.reheat}`) : null,
        e.done ? h('p', { class: 'small' }, `✔ Preparado: ${e.portions || 0} porção(ões) guardadas.`) : null,
        h('div', { class: 'row wrap actions' },
          h('label', { class: 'small', for: qtyId }, 'Porções'),
          h('input', { id: qtyId, type: 'number', min: '1', max: '99', inputmode: 'numeric', class: 'num', value: '4' }),
          h('button', { class: 'chip-btn', onclick: () => {
            const q = parseInt(document.getElementById(qtyId).value, 10);
            if (!(q >= 1 && q <= 99)) { toast('Quantidade de 1 a 99.', true); return; }
            changeStock(rid, q);
            state.freezer[prep] = { ...log, [rid]: { done: true, portions: (e.portions || 0) + q } };
            save(`${q} porção(ões) de ${r.title} no freezer.`); render();
          } }, '❄️ Guardar no freezer'),
          h('button', { class: 'icon-btn', 'aria-label': `Tirar ${r.title} do plano`, onclick: () => setPlan(plan.filter((x) => x !== rid)) }, '🗑'))));
  };
  const savory = plan.filter((id) => getRecipe(id).group !== 'doce');
  const sweet = plan.filter((id) => getRecipe(id).group === 'doce');

  return [
    stockSection,
    h('section', { class: 'daynav' },
      h('div', { class: 'row between' },
        h('button', { class: 'icon-btn big', 'aria-label': 'Semana anterior', onclick: () => { ui.freezerKey = addDays(prep, -7); render(); } }, '‹'),
        h('div', { class: 'center' },
          h('div', { class: 'eyebrow' }, ci ? `Preparo · ciclo ${ci.cycleIndex + 1} · semana ${ci.weekIndex + 1}` : 'Preparo'),
          h('h2', { class: 'date-title' }, `Domingo, ${ddmm(prep)}`),
          h('div', { class: 'small muted' }, `para comer de ${ddmm(from)} a ${ddmm(to)}`)),
        h('button', { class: 'icon-btn big', 'aria-label': 'Próxima semana', onclick: () => { ui.freezerKey = addDays(prep, 7); render(); } }, '›')),
      h('div', { class: 'row center' }, h('button', { class: 'link-btn', onclick: () => { ui.freezerKey = defaultFreezerKey(todayLocal()); render(); } }, 'Semana atual'))),
    h('p', { class: 'small' }, 'Escolha o que vai preparar. Depois de pronto, toque em "Guardar no freezer" para somar as porções ao estoque.'),
    h('h2', { class: 'section-title' }, `🥟 Salgados e refeições (${savory.length})`),
    savory.length ? h('ul', { class: 'tasks' }, savory.map(item)) : h('p', { class: 'small muted' }, 'Nenhum salgado no plano.'),
    h('h2', { class: 'section-title' }, `🍫 Doces (${sweet.length})`),
    sweet.length ? h('ul', { class: 'tasks' }, sweet.map(item)) : h('p', { class: 'small muted' }, 'Nenhum doce no plano.'),
    h('form', { class: 'row wrap add-stock', id: 'plan-add', onsubmit: (ev) => {
      ev.preventDefault();
      const id = ev.target.rid.value;
      if (!id) { toast('Escolha a receita.', true); return; }
      if (plan.includes(id)) { toast('Essa receita já está no plano.'); return; }
      setPlan([...plan, id]);
    } },
      recipeSelect('rid', (r) => !plan.includes(r.id), 'Adicionar receita ao plano…'),
      h('button', { class: 'btn small', type: 'submit' }, '+ Adicionar')),
    custom ? h('button', { class: 'link-btn', onclick: async () => {
      if (!(await confirmDialog('Plano original', 'Voltar para as 3 receitas salgadas e 3 doces sugeridas para esta semana?', 'Voltar'))) return;
      delete state.freezerPlans[prep]; save(); render();
    } }, 'Voltar ao plano sugerido') : null,
    h('p', { class: 'small muted' }, 'Quer uma receita nova aqui? Crie em Receitas > Nova receita e ela aparece na lista.'),
    h('section', { class: 'card c-cook small' },
      h('h3', null, 'Passo a passo'),
      h('ol', null,
        h('li', null, 'Confira o que já tem no freezer antes de comprar.'),
        h('li', null, 'Prepare recheios comuns de frango e carne e deixe esfriar.'),
        h('li', null, 'Asse os salgados (menos os que congelam crus). Prepare os doces e porcione.'),
        h('li', null, 'Etiquete com nome e data e toque em "Guardar no freezer".'),
        h('li', null, 'Na hora do lanche, toque em "Tirar 1 do freezer" na tela Hoje.'))),
    h('p', { class: 'note c-water small' }, FOOD_SAFETY),
  ];
}

// ---------------------------------------------------------------- RECEITAS
function renderReceitas() {
  const q = norm(ui.recipeQuery.trim());
  const groups = ['todos', 'minhas', 'salgado', 'doce', 'fresco', 'rapido', 'refeicao'];
  const all = allRecipes();
  const list = all.filter((r) => (ui.recipeGroup === 'todos' || (ui.recipeGroup === 'minhas' ? !BASE_IDS.has(r.id) : r.group === ui.recipeGroup))
    && (!q || norm(r.title + ' ' + r.ingredients.join(' ')).includes(q)));
  const results = h('ul', { class: 'recipe-list', id: 'recipe-results' }, list.map((r) => h('li', null,
    h('button', { class: 'recipe-card', onclick: () => openRecipes([r.id]) },
      h('strong', null, r.title),
      h('span', { class: 'muted small' }, [RECIPE_GROUP_LABEL[r.group], r.yieldText, !BASE_IDS.has(r.id) ? 'minha receita' : '', state.stock[r.id] ? `❄️ ${state.stock[r.id]} no freezer` : ''].filter(Boolean).join(' · '))))));
  if (!list.length) results.append(h('li', { class: 'muted' }, 'Nenhuma receita encontrada.'));
  return [
    h('button', { class: 'btn primary full', onclick: () => recipeForm(null) }, '➕ Nova receita'),
    h('label', { class: 'field' }, 'Buscar receita',
      h('input', { type: 'search', id: 'recipe-search', placeholder: 'Ex.: frango, cookie, pao de queijo', value: ui.recipeQuery,
        oninput: (e) => { ui.recipeQuery = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#recipe-search'); el.focus(); el.setSelectionRange(pos, pos); } })),
    h('div', { class: 'row wrap' }, groups.map((g) => h('button', {
      class: 'btn small' + (ui.recipeGroup === g ? ' sel' : ''), 'aria-pressed': ui.recipeGroup === g ? 'true' : 'false',
      onclick: () => { ui.recipeGroup = g; render(); },
    }, g === 'todos' ? 'Todas' : g === 'minhas' ? 'Minhas' : RECIPE_GROUP_LABEL[g]))),
    h('p', { class: 'muted small' }, `${list.length} de ${all.length} receitas`),
    results,
  ];
}

// ---------------------------------------------------------------- COMPRAS
function shoppingItems() {
  const removed = new Set(state.shopping.removed || []);
  return SHOPPING.map((c, ci) => ({
    cat: c.cat,
    items: c.items.map((name, i) => ({ key: `s${ci}-${i}`, name, custom: false }))
      .concat((state.shopping.custom || []).filter((x) => x.cat === c.cat).map((x) => ({ key: x.id, name: x.name, custom: true })))
      .filter((x) => !removed.has(x.key)),
  }));
}
function renderCompras() {
  const start = state.settings.startDate;
  const today = todayLocal();
  const ci = cycleInfo(today, start);
  if (ui.shopCycle === null) ui.shopCycle = ci ? ci.cycleIndex : 0;
  const cStart = addDays(start, ui.shopCycle * 14);
  const cEnd = addDays(cStart, 13);
  const checks = state.shopping.checks[cStart] || {};
  const toggle = (key, v) => {
    const c = { ...checks };
    if (v) c[key] = true; else delete c[key];
    state.shopping.checks[cStart] = c; save(); render();
  };
  const cats = shoppingItems();
  const total = cats.reduce((n, c) => n + c.items.length, 0);
  const bought = cats.reduce((n, c) => n + c.items.filter((x) => checks[x.key]).length, 0);

  const expenses = state.expenses.filter((e) => e.date >= addDays(cStart, -1) && e.date <= cEnd).sort((a, b) => (a.date < b.date ? -1 : 1));
  const foodTotal = expenses.filter((e) => e.budget === 'food').reduce((n, e) => n + e.amountCents, 0);
  const storeAll = state.expenses.filter((e) => e.budget === 'store').reduce((n, e) => n + e.amountCents, 0);

  const form = h('form', { class: 'card c-cook expense-form', onsubmit: (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const cents = parseBRL(f.valor.value);
    if (cents === null || Number.isNaN(cents) || cents < 0) { toast('Digite um valor válido, por exemplo 123,45.', true); return; }
    if (!isValidDate(f.data.value)) { toast('Escolha uma data válida.', true); return; }
    const cat = EXPENSE_CATEGORIES.find((c) => c.id === f.cat.value);
    state.expenses.push({ id: newId('g'), date: f.data.value, category: cat.id, amountCents: cents, note: f.obs.value.trim().slice(0, 200), budget: cat.budget });
    if (save('Gasto registrado.')) render();
  } },
    h('h3', null, 'Registrar gasto'),
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, 'Data', h('input', { type: 'date', name: 'data', required: true, value: today })),
      h('label', { class: 'field' }, 'Valor pago (R$)', h('input', { type: 'text', name: 'valor', inputmode: 'decimal', placeholder: '0,00', required: true }))),
    h('label', { class: 'field' }, 'Categoria', h('select', { name: 'cat' }, EXPENSE_CATEGORIES.map((c) => h('option', { value: c.id }, c.label)))),
    h('label', { class: 'field' }, 'Observação (opcional)', h('input', { type: 'text', name: 'obs', maxlength: '200' })),
    h('button', { class: 'btn primary', type: 'submit' }, 'Adicionar'));

  return [
    h('section', { class: 'daynav' },
      h('div', { class: 'row between' },
        h('button', { class: 'icon-btn big', 'aria-label': 'Ciclo anterior', disabled: ui.shopCycle === 0, onclick: () => { ui.shopCycle--; render(); } }, '‹'),
        h('div', { class: 'center' }, h('div', { class: 'eyebrow' }, `Ciclo ${ui.shopCycle + 1}`), h('h2', { class: 'date-title' }, `${ddmm(cStart)} a ${ddmm(cEnd)}`)),
        h('button', { class: 'icon-btn big', 'aria-label': 'Próximo ciclo', onclick: () => { ui.shopCycle++; render(); } }, '›'))),
    h('h2', { class: 'section-title' }, `🛒 Lista da quinzena · ${bought} de ${total}`),
    h('p', { class: 'muted small' }, 'Estimativa inicial. Confira o que já tem em casa e compre os perecíveis por semana.'),
    cats.map((c) => h('details', { class: 'shop-cat', open: true },
      h('summary', null, `${c.cat} (${c.items.filter((x) => checks[x.key]).length}/${c.items.length})`),
      h('ul', { class: 'shop-list' }, c.items.map((x) => h('li', { class: checks[x.key] ? 'done' : '' },
        h('input', { type: 'checkbox', class: 'check', id: `sh-${x.key}`, checked: !!checks[x.key], onchange: (e) => toggle(x.key, e.target.checked) }),
        h('label', { for: `sh-${x.key}` }, x.name),
        h('button', { class: 'icon-btn', 'aria-label': `Remover ${x.name}`, onclick: async () => {
          if (!(await confirmDialog('Remover item', `Remover "${x.name}" da lista?`, 'Remover', true))) return;
          if (x.custom) state.shopping.custom = state.shopping.custom.filter((y) => y.id !== x.key);
          else state.shopping.removed = [...(state.shopping.removed || []), x.key];
          save(); render();
        } }, '🗑')))),
      h('form', { class: 'row add-item', onsubmit: (ev) => {
        ev.preventDefault();
        const name = ev.target.item.value.trim().slice(0, 120);
        if (!name) return;
        state.shopping.custom = [...(state.shopping.custom || []), { id: newId('i'), cat: c.cat, name }];
        save(); render();
      } },
        h('input', { type: 'text', name: 'item', placeholder: 'Adicionar item', 'aria-label': `Adicionar item em ${c.cat}`, maxlength: '120' }),
        h('button', { class: 'btn small', type: 'submit' }, '+')))),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn small ghost', onclick: async () => {
        if (!(await confirmDialog('Desmarcar tudo', 'Desmarcar todos os itens da lista deste ciclo?', 'Desmarcar'))) return;
        delete state.shopping.checks[cStart]; save(); render();
      } }, 'Desmarcar tudo'),
      (state.shopping.removed || []).length ? h('button', { class: 'btn small ghost', onclick: () => { state.shopping.removed = []; save(); render(); } }, 'Restaurar itens removidos') : null),

    h('h2', { class: 'section-title' }, '💰 Gastos'),
    h('div', { class: 'grid2' },
      h('div', { class: 'card c-food stat' }, h('span', { class: 'small' }, 'Alimentação neste ciclo'), h('strong', null, fmtBRL(foodTotal))),
      h('div', { class: 'card c-shop stat' }, h('span', { class: 'small' }, 'Loja (orçamento de materiais)'), h('strong', null, `${fmtBRL(storeAll)} de ${fmtBRL(STORE_BUDGET_CENTS)}`))),
    form,
    expenses.length
      ? h('ul', { class: 'expense-list' }, expenses.map((e) => h('li', null,
        h('span', null, ddmm(e.date)),
        h('span', { class: 'grow' }, (EXPENSE_CATEGORIES.find((c) => c.id === e.category)?.label || e.category) + (e.note ? ` · ${e.note}` : '')),
        h('strong', null, fmtBRL(e.amountCents)),
        h('button', { class: 'icon-btn', 'aria-label': 'Excluir gasto', onclick: async () => {
          if (!(await confirmDialog('Excluir gasto', `Excluir ${fmtBRL(e.amountCents)} de ${ddmm(e.date)}?`, 'Excluir', true))) return;
          state.expenses = state.expenses.filter((x) => x.id !== e.id); save(); render();
        } }, '🗑'))))
      : h('p', { class: 'muted small' }, 'Nenhum gasto registrado neste ciclo. Campos vazios não contam como zero.'),
  ];
}

// ---------------------------------------------------------------- PESO
function weightChart(sum) {
  const pts = sum.entries;
  if (pts.length < 2) return h('p', { class: 'small muted' }, 'O gráfico aparece a partir do segundo registro.');
  const W = 340, H = 190, L = 40, R = 12, T = 14, B = 26;
  const t0 = parseISO(pts[0].date), t1 = parseISO(pts[pts.length - 1].date);
  const span = Math.max(1, t1 - t0);
  const goal = Number(sum.goalPerMonth) > 0 ? Number(sum.goalPerMonth) : null;
  const goalEnd = goal ? pts[0].kg - goal * (span / 30.44) : null;
  const vals = pts.map((p) => p.kg).concat(goalEnd !== null ? [goalEnd] : []);
  let lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const x = (d) => L + ((parseISO(d) - t0) / span) * (W - L - R);
  const y = (kg) => T + ((hi - kg) / (hi - lo)) * (H - T - B);
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Peso de ${ddmm(pts[0].date)} a ${ddmm(pts[pts.length - 1].date)}: de ${fmtKg(pts[0].kg)} para ${fmtKg(pts[pts.length - 1].kg)}` });
  const step = (hi - lo) > 8 ? 2 : 1;
  for (let v = lo; v <= hi; v += step) {
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
    const t = el('text', { x: L - 6, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }); t.textContent = String(v); svg.append(t);
  }
  [pts[0], pts[pts.length - 1]].forEach((p, i) => {
    const t = el('text', { x: x(p.date), y: H - 6, class: 'axis', 'text-anchor': i ? 'end' : 'start' }); t.textContent = ddmm(p.date); svg.append(t);
  });
  if (goalEnd !== null) {
    svg.append(el('line', { x1: x(pts[0].date), y1: y(pts[0].kg), x2: x(pts[pts.length - 1].date), y2: y(goalEnd), class: 'goal' }));
    const t = el('text', { x: W - R, y: y(goalEnd) + 16, class: 'axis goal-label', 'text-anchor': 'end' }); t.textContent = 'ritmo da meta'; svg.append(t);
  }
  svg.append(el('polyline', { points: pts.map((p) => `${x(p.date)},${y(p.kg)}`).join(' '), class: 'line' }));
  const tip = h('p', { class: 'chart-tip small', 'aria-live': 'polite' }, 'Toque num ponto para ver o valor.');
  pts.forEach((p) => {
    const g = el('g', { class: 'pt', tabindex: '0' });
    g.append(el('circle', { cx: x(p.date), cy: y(p.kg), r: 14, class: 'hit' }));
    g.append(el('circle', { cx: x(p.date), cy: y(p.kg), r: 4.5, class: 'dot' }));
    const show = () => { tip.textContent = `${ddmm(p.date)}: ${fmtKg(p.kg)}${p.note ? ' · ' + p.note : ''}`; };
    g.addEventListener('click', show); g.addEventListener('mouseenter', show); g.addEventListener('focus', show);
    svg.append(g);
  });
  return h('div', null, svg, tip);
}
function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }

function renderPeso() {
  const w = state.weight;
  const today = todayLocal();
  const sum = weightSummary(w, today);
  const goal = Number(w.goalPerMonth) > 0 ? Number(w.goalPerMonth) : null;
  const nodes = [];

  if (sum.current) {
    const due = sum.nextDue && sum.nextDue <= today;
    nodes.push(h('section', { class: 'card c-header weight-hero' },
      h('div', { class: 'small muted' }, `Último registro · ${ddmm(sum.current.date)}`),
      h('div', { class: 'hero-num' }, fmtKg(sum.current.kg)),
      h('div', { class: 'grid2' },
        h('div', null, h('div', { class: 'small muted' }, 'Desde o início'), h('strong', null, fmtKg(sum.totalChange, true))),
        h('div', null, h('div', { class: 'small muted' }, 'Neste mês'),
          h('strong', null, sum.monthChange === null ? '—' : fmtKg(sum.monthChange, true)),
          goal ? h('div', { class: 'small muted' }, `meta: −${fmtKg(goal)}`) : null)),
      sum.nextDue ? h('p', { class: 'small' }, due ? '⚖️ Já pode registrar o peso de novo.' : `Próxima pesagem sugerida: ${ddmm(sum.nextDue)}`) : null));
  }

  nodes.push(h('form', { class: 'card c-food expense-form', onsubmit: (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const kg = parseKg(f.kg.value);
    if (Number.isNaN(kg)) { toast('Digite o peso em kg, por exemplo 68,4.', true); return; }
    if (!isValidDate(f.data.value) || f.data.value > today) { toast('Escolha uma data até hoje.', true); return; }
    const same = w.entries.find((e) => e.date === f.data.value);
    if (same) { same.kg = kg; same.note = f.obs.value.trim().slice(0, 120); }
    else w.entries.push({ id: newId('p'), date: f.data.value, kg, note: f.obs.value.trim().slice(0, 120) });
    if (save(same ? 'Peso do dia atualizado.' : 'Peso registrado.')) render();
  } },
    h('h2', null, '⚖️ Registrar peso'),
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, 'Data', h('input', { type: 'date', name: 'data', required: true, value: today, max: today })),
      h('label', { class: 'field' }, 'Peso (kg)', h('input', { type: 'text', name: 'kg', inputmode: 'decimal', placeholder: 'Ex.: 68,4', required: true }))),
    h('label', { class: 'field' }, 'Observação (opcional)', h('input', { type: 'text', name: 'obs', maxlength: '120', placeholder: 'Ex.: de manhã, em jejum' })),
    h('button', { class: 'btn primary', type: 'submit' }, 'Salvar')));

  if (sum.entries.length) {
    nodes.push(h('section', { class: 'card' }, h('h2', null, '📈 Evolução'), weightChart(sum)));
  }

  nodes.push(h('form', { class: 'card c-cook expense-form', onsubmit: (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const g = f.goal.value.trim() === '' ? null : Number(f.goal.value.replace(',', '.'));
    if (g !== null && !(g > 0 && g <= 10)) { toast('Meta mensal entre 0,1 e 10 kg, ou deixe em branco.', true); return; }
    const every = parseInt(f.every.value, 10);
    if (!(every >= 1 && every <= 60)) { toast('Intervalo entre 1 e 60 dias.', true); return; }
    state.weight = { ...w, goalPerMonth: g, everyDays: every, remind: f.remind ? f.remind.checked : !!w.remind };
    if (save('Meta salva.')) render();
  } },
    h('h2', null, '🎯 Meta e frequência'),
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, 'Meta de perda por mês (kg)', h('input', { name: 'goal', type: 'text', inputmode: 'decimal', placeholder: 'Ex.: 2', value: goal === null ? '' : String(goal).replace('.', ',') })),
      h('label', { class: 'field' }, 'Pesar a cada (dias)', h('input', { name: 'every', type: 'number', min: '1', max: '60', inputmode: 'numeric', value: String(w.everyDays || 7) }))),
    NATIVE ? h('label', { class: 'radio' }, h('input', { type: 'checkbox', name: 'remind', checked: !!w.remind }), 'Avisar no dia da pesagem (7h)') : null,
    goal && goal > 2 ? h('p', { class: 'note c-family small' }, 'Durante a amamentação, costuma-se recomendar perdas mais lentas, de até uns 2 kg por mês. Vale conversar com quem acompanha você.') : null,
    h('p', { class: 'small muted' }, 'O peso varia de um dia para o outro (água, sono, ciclo). Olhe a tendência, não um número isolado. Os dados ficam só neste aparelho.'),
    h('button', { class: 'btn primary', type: 'submit' }, 'Salvar meta')));

  if (sum.entries.length) {
    nodes.push(h('h2', { class: 'section-title' }, 'Registros'));
    nodes.push(h('ul', { class: 'expense-list' }, [...sum.entries].reverse().map((e, i, arr) => {
      const prev = arr[i + 1];
      return h('li', null,
        h('span', null, ddmm(e.date)),
        h('span', { class: 'grow' }, e.note || ''),
        prev ? h('span', { class: 'small muted' }, fmtKg(Math.round((e.kg - prev.kg) * 10) / 10, true)) : null,
        h('strong', null, fmtKg(e.kg)),
        h('button', { class: 'icon-btn', 'aria-label': `Apagar registro de ${ddmm(e.date)}`, onclick: async () => {
          if (!(await confirmDialog('Apagar registro', `Apagar ${fmtKg(e.kg)} de ${ddmm(e.date)}?`, 'Apagar', true))) return;
          state.weight.entries = state.weight.entries.filter((x) => x.id !== e.id); save(); render();
        } }, '🗑'));
    })));
  }
  return nodes;
}

// ---------------------------------------------------------------- DADOS
function download(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function exportBackup() {
  const payload = { app: 'minha-rotina', exportedAt: new Date().toISOString(), state };
  const name = `minha-rotina-backup-${todayLocal()}.json`;
  const text = JSON.stringify(payload, null, 2);
  if (NATIVE) {
    try { await shareBackup(name, text); } catch (e) { console.warn(e); toast('Não foi possível gerar a cópia. Tente de novo.', true); }
    return;
  }
  download(name, text);
  toast('Cópia de segurança baixada.');
}

async function enableReminders() {
  const display = await requestPermission();
  if (display !== 'granted') {
    toast('O celular não deu permissão de notificação. Libere em Configurações > Apps > Minha rotina > Notificações.', true);
    reminderInfo = await permissionStatus();
    render();
    return;
  }
  state.settings.reminders = { ...state.settings.reminders, enabled: true, asked: true };
  save('Avisos ligados.');
  reminderInfo = await permissionStatus();
  if (reminderInfo && reminderInfo.exact !== 'granted') {
    const ok = await confirmDialog('Avisos na hora exata',
      'Para os avisos chegarem exatamente no horário, o Android pede uma permissão de "Alarmes e lembretes". Sem ela, os avisos podem atrasar alguns minutos. Quer abrir essa configuração agora?',
      'Abrir configuração');
    if (ok) await openExactAlarmSettings();
  }
  render();
}

function remindersCard() {
  const r = state.settings.reminders || {};
  if (!NATIVE) {
    return h('section', { class: 'card c-cook' },
      h('h2', null, '🔔 Avisos nos horários'),
      h('p', { class: 'small' }, 'Os avisos funcionam no app Android do Minha rotina. Baixe e instale o arquivo abaixo no celular.'),
      h('a', { class: 'btn primary', href: APK_URL }, '⬇️ Baixar app Android'),
      h('p', { class: 'muted small' }, 'Depois de baixar, abra o arquivo. Se o celular pedir, permita "instalar apps desta fonte".'));
  }
  const info = reminderInfo || {};
  const status = !r.enabled ? 'Desligados.'
    : info.reason === 'permission' ? '⚠️ Sem permissão de notificação. Libere em Configurações > Apps > Minha rotina > Notificações.'
      : info.reason === 'erro' ? '⚠️ Não foi possível agendar os avisos. Feche e abra o app de novo.'
        : `Ligados: ${info.count ?? '…'} avisos agendados para os próximos 14 dias.`;
  return h('section', { class: 'card c-cook' },
    h('h2', null, '🔔 Avisos nos horários'),
    h('p', { class: 'small' }, 'O celular avisa nas atividades com horário (café, lanches, almoço, preparo de domingo, 18h e 19h), mesmo com o app fechado. Passeio e jantar não têm hora fixa, então não avisam.'),
    h('p', { class: 'pill' }, status),
    h('label', { class: 'radio' },
      h('input', { type: 'checkbox', checked: !!r.enabled, onchange: async (e) => {
        if (e.target.checked) { await enableReminders(); return; }
        state.settings.reminders = { ...r, enabled: false };
        save('Avisos desligados.'); render();
      } }), 'Ligar avisos'),
    h('label', { class: 'radio' },
      h('input', { type: 'checkbox', checked: !!r.hideDetails, onchange: (e) => {
        state.settings.reminders = { ...r, hideDetails: e.target.checked }; save(); render();
      } }), 'Esconder detalhes na tela bloqueada'),
    r.enabled && info.exact && info.exact !== 'granted'
      ? h('div', { class: 'note c-family small' }, 'Os avisos podem atrasar alguns minutos. ',
        h('button', { class: 'link-btn', onclick: () => openExactAlarmSettings() }, 'Permitir horário exato'))
      : null,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn small', onclick: async () => {
        if ((await requestPermission()) !== 'granted') { toast('Sem permissão de notificação.', true); return; }
        await testReminder(); toast('Aviso de teste em 10 segundos. Pode bloquear a tela.');
      } }, 'Testar aviso')),
    h('p', { class: 'muted small' }, 'Para desligar o aviso de uma atividade, edite o dia e desmarque "Avisar no horário".'));
}
function importBackup(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast('Arquivo grande demais para ser um backup.', true); return; }
  const reader = new FileReader();
  reader.onload = async () => {
    let obj;
    try { obj = JSON.parse(reader.result); } catch { toast('Arquivo inválido: não é um JSON. Nada foi alterado.', true); return; }
    const v = validateBackup(obj);
    if (!v.ok) { toast('Backup inválido. Nada foi alterado. ' + v.errors.join(' '), true); return; }
    const s = v.summary;
    const ok = await confirmDialog('Restaurar cópia',
      `Backup${s.exportedAt ? ' de ' + s.exportedAt.slice(0, 10).split('-').reverse().join('/') : ''}: início ${ddmm(s.startDate)}, ${s.overrides} dia(s) editado(s), ${s.templates} modelo(s) alterado(s), ${s.checkedDays} dia(s) com marcações, ${s.expenses} gasto(s). Isso substitui os dados atuais deste aparelho. Se quiser, baixe uma cópia atual antes.`,
      'Substituir dados', true);
    if (!ok) return;
    state = normalizeState(obj.state);
    if (save('Dados restaurados.')) render();
  };
  reader.readAsText(file);
}
function renderDados() {
  const st = state.settings;
  return [
    !storageOk ? h('p', { class: 'note c-family' }, '⚠️ O aparelho não está salvando. Exporte uma cópia abaixo para não perder nada.') : null,
    h('form', { class: 'card c-header', onsubmit: (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const sd = f.start.value;
      if (!isValidDate(sd) || weekdayMon(sd) !== 0) { toast('A data de início precisa ser uma segunda-feira.', true); return; }
      const wm = parseInt(f.walk.value, 10);
      if (!(wm >= 0 && wm <= 240)) { toast('Minutos de caminhada inválidos.', true); return; }
      state.settings = { ...st, startDate: sd, walkMin: wm, userName: f.user.value.trim().slice(0, 40), babyName: f.baby.value.trim().slice(0, 40) };
      ui.weekStart = null; ui.freezerKey = null; ui.shopCycle = null;
      if (save('Ajustes salvos.')) render();
    } },
      h('h2', null, '⚙️ Ajustes'),
      h('label', { class: 'field' }, 'Seu nome (opcional, fica só neste aparelho)', h('input', { name: 'user', type: 'text', maxlength: '40', value: st.userName })),
      h('label', { class: 'field' }, 'Nome do bebê (opcional, fica só neste aparelho)', h('input', { name: 'baby', type: 'text', maxlength: '40', value: st.babyName })),
      h('div', { class: 'grid2' },
        h('label', { class: 'field' }, 'Início do ciclo (segunda-feira)', h('input', { name: 'start', type: 'date', required: true, value: st.startDate })),
        h('label', { class: 'field' }, 'Caminhada (min/dia)', h('input', { name: 'walk', type: 'number', min: '0', max: '240', inputmode: 'numeric', value: String(st.walkMin) }))),
      h('p', { class: 'muted small' }, 'Mudar o início não move as marcações já feitas: elas ficam guardadas na data real.'),
      h('button', { class: 'btn primary', type: 'submit' }, 'Salvar ajustes')),

    remindersCard(),

    h('section', { class: 'card c-water' },
      h('h2', null, '💾 Cópia de segurança'),
      h('p', { class: 'small' }, NATIVE
        ? 'Seus dados ficam só neste celular. Se desinstalar o app ou trocar de celular, eles se perdem. Guarde uma cópia de vez em quando (por exemplo, todo domingo) no Drive, no WhatsApp ou no e-mail.'
        : 'Seus dados ficam só neste aparelho. Eles podem ser apagados se você limpar os dados do navegador ou trocar de celular. Baixe uma cópia de vez em quando (por exemplo, todo domingo).'),
      h('p', { class: 'muted small' }, 'O app Android e o site guardam dados separados. Para passar de um para o outro, use "Baixar cópia" em um e "Restaurar cópia" no outro.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: exportBackup }, NATIVE ? '📤 Guardar cópia' : '⬇️ Baixar cópia'),
        h('label', { class: 'btn' }, '⬆️ Restaurar cópia',
          h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', onchange: (e) => { importBackup(e.target.files[0]); e.target.value = ''; } })))),

    NATIVE ? null : h('section', { class: 'card c-cook' },
      h('h2', null, '📲 Usar o site como app'),
      h('ol', { class: 'small' },
        h('li', null, 'Abra este site no Chrome do Android.'),
        h('li', null, 'Toque no menu ⋮ e em "Adicionar à tela inicial" ou "Instalar app".'),
        h('li', null, 'O site não manda avisos. Para receber avisos, use o app Android acima.'))),

    h('section', { class: 'card c-family' },
      h('h2', null, '↩️ Restaurar'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: async () => {
          if (!(await confirmDialog('Restaurar agenda inicial', 'Desfaz todas as edições da agenda (modelos e alterações de datas). Marcações, água, freezer, compras e gastos continuam.', 'Restaurar agenda', true))) return;
          state.templates = {}; state.overrides = {}; save('Agenda inicial restaurada.'); render();
        } }, 'Restaurar agenda inicial'),
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog('Apagar tudo', 'Apaga TODOS os dados deste aparelho (edições, marcações, gastos). Baixe uma cópia antes se quiser guardar.', 'Apagar tudo', true))) return;
          state = defaultState(); save('Dados apagados.'); render();
        } }, 'Apagar todos os dados'))),
    h('p', { class: 'muted small center' }, 'Minha Rotina · funciona sem conta e sem internet depois do primeiro acesso. Nenhum dado sai do aparelho.'),
  ];
}

// ---------------------------------------------------------------- EDITAR DIA
function applyOpsToList(list, task) {
  // Mostra a nova atividade na posição em que ela vai entrar em cada dia.
  const tm = task.trigger.kind === 'time' ? task.trigger.time : null;
  const idx = tm ? list.findIndex((t) => t.trigger.kind === 'time' && t.trigger.time > tm) : list.findIndex((t) => t.id === 'descanso');
  const out = list.slice();
  if (idx < 0) out.push(task); else out.splice(idx, 0, task);
  return out;
}
function editDay(date, initialScope = 'date') {
  const ci = cycleInfo(date, state.settings.startDate);
  if (!ci) return;
  const hasOverride = !!state.overrides[date];
  let scope = initialScope;
  let work = null;
  const loadWork = () => {
    const src = scope === 'date'
      ? tasksFor(state, date).tasks
      : (state.templates[ci.cycleDay] || seedDay(ci.cycleDay));
    work = JSON.parse(JSON.stringify(src));
    ops = [];
  };
  let ops = [];
  loadWork();
  let dirty = false;
  const all = () => scope === 'all';

  const draw = () => {
    const body = h('div', null,
      h('fieldset', { class: 'scope' },
        h('legend', null, 'Onde aplicar a mudança?'),
        h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: 'date', checked: scope === 'date', onchange: () => switchScope('date') }), `Somente nesta data (${ddmm(date)})`),
        h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: 'template', checked: scope === 'template', onchange: () => switchScope('template') }), `Repetir a cada 14 dias (dia ${ci.cycleDay + 1} do modelo, ${dowName(date).toLowerCase()} da semana ${ci.weekIndex + 1})`),
        h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: 'all', checked: scope === 'all', onchange: () => switchScope('all') }), 'Em todos os dias da rotina')),
      all() ? h('p', { class: 'note c-walk small' }, 'Adicionar, editar ou excluir aqui muda a atividade em todos os 14 dias do modelo (e em todas as semanas seguintes). Ao editar uma refeição, só o que você mudar é aplicado: o cardápio de cada dia continua. Dias com alteração própria não mudam.') : null,
      scope === 'template' && state.overrides[date]
        ? h('p', { class: 'note c-shop small' }, `Esta data (${ddmm(date)}) tem uma alteração própria, que continua valendo. O modelo vale para as próximas ocorrências.`) : null,
      h('ul', { class: 'edit-list' }, work.map((t, i) => h('li', { class: (CATEGORIES[t.category] || CATEGORIES.cook).cls },
        h('div', { class: 'grow' },
          h('div', { class: 'small muted' }, `${triggerLabel(t)} · ${(CATEGORIES[t.category] || {}).label || ''}`),
          h('strong', null, S(t.title)),
          t.description ? h('div', { class: 'small' }, S(t.description)) : null),
        h('div', { class: 'edit-actions' },
          h('button', { class: 'icon-btn', 'aria-label': `Subir ${S(t.title)}`, disabled: i === 0 || all(), onclick: () => { [work[i - 1], work[i]] = [work[i], work[i - 1]]; dirty = true; draw(); } }, '↑'),
          h('button', { class: 'icon-btn', 'aria-label': `Descer ${S(t.title)}`, disabled: i === work.length - 1 || all(), onclick: () => { [work[i + 1], work[i]] = [work[i], work[i + 1]]; dirty = true; draw(); } }, '↓'),
          h('button', { class: 'icon-btn', 'aria-label': `Editar ${S(t.title)}`, onclick: () => taskForm(t, (nt) => {
            if (all()) { const patch = taskPatch(work[i], nt); if (Object.keys(patch).length) ops.push({ type: 'update', id: t.id, patch }); }
            work[i] = nt; dirty = true; draw();
          }) }, '✏️'),
          h('button', { class: 'icon-btn', 'aria-label': `Excluir ${S(t.title)}`, onclick: async () => {
            if (!(await confirmDialog('Excluir atividade', `Excluir "${S(t.title)}"?`, 'Excluir', true))) return;
            if (all()) ops.push({ type: 'remove', id: t.id });
            work.splice(i, 1); dirty = true; draw();
          } }, '🗑'))))),
      h('button', { class: 'btn full', onclick: () => taskForm(null, (nt) => {
        if (all()) { ops.push({ type: 'add', task: nt }); work = applyOpsToList(work, nt); } else work.push(nt);
        dirty = true; draw();
      }) }, all() ? '➕ Adicionar atividade em todos os dias' : '➕ Adicionar atividade'),
      h('div', { class: 'row wrap' },
        scope === 'date' && state.overrides[date] ? h('button', { class: 'btn small ghost', onclick: async () => {
          if (!(await confirmDialog('Remover alteração', `Voltar ${ddmm(date)} para a programação do modelo?`, 'Remover alteração'))) return;
          delete state.overrides[date]; save('Alteração removida.'); closeModal(); render();
        } }, 'Desfazer alteração desta data') : null,
        scope === 'template' && state.templates[ci.cycleDay] ? h('button', { class: 'btn small ghost', onclick: async () => {
          if (!(await confirmDialog('Restaurar modelo', `Voltar o dia ${ci.cycleDay + 1} do modelo para a programação inicial?`, 'Restaurar'))) return;
          delete state.templates[ci.cycleDay]; save('Modelo restaurado.'); closeModal(); render();
        } }, 'Restaurar programação inicial deste dia') : null),
      h('div', { class: 'row end sticky-actions' },
        h('button', { class: 'btn ghost', onclick: () => closeModal() }, 'Cancelar'),
        h('button', { class: 'btn primary', onclick: () => {
          if (scope === 'date') state.overrides[date] = work;
          else if (scope === 'template') state.templates[ci.cycleDay] = work;
          else { if (!ops.length) { closeModal(); return; } applyOpsToAllDays(state, ops); }
          if (save(scope === 'date' ? `Salvo só para ${ddmm(date)}.` : scope === 'template' ? 'Salvo no modelo de 14 dias.' : 'Salvo em todos os dias da rotina.')) { closeModal(); render(); }
        } }, 'Salvar')));
    openModal(`Editar ${dowName(date).toLowerCase()}, ${ddmm(date)}`, body, { wide: true });
  };
  const switchScope = async (s) => {
    if (s === scope) return;
    if (dirty && !(await confirmDialog('Trocar onde aplicar', 'As mudanças ainda não salvas serão descartadas.', 'Trocar'))) { draw(); return; }
    scope = s; dirty = false; loadWork(); draw();
  };
  void hasOverride;
  draw();

  function taskForm(task, onSave) {
    const t = task ? JSON.parse(JSON.stringify(task)) : { id: newId('t'), title: '', description: '', category: 'food', trigger: { kind: 'time', time: '10:00' }, optional: false, recipeIds: [], info: false };
    const sel = new Set(t.recipeIds || []);
    const form = h('form', { class: 'task-form', onsubmit: (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const title = f.title.value.trim();
      if (!title) { toast('Escreva um título.', true); return; }
      const kind = f.kind.value;
      if (kind === 'time' && !/^\d{2}:\d{2}$/.test(f.time.value)) { toast('Escolha um horário.', true); return; }
      const nt = {
        ...t,
        title: title.slice(0, 300),
        description: f.desc.value.trim().slice(0, 2000),
        category: f.cat.value,
        optional: f.optional.checked,
        info: f.info.checked,
        reminder: f.reminder.checked,
        trigger: kind === 'time' ? { kind: 'time', time: f.time.value } : { kind: 'event', label: (f.label.value.trim() || 'Flexível').slice(0, 80) },
        recipeIds: [...sel],
      };
      onSave(nt);
    } },
      h('label', { class: 'field' }, 'Título', h('input', { name: 'title', type: 'text', required: true, maxlength: '300', value: t.title })),
      h('label', { class: 'field' }, 'O que fazer ou comer', h('textarea', { name: 'desc', rows: '3', maxlength: '2000' }, t.description)),
      h('div', { class: 'grid2' },
        h('label', { class: 'field' }, 'Quando',
          h('select', { name: 'kind', onchange: (e) => { form.querySelector('.when-time').hidden = e.target.value !== 'time'; form.querySelector('.when-event').hidden = e.target.value === 'time'; } },
            h('option', { value: 'time', selected: t.trigger.kind === 'time' }, 'Horário'),
            h('option', { value: 'event', selected: t.trigger.kind === 'event' }, 'Momento (sem hora fixa)'))),
        h('div', null,
          h('label', { class: 'field when-time', hidden: t.trigger.kind !== 'time' }, 'Horário', h('input', { name: 'time', type: 'time', value: t.trigger.time || '10:00' })),
          h('label', { class: 'field when-event', hidden: t.trigger.kind === 'time' }, 'Momento', h('input', { name: 'label', type: 'text', maxlength: '80', placeholder: 'Ex.: segunda soneca', value: t.trigger.label || '' })))),
      h('label', { class: 'field' }, 'Categoria', h('select', { name: 'cat' }, Object.entries(CATEGORIES).map(([k, c]) => h('option', { value: k, selected: t.category === k }, `${c.icon} ${c.label}`)))),
      h('label', { class: 'radio' }, h('input', { type: 'checkbox', name: 'optional', checked: !!t.optional }), 'Opcional'),
      h('label', { class: 'radio' }, h('input', { type: 'checkbox', name: 'info', checked: !!t.info }), 'Só informativo (sem quadradinho para marcar)'),
      h('label', { class: 'radio' }, h('input', { type: 'checkbox', name: 'reminder', checked: t.reminder !== false }), 'Avisar no horário (só no app Android, só para atividades com horário)'),
      h('details', { class: 'recipes-pick', open: sel.size > 0 },
        h('summary', null, `Receitas ligadas (${sel.size})`),
        h('div', { class: 'pick-list' }, allRecipes().map((r) => h('label', { class: 'radio small' },
          h('input', { type: 'checkbox', checked: sel.has(r.id), onchange: (e) => { if (e.target.checked) sel.add(r.id); else sel.delete(r.id); } }),
          r.title)))),
      h('div', { class: 'row end sticky-actions' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => draw() }, 'Voltar'),
        h('button', { class: 'btn primary', type: 'submit' }, task ? 'Aplicar' : 'Adicionar')));
    openModal(task ? 'Editar atividade' : 'Nova atividade', form, { wide: true });
  }
}

// ---------------------------------------------------------------- navegação
const TABS = [
  ['hoje', '☀️', 'Hoje', renderHoje],
  ['semana', '📅', 'Semana', renderSemana],
  ['freezer', '❄️', 'Freezer', renderFreezer],
  ['receitas', '📖', 'Receitas', renderReceitas],
  ['compras', '🛒', 'Compras', renderCompras],
  ['peso', '⚖️', 'Peso', renderPeso],
  ['dados', '⚙️', 'Dados', renderDados],
];
function go(tab) {
  ui.tab = tab;
  if (tab === 'freezer' && !ui.freezerDate) ui.freezerKey = null;
  history.replaceState(null, '', '#' + tab);
  render();
  window.scrollTo(0, 0);
  if (tab === 'semana') {
    const el = document.getElementById(`col-${todayLocal()}`);
    if (el) el.scrollIntoView({ inline: 'start', block: 'nearest' });
  }
  ui.freezerDate = tab === 'freezer' ? ui.freezerDate : null;
}

function render() {
  const main = $('#main');
  const tab = TABS.find((t) => t[0] === ui.tab) || TABS[0];
  const name = state.settings.userName;
  $('#subtitle').textContent = name ? `Oi, ${name}! 🌷` : longDate(todayLocal());
  main.replaceChildren(...[tab[3]()].flat(Infinity).filter(Boolean));
  const nav = $('#nav');
  nav.replaceChildren(...TABS.map(([id, icon, label]) => h('button', {
    class: 'nav-btn' + (id === ui.tab ? ' sel' : ''), 'aria-current': id === ui.tab ? 'page' : null,
    onclick: () => go(id),
  }, h('span', { class: 'nav-icon', 'aria-hidden': 'true' }, icon), h('span', null, label))));
}

// Atualiza "hoje" se o app ficar aberto de um dia para o outro.
let lastToday = todayLocal();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = todayLocal();
  if (t !== lastToday) { if (ui.date === lastToday) ui.date = t; lastToday = t; render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#modal') && !document.querySelector('.confirm')) closeModal(); });

const initial = location.hash.slice(1);
if (TABS.some((t) => t[0] === initial)) ui.tab = initial;
render();

if (NATIVE) {
  document.documentElement.classList.add('native');
  (async () => {
    reminderInfo = await permissionStatus().catch(() => null);
    scheduleSync(300);
    render();
  })();
  onResume(() => {
    const t = todayLocal();
    if (t !== lastToday) { if (ui.date === lastToday) ui.date = t; lastToday = t; }
    scheduleSync(300);
    render();
  });
} else if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Exposto para testes automatizados.
window.__minhaRotina = { get state() { return state; }, ui, render, diffDays };
