// Recursos do app Android (Capacitor). No site, nada aqui é carregado.
import { buildReminders } from './logic.js';

let caps = null;
export function isNative() {
  return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}
async function plugins() {
  if (!isNative()) return null;
  if (!caps) {
    const core = await import('./vendor/capacitor-core.js');
    caps = {
      LN: core.registerPlugin('LocalNotifications'),
      FS: core.registerPlugin('Filesystem'),
      Share: core.registerPlugin('Share'),
      App: core.registerPlugin('App'),
    };
  }
  return caps;
}

const CHANNEL = 'rotina';
let channelReady = false;
async function ensureChannel(LN) {
  if (channelReady) return;
  try {
    await LN.createChannel({ id: CHANNEL, name: 'Lembretes da rotina', description: 'Avisos nos horários das atividades', importance: 4, vibration: true });
  } catch (e) { console.warn('canal', e); }
  channelReady = true;
}

export async function permissionStatus() {
  const p = await plugins();
  if (!p) return null;
  const perm = await p.LN.checkPermissions();
  let exact = 'granted';
  try { exact = (await p.LN.checkExactNotificationSetting()).exact_alarm; } catch { /* versões antigas do Android */ }
  return { display: perm.display, exact };
}
export async function requestPermission() {
  const p = await plugins();
  if (!p) return null;
  const r = await p.LN.requestPermissions();
  return r.display;
}
export async function openExactAlarmSettings() {
  const p = await plugins();
  if (!p) return;
  try { await p.LN.changeExactNotificationSetting(); } catch (e) { console.warn(e); }
}

async function cancelPending(LN) {
  const pending = await LN.getPending();
  const list = (pending.notifications || []).map((n) => ({ id: n.id }));
  if (list.length) await LN.cancel({ notifications: list });
}

// Reagenda tudo: cancela o que estava pendente e agenda os próximos 14 dias.
let running = null;
export async function syncReminders(state) {
  const p = await plugins();
  if (!p) return { ok: false, reason: 'web' };
  if (running) await running.catch(() => {});
  running = (async () => {
    await cancelPending(p.LN);
    if (!state.settings.reminders || !state.settings.reminders.enabled) return { ok: true, count: 0 };
    const perm = await p.LN.checkPermissions();
    if (perm.display !== 'granted') return { ok: false, reason: 'permission' };
    let exact = true;
    try { exact = (await p.LN.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch { exact = true; }
    await ensureChannel(p.LN);
    const list = buildReminders(state, new Date(), 14);
    if (!list.length) return { ok: true, count: 0, exact };
    await p.LN.schedule({
      notifications: list.map((n) => ({
        id: n.id, title: n.title, body: n.body, largeBody: n.body,
        schedule: { at: n.at, allowWhileIdle: true },
        channelId: CHANNEL, smallIcon: 'ic_stat_rotina', iconColor: '#7A5A96', autoCancel: true,
        isExactNotification: exact,
      })),
    });
    return { ok: true, count: list.length, exact };
  })();
  try { return await running; } finally { running = null; }
}

export async function testReminder() {
  const p = await plugins();
  if (!p) return false;
  await ensureChannel(p.LN);
  await p.LN.schedule({
    notifications: [{
      id: 2147480000, title: '🌷 Teste do Minha rotina', body: 'Se você está vendo isto, os avisos estão funcionando.',
      schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true }, channelId: CHANNEL, smallIcon: 'ic_stat_rotina', iconColor: '#7A5A96', isExactNotification: false,
    }],
  });
  return true;
}

export async function onResume(cb) {
  const p = await plugins();
  if (!p) return;
  p.App.addListener('appStateChange', (s) => { if (s.isActive) cb(); });
}

// Salva o backup num arquivo e abre o "Compartilhar" do Android (Drive, WhatsApp, e-mail...).
export async function shareBackup(filename, text) {
  const p = await plugins();
  if (!p) return false;
  const res = await p.FS.writeFile({ path: filename, data: text, directory: 'CACHE', encoding: 'utf8' });
  await p.Share.share({ title: 'Cópia do Minha rotina', text: 'Cópia de segurança do Minha rotina', url: res.uri, dialogTitle: 'Guardar a cópia em…' });
  return true;
}
