// Utilidades de interfaz: crear nodos, navegación con transiciones, modales, avisos, barra superior.
import { store } from './store.js';
import { sfx, unlockAudio, music } from './audio.js';
import { fx } from './fx.js';
import { icons } from './icons.js';

export const APP_NAME = 'Owlbury Puzzles'; // la mascota sigue llamándose Owlby
export const t = (d) => (typeof d === 'string' ? d : d[store.state.lang || 'en'] ?? d.en);

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
// botón con sonido, vibración y protección contra doble toque. `label`: nombre para lectores de pantalla (obligatorio en botones de solo icono)
export function btn(cls, content, onclick, { sound = 'tap', label = null, pressed = null } = {}) {
  let busy = false;
  const b = h('button', { type: 'button', class: cls, onclick: (e) => { if (busy) return; busy = true; setTimeout(() => (busy = false), 280); unlockAudio(); sfx[sound] && sfx[sound](); fx.haptic(8); onclick && onclick(e); } });
  if (typeof content === 'string') b.innerHTML = content; else b.append(...[content].flat(9).filter(x => x != null && x !== false));
  if (label) b.setAttribute('aria-label', typeof label === 'string' ? label : t(label));
  if (pressed != null) b.setAttribute('aria-pressed', String(!!pressed));
  b.querySelectorAll('svg').forEach(s => s.setAttribute('aria-hidden', 'true'));
  return b;
}
// Avisos para lectores de pantalla (región viva única, educada: no interrumpe)
let liveEl = null, lastSaid = '', lastAt = 0;
export function announce(text) {
  if (!liveEl) { liveEl = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }); document.body.append(liveEl); }
  const clean = String(text).replace(/<[^>]*>/g, '').trim(); if (!clean) return;
  if (clean === lastSaid && Date.now() - lastAt < 1500) return; // no repetir lo mismo seguido
  lastSaid = clean; lastAt = Date.now(); liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = clean; }, 30);
}

// ---- Navegación ----
let root, current = null, stack = [];
const screens = {};
export function registerScreen(name, fn) { screens[name] = fn; }
export function initUI(r) { root = r; }
export function go(name, params = {}, { back = false, replace = false } = {}) {
  const make = screens[name]; if (!make) throw new Error('pantalla ' + name);
  if (!back && !replace && current) stack.push(current.route);
  const el = h('div', { class: 'screen enter' + (back ? ' back' : ''), tabindex: '-1' });
  const inst = make(el, params) || {};
  const old = current;
  current = { el, inst, route: { name, params } };
  music.setMode(name === 'play' ? 'game' : 'menu');
  root.appendChild(el);
  if (old) { old.el.classList.add('leave'); if (back) old.el.classList.add('back'); old.inst.destroy && old.inst.destroy(); setTimeout(() => old.el.remove(), 320); }
  setTimeout(() => el.classList.remove('enter', 'back'), 480);
  // el foco va a la pantalla nueva (los lectores de pantalla empiezan por arriba), salvo que haya un modal abierto
  setTimeout(() => { if (current && current.el === el && !document.querySelector('.modal-back') && !el.contains(document.activeElement)) el.focus({ preventScroll: true }); }, 60);
}
export function goBack() { const r = stack.pop(); if (r) go(r.name, r.params, { back: true }); else go('home', {}, { back: true }); }
export function resetTo(name, params) { stack = []; go(name, params, { replace: true }); }
export const currentScreen = () => current;

// ---- Botón / gesto Atrás (web en Android y, después, Capacitor) ----
// Orden: aviso abierto -> se cierra · pantalla con su propio "atrás" (partida: sale guardando) -> eso ·
// pantalla con historial -> vuelve · pestaña que no es Inicio -> Inicio · Inicio/portada -> false (sale de la app)
const modalStack = [];
export function handleBack() {
  const m = modalStack[modalStack.length - 1];
  if (m) { m.back(); return true; }
  if (current?.inst?.back) { current.inst.back(); return true; }
  if (stack.length) { goBack(); return true; }
  const name = current?.route?.name;
  if (name && name !== 'home' && name !== 'splash') { resetTo('home'); return true; }
  return false;
}
// En la web: una entrada de historial "de guardia"; si la app gestiona el atrás, se repone; si no, se deja salir.
export function initBackHandling() {
  if (window.Capacitor?.isNativePlatform?.()) {
    // Android: botón/gesto Atrás del sistema; si la app no tiene a dónde volver (inicio), se sale
    const App = window.Capacitor.Plugins?.App;
    if (App) App.addListener('backButton', () => { if (!handleBack()) App.exitApp(); });
    return;
  }
  try { history.replaceState({ owlby: 'base' }, ''); history.pushState({ owlby: 'guard' }, ''); } catch { return; }
  addEventListener('popstate', (e) => {
    // solo cuenta como "Atrás" volver a nuestra entrada base (un cambio de #enlace no lo es)
    if (e.state?.owlby !== 'base') return;
    if (handleBack()) { try { history.pushState({ owlby: 'guard' }, ''); } catch {} }
    else history.back();
  });
}

// ---- Modal y avisos ----
// Diálogo accesible: role=dialog, foco dentro, Tab no se escapa, Escape cierra (si se puede cerrar), el foco vuelve a donde estaba
let modalSeq = 0;
export function modal(content, { onClose, dismiss = true, cls = '', onBack = null } = {}) {
  const opener = document.activeElement;
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, content);
  const title = box.querySelector('.h1, .h2'); if (title) { title.id = title.id || `modal-t-${++modalSeq}`; box.setAttribute('aria-labelledby', title.id); }
  box.querySelectorAll('svg, img').forEach(x => { if (!x.getAttribute('alt')) x.setAttribute('aria-hidden', 'true'); });
  back.append(box);
  let closed = false;
  const focusables = () => [...box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
  const onKey = (e) => {
    if (e.key === 'Escape' && dismiss) { e.preventDefault(); e.stopPropagation(); sfx.soft(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) { e.preventDefault(); box.focus(); return; }
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
  };
  const entry = { back: () => { if (onBack) onBack(); else if (dismiss) { sfx.soft(); close(); } } };
  modalStack.push(entry);
  const close = () => {
    if (closed) return; closed = true;
    const k = modalStack.indexOf(entry); if (k >= 0) modalStack.splice(k, 1);
    document.removeEventListener('keydown', onKey, true);
    back.classList.add('out'); setTimeout(() => back.remove(), 200); onClose && onClose();
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
  };
  if (dismiss) back.addEventListener('click', (e) => { if (e.target === back) { sfx.soft(); close(); } });
  document.addEventListener('keydown', onKey, true);
  root.appendChild(back);
  setTimeout(() => { if (closed) return; const f = focusables(); (f[0] || box).focus({ preventScroll: true }); }, 50);
  return { close, box };
}
export function toast(html) { const d = h('div', { class: 'toast', html, 'aria-hidden': 'true' }); root.appendChild(d); announce(d.textContent); setTimeout(() => d.remove(), 2700); }

// ---- Barra superior (nivel, racha, monedas) ----
export function topbar({ extra } = {}) {
  const li = store.levelInfo();
  const R = 20, C = 2 * Math.PI * R;
  const badge = h('div', { class: 'lvl-badge', html: `<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="url(#lg)"/><defs><radialGradient id="lg" cx=".35" cy=".3"><stop offset="0" stop-color="#fff3c9"/><stop offset="1" stop-color="#E39B1F"/></radialGradient></defs><circle cx="23" cy="23" r="${R}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="4"/><circle cx="23" cy="23" r="${R}" fill="none" stroke="#7B6CF6" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - li.pct)}" transform="rotate(-90 23 23)"/></svg><b>${li.lvl}</b>` });
  const st = store.streakAlive();
  badge.setAttribute('role', 'img'); badge.setAttribute('aria-label', t({ en: `Player level ${li.lvl}`, es: `Nivel de jugador ${li.lvl}` }));
  const streak = h('div', { class: 'stat', id: 'stat-streak', role: 'img', 'aria-label': t({ en: `Streak: ${st} days`, es: `Racha: ${st} días` }) }, h('span', { class: 'ico', html: st ? icons.flame : icons.flameOff }), h('span', {}, String(st)));
  const coins = h('div', { class: 'stat', id: 'stat-coins', role: 'img', 'aria-label': t({ en: `${store.state.coins} coins`, es: `${store.state.coins} monedas` }) }, h('span', { class: 'ico', html: icons.coin }), h('span', { class: 'n' }, String(store.state.coins)));
  const bar = h('div', { class: 'topbar' }, badge, h('div', { style: { flex: 1 } }), streak, coins, extra || null);
  const off = store.on(s => { coins.querySelector('.n').textContent = s.coins; coins.setAttribute('aria-label', t({ en: `${s.coins} coins`, es: `${s.coins} monedas` })); });
  bar._off = off;
  return bar;
}
// sube el contador de monedas a la vez que llegan volando
export function animateCoins(fromX, fromY, amount) {
  const el = document.getElementById('stat-coins'); if (!el) { store.addCoins(amount); return; }
  const n = Math.min(10, Math.max(4, Math.round(amount / 5)));
  const startVal = store.state.coins; store.state.coins += amount; store.save();
  const span = el.querySelector('.n'); span.textContent = startVal;
  fx.coins(fromX, fromY, el, n, (i) => { span.textContent = Math.round(startVal + amount * (i + 1) / n); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
}

export function tabbar(active) {
  const tabs = [['home', icons.home, { en: 'Home', es: 'Inicio' }], ['daily', icons.calendar, { en: 'Daily', es: 'Diario' }], ['trophies', icons.trophy, { en: 'Awards', es: 'Logros' }], ['settings', icons.gear, { en: 'Settings', es: 'Ajustes' }]];
  return h('nav', { class: 'tabbar', 'aria-label': t({ en: 'Main menu', es: 'Menú principal' }) }, tabs.map(([name, ic, label]) => {
    const b = btn('tab' + (active === name ? ' on' : ''), [h('span', { html: ic, style: { display: 'contents' } }), h('span', {}, t(label)), h('i', { class: 'dot' })], () => { if (active !== name) resetTo(name); }, { sound: 'soft' });
    b.style.position = 'relative'; if (active === name) b.setAttribute('aria-current', 'page');
    if (name === 'daily' && !store.dailyOf().all) b.append(h('i', { class: 'badge-dot' }));
    return b;
  }));
}
export function header(title, sub, { onBack = goBack, right = null } = {}) {
  return h('div', { class: 'head' }, btn('icon-btn', icons.back, onBack, { sound: 'whoosh', label: { en: 'Back', es: 'Atrás' } }), h('div', { class: 'title' }, h('div', { class: 'h2' }, title), sub ? h('div', { class: 'sub' }, sub) : null), right);
}
export function starsHTML(n, total = 3) { let s = ''; for (let i = 0; i < total; i++) s += i < n ? icons.star : icons.starOff; return s; }
