import {
  CATEGORIES, RECIPES, RECIPE_GROUP_LABEL, FREEZER_GROUPS, SHOPPING, EXPENSE_CATEGORIES,
  STORE_BUDGET_CENTS, FOOD_SAFETY, seedDay,
} from './data.js';
import {
  STORAGE_KEY, defaultState, normalizeState, tasksFor, fillText, cycleInfo, prepDate, addDays,
  diffDays, weekdayMon, mondayOf, todayLocal, dowName, dowShort, ddmm, longDate, waterLiters,
  newId, parseBRL, fmtBRL, norm, validateBackup, isValidDate,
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
const recipeById = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

function recipeView(r) {
  return h('article', { class: 'recipe' },
    h('p', { class: 'muted' }, `${RECIPE_GROUP_LABEL[r.group] || ''} · Rende: ${r.yieldText}`),
    h('h3', null, 'Ingredientes'),
    h('ul', null, r.ingredients.map((i) => h('li', null, i))),
    h('h3', null, 'Modo de preparo'),
    h('ol', null, r.steps.map((i) => h('li', null, i))),
    r.freezer ? h('div', { class: 'note c-prep' }, h('strong', null, '❄️ Conservação: '), r.freezer) : null,
    r.reheat ? h('div', { class: 'note c-water' }, h('strong', null, '🔥 Descongelar/aquecer: '), r.reheat) : null,
    r.notes ? h('div', { class: 'note c-family' }, h('strong', null, '💡 Atenção: '), r.notes) : null,
  );
}
function openRecipes(ids) {
  const list = ids.map((id) => recipeById[id]).filter(Boolean);
  if (!list.length) return;
  if (list.length === 1) { openModal(list[0].title, recipeView(list[0])); return; }
  openModal('Receitas', list.map((r) => h('section', { class: 'recipe-block' }, h('h2', { class: 'recipe-title' }, r.title), recipeView(r))));
}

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
  wrap.push(h('div', { class: 'row center' }, h('button', { class: 'btn', onclick: () => editDay(date) }, '✏️ Editar dia')));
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
function freezerSessions() {
  // lista de sessões (preparo) ao redor de hoje
  const start = state.settings.startDate;
  const today = todayLocal();
  const ci = cycleInfo(today, start);
  const baseCycle = ci ? ci.cycleIndex : 0;
  const out = [];
  for (let c = Math.max(0, baseCycle - 1); c <= baseCycle + 1; c++) {
    for (let w = 0; w < 2; w++) {
      const p = prepDate(start, c, w);
      out.push({ key: p, cycleIndex: c, weekIndex: w, prep: p, from: addDays(p, 1), to: addDays(p, 7) });
    }
  }
  return out;
}
function defaultFreezerKey(refDate) {
  // No domingo de preparo (ou antes do início), mostrar a semana que vai começar; nos outros dias, a semana em curso.
  const start = state.settings.startDate;
  const ci = cycleInfo(refDate, start);
  if (!ci) return addDays(start, -1);
  return addDays(refDate, -weekdayMon(refDate) - 1 + (weekdayMon(refDate) === 6 ? 7 : 0));
}
function renderFreezer() {
  const sessions = freezerSessions();
  if (!ui.freezerKey) ui.freezerKey = defaultFreezerKey(ui.freezerDate || todayLocal());
  let cur = sessions.find((s) => s.key === ui.freezerKey);
  if (!cur) {
    const p = ui.freezerKey;
    const ci = cycleInfo(addDays(p, 1), state.settings.startDate) || { cycleIndex: 0, weekIndex: 0 };
    cur = { key: p, cycleIndex: ci.cycleIndex, weekIndex: ci.weekIndex, prep: p, from: addDays(p, 1), to: addDays(p, 7) };
    sessions.push(cur);
    sessions.sort((a, b) => (a.key < b.key ? -1 : 1));
  }
  const group = FREEZER_GROUPS[cur.weekIndex];
  const log = state.freezer[cur.key] || {};
  const setLog = (rid, patch) => {
    const entry = { ...(log[rid] || {}), ...patch };
    state.freezer[cur.key] = { ...log, [rid]: entry };
    save(); render();
  };
  const item = (rid) => {
    const r = recipeById[rid];
    const e = log[rid] || {};
    const cbId = `fz-${cur.key}-${rid}`;
    return h('li', { class: 'task c-prep' + (e.done ? ' done' : '') },
      h('input', { type: 'checkbox', class: 'check', id: cbId, checked: !!e.done, onchange: (ev) => setLog(rid, { done: ev.target.checked }) }),
      h('div', { class: 'task-main' },
        h('label', { for: cbId, class: 'title' }, r.title),
        h('p', { class: 'desc' }, `Rende ${r.yieldText}. ${r.freezer}`),
        h('p', { class: 'desc' }, `🔥 ${r.reheat}`),
        h('div', { class: 'row wrap actions' },
          h('label', { class: 'small' }, 'Porções congeladas ',
            h('input', { type: 'number', min: '0', max: '99', inputmode: 'numeric', class: 'num', value: e.portions ?? '',
              onchange: (ev) => { const v = ev.target.value === '' ? null : Math.max(0, Math.min(99, parseInt(ev.target.value, 10) || 0)); setLog(rid, { portions: v }); } })),
          h('button', { class: 'chip-btn', onclick: () => openRecipes([rid]) }, '📖 Ver receita'))));
  };
  return [
    h('section', { class: 'card c-prep' },
      h('h2', null, '🍪 Preparo semanal'),
      h('p', { class: 'small' }, 'Três salgados e três doces por semana, em lotes pequenos (cerca de 2–4 porções de cada). Ajuste conforme o estoque e a fome. Prepare sempre a semana que vai começar.'),
      h('label', { class: 'field' }, 'Semana de consumo',
        h('select', { onchange: (e) => { ui.freezerKey = e.target.value; render(); } },
          sessions.map((s) => h('option', { value: s.key, selected: s.key === cur.key },
            `Ciclo ${s.cycleIndex + 1} · Semana ${s.weekIndex + 1} · ${ddmm(s.from)} a ${ddmm(s.to)}`)))),
      h('p', { class: 'pill' }, `Preparo: domingo, ${ddmm(cur.prep)} · por volta das 14h (flexível)`)),
    h('h2', { class: 'section-title' }, '🥟 Salgados'),
    h('ul', { class: 'tasks' }, group.savory.map(item)),
    h('h2', { class: 'section-title' }, '🍫 Doces'),
    h('ul', { class: 'tasks' }, group.sweet.map(item)),
    h('section', { class: 'card c-cook small' },
      h('h3', null, 'Passo a passo'),
      h('ol', null,
        h('li', null, 'Confira estoque, freezer e tempo antes de comprar.'),
        h('li', null, 'Prepare recheios comuns de frango e carne e deixe esfriar.'),
        h('li', null, 'Asse os salgados (menos os que congelam crus). Prepare os doces e porcione.'),
        h('li', null, 'Etiquete com nome, data, porções e como aquecer. Marque aqui item por item.'),
        h('li', null, 'Na véspera, veja se o lanche precisa descongelar na geladeira.'))),
    h('p', { class: 'note c-water small' }, FOOD_SAFETY),
  ];
}

// ---------------------------------------------------------------- RECEITAS
function renderReceitas() {
  const q = norm(ui.recipeQuery.trim());
  const groups = ['todos', 'salgado', 'doce', 'fresco', 'rapido', 'refeicao'];
  const list = RECIPES.filter((r) => (ui.recipeGroup === 'todos' || r.group === ui.recipeGroup)
    && (!q || norm(r.title + ' ' + r.ingredients.join(' ')).includes(q)));
  const results = h('ul', { class: 'recipe-list', id: 'recipe-results' }, list.map((r) => h('li', null,
    h('button', { class: 'recipe-card', onclick: () => openRecipes([r.id]) },
      h('strong', null, r.title),
      h('span', { class: 'muted small' }, `${RECIPE_GROUP_LABEL[r.group]} · ${r.yieldText}`)))));
  if (!list.length) results.append(h('li', { class: 'muted' }, 'Nenhuma receita encontrada.'));
  return [
    h('label', { class: 'field' }, 'Buscar receita',
      h('input', { type: 'search', id: 'recipe-search', placeholder: 'Ex.: frango, cookie, pao de queijo', value: ui.recipeQuery,
        oninput: (e) => { ui.recipeQuery = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#recipe-search'); el.focus(); el.setSelectionRange(pos, pos); } })),
    h('div', { class: 'row wrap' }, groups.map((g) => h('button', {
      class: 'btn small' + (ui.recipeGroup === g ? ' sel' : ''), 'aria-pressed': ui.recipeGroup === g ? 'true' : 'false',
      onclick: () => { ui.recipeGroup = g; render(); },
    }, g === 'todos' ? 'Todas' : RECIPE_GROUP_LABEL[g]))),
    h('p', { class: 'muted small' }, `${list.length} de ${RECIPES.length} receitas`),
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
function editDay(date) {
  const ci = cycleInfo(date, state.settings.startDate);
  if (!ci) return;
  const hasOverride = !!state.overrides[date];
  let scope = 'date';
  let work = null;
  const loadWork = () => {
    const src = scope === 'date'
      ? tasksFor(state, date).tasks
      : (state.templates[ci.cycleDay] || seedDay(ci.cycleDay));
    work = JSON.parse(JSON.stringify(src));
  };
  loadWork();
  let dirty = false;

  const draw = () => {
    const body = h('div', null,
      h('fieldset', { class: 'scope' },
        h('legend', null, 'Onde aplicar a mudança?'),
        h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: 'date', checked: scope === 'date', onchange: () => switchScope('date') }), `Somente nesta data (${ddmm(date)})`),
        h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: 'template', checked: scope === 'template', onchange: () => switchScope('template') }), `Repetir a cada 14 dias (dia ${ci.cycleDay + 1} do modelo, ${dowName(date).toLowerCase()} da semana ${ci.weekIndex + 1})`)),
      scope === 'template' && state.overrides[date]
        ? h('p', { class: 'note c-shop small' }, `Esta data (${ddmm(date)}) tem uma alteração própria, que continua valendo. O modelo vale para as próximas ocorrências.`) : null,
      h('ul', { class: 'edit-list' }, work.map((t, i) => h('li', { class: (CATEGORIES[t.category] || CATEGORIES.cook).cls },
        h('div', { class: 'grow' },
          h('div', { class: 'small muted' }, `${triggerLabel(t)} · ${(CATEGORIES[t.category] || {}).label || ''}`),
          h('strong', null, S(t.title)),
          t.description ? h('div', { class: 'small' }, S(t.description)) : null),
        h('div', { class: 'edit-actions' },
          h('button', { class: 'icon-btn', 'aria-label': `Subir ${S(t.title)}`, disabled: i === 0, onclick: () => { [work[i - 1], work[i]] = [work[i], work[i - 1]]; dirty = true; draw(); } }, '↑'),
          h('button', { class: 'icon-btn', 'aria-label': `Descer ${S(t.title)}`, disabled: i === work.length - 1, onclick: () => { [work[i + 1], work[i]] = [work[i], work[i + 1]]; dirty = true; draw(); } }, '↓'),
          h('button', { class: 'icon-btn', 'aria-label': `Editar ${S(t.title)}`, onclick: () => taskForm(t, (nt) => { work[i] = nt; dirty = true; draw(); }) }, '✏️'),
          h('button', { class: 'icon-btn', 'aria-label': `Excluir ${S(t.title)}`, onclick: async () => {
            if (!(await confirmDialog('Excluir atividade', `Excluir "${S(t.title)}"?`, 'Excluir', true))) return;
            work.splice(i, 1); dirty = true; draw();
          } }, '🗑'))))),
      h('button', { class: 'btn full', onclick: () => taskForm(null, (nt) => { work.push(nt); dirty = true; draw(); }) }, '➕ Adicionar atividade'),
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
          if (scope === 'date') state.overrides[date] = work; else state.templates[ci.cycleDay] = work;
          if (save(scope === 'date' ? `Salvo só para ${ddmm(date)}.` : 'Salvo no modelo de 14 dias.')) { closeModal(); render(); }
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
        h('div', { class: 'pick-list' }, RECIPES.map((r) => h('label', { class: 'radio small' },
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
