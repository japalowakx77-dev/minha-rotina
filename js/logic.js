// Regras puras (sem DOM): datas, ciclo de 14 dias, precedência da agenda e validação de backup.
import { seedDay, DEFAULT_START, DEFAULT_WALK_MIN, CATEGORIES } from './data.js';

export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'minha-rotina-v2';

// ---------- Datas civis (YYYY-MM-DD), sem depender de fuso/horário de verão ----------
export function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return ms;
}
export function isValidDate(s) { return parseDate(s) !== null; }
export function fmtISO(ms) { return new Date(ms).toISOString().slice(0, 10); }
export function addDays(s, n) { return fmtISO(parseDate(s) + n * 86400000); }
export function diffDays(a, b) { return Math.round((parseDate(a) - parseDate(b)) / 86400000); }
// 0 = segunda ... 6 = domingo
export function weekdayMon(s) { return (new Date(parseDate(s)).getUTCDay() + 6) % 7; }
export function mondayOf(s) { return addDays(s, -weekdayMon(s)); }
export function todayLocal(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const DOW = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const DOW_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function dowName(s) { return DOW[weekdayMon(s)]; }
export function dowShort(s) { return DOW_SHORT[weekdayMon(s)]; }
export function ddmm(s) { return `${s.slice(8, 10)}/${s.slice(5, 7)}`; }
export function longDate(s) { return `${dowName(s)}, ${Number(s.slice(8, 10))} de ${MONTHS[Number(s.slice(5, 7)) - 1]}`; }

// ---------- Ciclo ----------
// Retorna null antes do início.
export function cycleInfo(date, start) {
  const since = diffDays(date, start);
  if (since < 0) return null;
  const cycleDay = since % 14;
  return { since, cycleDay, weekIndex: Math.floor(cycleDay / 7), cycleIndex: Math.floor(since / 14) };
}
// Domingo de preparo da semana de consumo (weekIndex 0/1) dentro do ciclo cycleIndex.
export function prepDate(start, cycleIndex, weekIndex) {
  return addDays(start, cycleIndex * 14 + weekIndex * 7 - 1);
}

// ---------- Estado ----------
export function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { startDate: DEFAULT_START, walkMin: DEFAULT_WALK_MIN, babyName: '', userName: '', reminders: { enabled: false, hideDetails: false } },
    templates: {},   // cycleDay -> tasks (edições "repetir a cada 14 dias")
    overrides: {},   // date -> tasks (edições "somente nesta data")
    checks: {},      // date -> { taskId: true }
    water: {},       // date -> [bool x5]
    freezer: {},     // prepDate -> { recipeId: { done: bool, portions: number|null } }
    shopping: { custom: [], removed: [], checks: {} }, // checks: cycleStart -> { itemKey: true }
    expenses: [],    // { id, date, category, amountCents, note, budget }
  };
}

export function tasksFor(state, date) {
  const ci = cycleInfo(date, state.settings.startDate);
  if (!ci) return { tasks: [], source: 'before' };
  if (state.overrides[date]) return { tasks: state.overrides[date], source: 'override', ci };
  if (state.templates[ci.cycleDay]) return { tasks: state.templates[ci.cycleDay], source: 'template', ci };
  return { tasks: seedDay(ci.cycleDay), source: 'seed', ci };
}

export function sortTasks(tasks) {
  // A ordem da lista é a ordem do dia (o usuário pode reordenar). Não reordenar automaticamente.
  return tasks;
}

export function fillText(s, settings) {
  const bebe = settings.babyName ? settings.babyName : 'o bebê';
  return String(s ?? '')
    .replace(/de \{bebe\}/g, settings.babyName ? `de ${settings.babyName}` : 'do bebê')
    .replace(/que \{bebe\}/g, settings.babyName ? `que ${settings.babyName}` : 'que o bebê')
    .replace(/\{bebe\}/g, bebe)
    .replace(/\{min\}/g, String(settings.walkMin ?? DEFAULT_WALK_MIN));
}

export function waterLiters(bottles) {
  const n = (bottles || []).filter(Boolean).length;
  return (n * 0.6).toFixed(1).replace('.', ',');
}

export function newId(prefix = 't') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------- Dinheiro ----------
export function parseBRL(input) {
  if (input === null || input === undefined) return null;
  let s = String(input).trim().replace(/R\$\s?/i, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
export function fmtBRL(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ---------- Busca sem acento ----------
export function norm(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ---------- Validação de tarefa e de backup ----------
function validTask(t) {
  if (!t || typeof t !== 'object') return false;
  if (typeof t.id !== 'string' || !t.id || t.id.length > 80) return false;
  if (typeof t.title !== 'string' || t.title.length > 300) return false;
  if (typeof t.description !== 'string' || t.description.length > 2000) return false;
  if (!CATEGORIES[t.category]) return false;
  if (!t.trigger || (t.trigger.kind !== 'time' && t.trigger.kind !== 'event')) return false;
  if (t.trigger.kind === 'time' && !/^\d{2}:\d{2}$/.test(t.trigger.time)) return false;
  if (!Array.isArray(t.recipeIds) || t.recipeIds.some((r) => typeof r !== 'string')) return false;
  return true;
}
function validTaskList(list) {
  if (!Array.isArray(list) || list.length > 100) return false;
  const ids = new Set();
  for (const t of list) {
    if (!validTask(t) || ids.has(t.id)) return false;
    ids.add(t.id);
  }
  return true;
}

export function validateBackup(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') return { ok: false, errors: ['O arquivo não contém dados do Minha Rotina.'] };
  if (obj.app !== 'minha-rotina') errors.push('O arquivo não parece ser um backup do Minha Rotina.');
  const s = obj.state;
  if (!s || typeof s !== 'object') return { ok: false, errors: errors.concat('Dados ausentes.') };
  if (typeof s.schemaVersion !== 'number' || s.schemaVersion > SCHEMA_VERSION) errors.push('Versão do backup não suportada.');
  if (!s.settings || !isValidDate(s.settings.startDate) || weekdayMon(s.settings.startDate) !== 0) errors.push('Data de início inválida.');
  if (s.settings && (typeof s.settings.walkMin !== 'number' || s.settings.walkMin < 0 || s.settings.walkMin > 240)) errors.push('Minutos de caminhada inválidos.');
  for (const [k, v] of Object.entries(s.templates || {})) {
    if (!/^(\d|1[0-3])$/.test(k) || !validTaskList(v)) { errors.push(`Modelo do dia ${k} inválido.`); break; }
  }
  for (const [k, v] of Object.entries(s.overrides || {})) {
    if (!isValidDate(k) || !validTaskList(v)) { errors.push(`Agenda de ${k} inválida.`); break; }
  }
  for (const [k, v] of Object.entries(s.checks || {})) {
    if (!isValidDate(k) || typeof v !== 'object' || v === null) { errors.push('Marcações inválidas.'); break; }
  }
  for (const [k, v] of Object.entries(s.water || {})) {
    if (!isValidDate(k) || !Array.isArray(v) || v.length > 5) { errors.push('Registros de água inválidos.'); break; }
  }
  if (!Array.isArray(s.expenses || [])) errors.push('Gastos inválidos.');
  for (const e of s.expenses || []) {
    if (!e || !isValidDate(e.date) || !Number.isInteger(e.amountCents) || e.amountCents < 0 || (e.budget !== 'food' && e.budget !== 'store')) { errors.push('Há um gasto inválido.'); break; }
  }
  if (errors.length) return { ok: false, errors };
  const summary = {
    startDate: s.settings.startDate,
    templates: Object.keys(s.templates || {}).length,
    overrides: Object.keys(s.overrides || {}).length,
    checkedDays: Object.keys(s.checks || {}).length,
    expenses: (s.expenses || []).length,
    exportedAt: obj.exportedAt || null,
  };
  return { ok: true, errors: [], summary };
}

// ---------- Avisos (lembretes) ----------
// Monta a lista de avisos dos próximos `days` dias para atividades com horário.
// Atividades sem hora fixa (soneca, jantar) não geram aviso. reminder === false desliga uma atividade.
export function buildReminders(state, now, days = 14) {
  const out = [];
  const settings = state.settings;
  const hide = !!(settings.reminders && settings.reminders.hideDetails);
  const today = todayLocal(now);
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const { tasks, source } = tasksFor(state, date);
    if (source === 'before') continue;
    tasks.forEach((t, idx) => {
      if (t.trigger.kind !== 'time' || t.reminder === false) return;
      const [hh, mm] = t.trigger.time.split(':').map(Number);
      const [y, m, d] = date.split('-').map(Number);
      const at = new Date(y, m - 1, d, hh, mm, 0, 0);
      if (at.getTime() <= now.getTime() + 30000) return;
      const icon = (CATEGORIES[t.category] || {}).icon || '🌷';
      const title = fillText(t.title, settings);
      const desc = fillText(t.description, settings);
      out.push({
        id: reminderId(date, idx),
        at,
        title: hide ? 'Minha rotina' : `${icon} ${title}`,
        body: hide ? title : (desc || title),
      });
    });
  }
  return out;
}
// ID inteiro estável por data + posição (cabe em 32 bits).
export function reminderId(date, idx) {
  return diffDays(date, '2024-01-01') * 100 + idx + 1;
}

// Completa um estado importado/carregado com campos padrão ausentes.
export function normalizeState(s) {
  const d = defaultState();
  const out = { ...d, ...s };
  out.settings = { ...d.settings, ...(s.settings || {}) };
  out.settings.reminders = { ...d.settings.reminders, ...((s.settings && s.settings.reminders) || {}) };
  out.shopping = { ...d.shopping, ...(s.shopping || {}) };
  for (const k of ['templates', 'overrides', 'checks', 'water', 'freezer']) out[k] = s[k] && typeof s[k] === 'object' ? s[k] : {};
  out.expenses = Array.isArray(s.expenses) ? s.expenses : [];
  out.schemaVersion = SCHEMA_VERSION;
  return out;
}
