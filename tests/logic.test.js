import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedDay, RECIPES, FREEZER_GROUPS } from '../js/data.js';
import {
  cycleInfo, addDays, weekdayMon, prepDate, defaultState, tasksFor, fillText, waterLiters,
  parseBRL, validateBackup, norm, isValidDate,
} from '../js/logic.js';

const START = '2026-12-07';
const allText = (tasks) => tasks.map((t) => `${t.title} ${t.description}`).join(' ').toLowerCase();

test('A03: 07/12, 14/12 e início do novo ciclo', () => {
  assert.equal(cycleInfo('2026-12-07', START).cycleDay, 0);
  assert.equal(cycleInfo('2026-12-14', START).cycleDay, 7);
  assert.equal(cycleInfo('2026-12-21', START).cycleDay, 0);
  assert.equal(cycleInfo('2026-12-21', START).cycleIndex, 1);
  assert.equal(weekdayMon('2026-12-07'), 0); // segunda
  // virada de ano e meses
  assert.equal(cycleInfo('2027-01-04', START).cycleDay, 0);
  assert.equal(weekdayMon('2027-01-04'), 0);
});

test('A04: antes de 07/12 não há agenda retroativa', () => {
  assert.equal(cycleInfo('2026-12-06', START), null);
  assert.equal(tasksFor(defaultState(), '2026-12-05').source, 'before');
  assert.equal(prepDate(START, 0, 0), '2026-12-06');
  assert.equal(prepDate(START, 0, 1), '2026-12-13');
});

test('A05: cinco refeições por dia e itens proibidos ausentes', () => {
  for (let d = 0; d < 14; d++) {
    const tasks = seedDay(d);
    for (const id of ['cafe', 'lanche-manha', 'almoco', 'lanche-tarde', 'jantar']) {
      assert.ok(tasks.find((t) => t.id === id), `dia ${d} sem ${id}`);
    }
    const txt = allText(tasks);
    for (const banned of ['peixe', 'atum', 'nutella', 'vitamina de banana', 'leite puro']) {
      assert.ok(!txt.includes(banned), `dia ${d} contém ${banned}`);
    }
    const ids = tasks.map((t) => t.id);
    assert.equal(new Set(ids).size, ids.length, `IDs repetidos no dia ${d}`);
  }
});

test('A06: sexta livre, sábado lanche caseiro, domingo jantar em casa', () => {
  for (const d of [4, 11]) assert.match(seedDay(d).find((t) => t.id === 'jantar').description, /Jantar livre/);
  assert.match(seedDay(5).find((t) => t.id === 'jantar').description, /Hambúrguer/);
  assert.match(seedDay(12).find((t) => t.id === 'jantar').description, /Pizza/);
  for (const d of [6, 13]) {
    const j = seedDay(d).find((t) => t.id === 'jantar').description;
    assert.ok(!/livre/i.test(j));
    assert.ok(seedDay(d).find((t) => t.id === 'preparo'));
  }
});

test('A07: nenhuma tarefa da loja depois das 18h e noite protegida', () => {
  for (let d = 0; d < 14; d++) {
    const tasks = seedDay(d);
    const fim = tasks.findIndex((t) => t.id === 'fim-loja');
    const after = tasks.slice(fim + 1);
    assert.ok(!after.some((t) => t.category === 'shop'));
    assert.equal(tasks.find((t) => t.id === 'sono-bebe').trigger.time, '19:00');
    assert.equal(tasks.find((t) => t.id === 'jantar').trigger.kind, 'event');
  }
});

test('A08: caminhada de 20 min na segunda soneca, sem hora fixa', () => {
  const s = defaultState().settings;
  for (let d = 0; d < 14; d++) {
    const w = seedDay(d).find((t) => t.id === 'caminhada');
    assert.equal(w.trigger.kind, 'event');
    assert.match(w.trigger.label, /segunda soneca/i);
    assert.match(fillText(w.title, s), /20 min/);
  }
  assert.match(fillText('{min}', { ...s, walkMin: 25 }), /25/);
});

test('A09: três salgados e três doces por grupo, grupos diferentes', () => {
  const byId = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
  for (const g of FREEZER_GROUPS) {
    assert.equal(g.savory.length, 3);
    assert.equal(g.sweet.length, 3);
    g.savory.forEach((id) => assert.equal(byId[id].group, 'salgado'));
    g.sweet.forEach((id) => assert.equal(byId[id].group, 'doce'));
  }
  const a = new Set([...FREEZER_GROUPS[0].savory, ...FREEZER_GROUPS[0].sweet]);
  assert.ok([...FREEZER_GROUPS[1].savory, ...FREEZER_GROUPS[1].sweet].every((id) => !a.has(id)));
});

test('A10: 23 receitas, refeições caseiras ligadas a receitas existentes', () => {
  assert.equal(RECIPES.length, 23);
  const ids = new Set(RECIPES.map((r) => r.id));
  for (let d = 0; d < 14; d++) {
    for (const t of seedDay(d)) {
      for (const r of t.recipeIds) assert.ok(ids.has(r), `receita ${r} inexistente`);
      if (t.category === 'food' && !/Jantar livre/.test(t.description)) assert.ok(t.recipeIds.length, `dia ${d} ${t.id} sem receita`);
    }
  }
  const cookie = RECIPES.find((r) => r.id === 'R12');
  assert.match(cookie.freezer, /CRUAS/);
  assert.match(RECIPES.find((r) => r.id === 'R11').title, /colher/);
});

test('A12: água 4 garrafas = 2,4 L', () => {
  assert.equal(waterLiters([true, true, true, true, false]), '2,4');
  assert.equal(waterLiters([true, true, true, true, true]), '3,0');
  assert.equal(waterLiters([true, false, true, false, false]), '1,2');
});

test('A13/A14: precedência exceção > modelo > inicial', () => {
  const s = defaultState();
  const custom = [{ id: 'x', title: 'Só hoje', description: '', category: 'food', trigger: { kind: 'time', time: '10:00' }, recipeIds: [] }];
  const tpl = [{ id: 'y', title: 'Modelo', description: '', category: 'food', trigger: { kind: 'time', time: '10:00' }, recipeIds: [] }];
  s.overrides['2026-12-07'] = custom;
  assert.equal(tasksFor(s, '2026-12-07').tasks[0].title, 'Só hoje');
  assert.equal(tasksFor(s, '2026-12-21').source, 'seed'); // próxima ocorrência mantém o modelo
  s.templates[0] = tpl;
  assert.equal(tasksFor(s, '2026-12-07').tasks[0].title, 'Só hoje'); // exceção preservada
  assert.equal(tasksFor(s, '2026-12-21').tasks[0].title, 'Modelo');
});

test('A16: mudar a data inicial não move marcações (chave = data real)', () => {
  const s = defaultState();
  s.checks['2026-12-07'] = { cafe: true };
  s.settings.startDate = '2026-12-14';
  assert.equal(tasksFor(s, '2026-12-07').source, 'before');
  assert.deepEqual(s.checks['2026-12-07'], { cafe: true });
});

test('A17: backup válido aceito, inválido recusado', () => {
  const s = defaultState();
  s.expenses.push({ id: 'g1', date: '2026-12-07', category: 'mercado1', amountCents: 12345, note: '', budget: 'food' });
  assert.equal(validateBackup({ app: 'minha-rotina', state: s }).ok, true);
  assert.equal(validateBackup({ foo: 1 }).ok, false);
  assert.equal(validateBackup({ app: 'minha-rotina', state: { ...s, settings: { ...s.settings, startDate: '2026-12-08' } } }).ok, false);
  const bad = structuredClone(s); bad.overrides['2026-12-07'] = [{ id: 1 }];
  assert.equal(validateBackup({ app: 'minha-rotina', state: bad }).ok, false);
  const neg = structuredClone(s); neg.expenses[0].amountCents = -5;
  assert.equal(validateBackup({ app: 'minha-rotina', state: neg }).ok, false);
});

test('A19: valores em reais', () => {
  assert.equal(parseBRL('123,45'), 12345);
  assert.equal(parseBRL('R$ 1.234,50'), 123450);
  assert.equal(parseBRL('10'), 1000);
  assert.ok(Number.isNaN(parseBRL('abc')));
  assert.equal(parseBRL(''), null);
});

test('A22: dados públicos sem nomes ou dados de saúde', async () => {
  const fs = await import('node:fs');
  const src = ['js/data.js', 'js/app.js', 'js/logic.js', 'index.html'].map((f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  for (const w of ['Laura', 'Gustavo', 'kg de peso', 'cesárea', '54 kg', '69 kg']) {
    assert.ok(!src.includes(w), `contém ${w}`);
  }
});

test('busca sem acento e datas inválidas', () => {
  assert.equal(norm('Pão de Queijo'), 'pao de queijo');
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('A21: avisos só para atividades com horário, nada depois das 19h, datas certas', async () => {
  const { buildReminders, reminderId } = await import('../js/logic.js');
  const s = defaultState();
  const now = new Date(2026, 11, 7, 0, 0, 0); // 07/12 00:00 local
  const list = buildReminders(s, now, 14);
  assert.ok(list.length > 0);
  const hours = new Set(list.map((n) => `${String(n.at.getHours()).padStart(2, '0')}:${String(n.at.getMinutes()).padStart(2, '0')}`));
  assert.deepEqual([...hours].sort(), ['06:30', '09:30', '12:00', '14:00', '15:30', '18:00', '19:00']);
  assert.ok(list.every((n) => n.at.getHours() <= 19));
  // domingo 13/12 tem aviso de preparo às 14h; segunda não
  assert.ok(list.some((n) => n.at.getDate() === 13 && n.at.getHours() === 14));
  assert.ok(!list.some((n) => n.at.getDate() === 7 && n.at.getHours() === 14));
  // café de 07/12 traz o cardápio do dia
  const cafe = list.find((n) => n.at.getDate() === 7 && n.at.getHours() === 6);
  assert.match(cafe.body, /Pão francês/);
  // IDs únicos e inteiros 32 bits
  const ids = list.map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => Number.isInteger(id) && id > 0 && id < 2 ** 31));
  assert.equal(reminderId('2026-12-07', 0), reminderId('2026-12-07', 0));
  // horários já passados não são agendados
  const later = buildReminders(s, new Date(2026, 11, 7, 13, 0, 0), 1);
  assert.ok(later.every((n) => n.at.getHours() >= 15));
  // esconder detalhes
  s.settings.reminders.hideDetails = true;
  const hidden = buildReminders(s, now, 1);
  assert.ok(hidden.every((n) => n.title === 'Minha rotina' && !/Pão francês/.test(n.body)));
  // antes do início não há avisos de cardápio
  assert.equal(buildReminders(defaultState(), new Date(2026, 11, 5, 12), 2).length, 0);
  // desligar o aviso de uma atividade
  const s2 = defaultState();
  const tasks = seedDay(0).map((t) => (t.id === 'cafe' ? { ...t, reminder: false } : t));
  s2.templates[0] = tasks;
  assert.ok(!buildReminders(s2, now, 1).some((n) => n.at.getHours() === 6));
});

test('Rotina: mudança em todos os dias', async () => {
  const { applyOpsToAllDays, taskPatch } = await import('../js/logic.js');
  const s = defaultState();
  const nt = { id: 'novo', title: 'Alongar', description: '', category: 'walk', trigger: { kind: 'time', time: '08:00' }, recipeIds: [] };
  const cafe = seedDay(0).find((t) => t.id === 'cafe');
  applyOpsToAllDays(s, [
    { type: 'add', task: nt },
    { type: 'remove', id: 'descanso' },
    { type: 'update', id: 'cafe', patch: taskPatch(cafe, { ...cafe, trigger: { kind: 'time', time: '07:00' } }) },
  ]);
  for (let cd = 0; cd < 14; cd++) {
    const tasks = s.templates[cd];
    const i = tasks.findIndex((t) => t.id === 'novo');
    assert.ok(i > tasks.findIndex((t) => t.id === 'cafe') && i < tasks.findIndex((t) => t.id === 'lanche-manha'), 'posição por horário');
    assert.ok(!tasks.some((t) => t.id === 'descanso'));
    const c = tasks.find((t) => t.id === 'cafe');
    assert.equal(c.trigger.time, '07:00');
    assert.equal(c.description, seedDay(cd).find((t) => t.id === 'cafe').description, 'cardápio do dia preservado');
  }
  // vale para qualquer data futura, inclusive meses depois
  assert.ok(tasksFor(s, '2027-03-15').tasks.some((t) => t.id === 'novo'));
});

test('Peso: resumo, mês e próxima pesagem', async () => {
  const { weightSummary, parseKg } = await import('../js/logic.js');
  const w = { goalPerMonth: 2, everyDays: 7, entries: [
    { id: 'a', date: '2026-11-28', kg: 70 }, { id: 'b', date: '2026-12-05', kg: 69.4 }, { id: 'c', date: '2026-12-12', kg: 68.9 },
  ] };
  const s = weightSummary(w, '2026-12-15');
  assert.equal(s.current.kg, 68.9);
  assert.equal(s.totalChange, -1.1);
  assert.equal(s.monthChange, -1.1); // base = último registro antes de dezembro
  assert.equal(s.nextDue, '2026-12-19');
  assert.equal(parseKg('68,4'), 68.4);
  assert.ok(Number.isNaN(parseKg('abc')));
  assert.ok(Number.isNaN(parseKg('5')));
});
