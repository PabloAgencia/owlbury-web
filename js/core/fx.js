// Efectos: partículas, confeti, monedas que vuelan, textos flotantes, vibración.
import { store } from './store.js';
import { sfx } from './audio.js';
import { icons } from './icons.js';

let cv, cx, parts = [], raf = 0, app;
const GOLDS = ['#FFE7A3', '#F2B84B', '#FFD36B', '#fff6d8'];
const CONF = ['#F2B84B', '#EF6F5E', '#7B6CF6', '#7FB685', '#2FA4A9', '#FFE7A3', '#ff8fc8'];

// Movimiento permitido: ajuste "Animaciones" de la app y preferencia del sistema (reducir movimiento)
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export function motionAllowed() { return store.state.settings.motion !== false && !(mq && mq.matches); }
export function syncMotion() { document.documentElement.dataset.motion = motionAllowed() ? 'on' : 'off'; }
if (mq && mq.addEventListener) mq.addEventListener('change', () => syncMotion());

export function initFx(root) {
  syncMotion();
  app = root; cv = document.createElement('canvas'); cv.id = 'fx'; root.appendChild(cv); cx = cv.getContext('2d');
  const rs = () => { const r = root.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; cx.setTransform(d, 0, 0, d, 0, 0); };
  rs(); if (!initFx._rs) { addEventListener('resize', rs); initFx._rs = rs; } // un único oyente global
}
const local = (x, y) => { const r = app.getBoundingClientRect(); return [x - r.left, y - r.top]; };
function loop() {
  const r = app.getBoundingClientRect(); cx.clearRect(0, 0, r.width, r.height);
  parts = parts.filter(p => p.life > 0);
  for (const p of parts) {
    p.life -= p.decay; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    if (p.life <= 0) continue;
    cx.save(); cx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
    if (p.kind === 'conf') { cx.scale(1, Math.cos(p.rot * 3)); cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
    else if (p.kind === 'star') { star(cx, Math.max(0.5, p.s * p.life + 1)); }
    else { cx.beginPath(); cx.arc(0, 0, Math.max(0.1, p.s * (0.4 + p.life * 0.6)), 0, 7); cx.fill(); cx.globalAlpha *= 0.35; cx.beginPath(); cx.arc(0, 0, Math.max(0.1, p.s * 2.4 * p.life), 0, 7); cx.fill(); }
    cx.restore();
  }
  raf = parts.length ? requestAnimationFrame(loop) : 0;
}
function star(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

export const fx = {
  burst(x, y, { count = 22, colors = GOLDS, spread = 7, kind = null } = {}) {
    if (!motionAllowed()) return;
    const [lx, ly] = local(x, y);
    for (let i = 0; i < count; i++) { const a = Math.random() * 7, v = Math.random() * spread + 1.5;
      parts.push({ x: lx, y: ly, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, g: 0.12, drag: 0.94, life: 1, decay: 0.018 + Math.random() * 0.02, s: 2.5 + Math.random() * 3.5, c: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, kind: kind || (i % 3 === 0 ? 'star' : 'dot') }); }
    kick();
  },
  confetti(n = 140) {
    if (!motionAllowed()) return;
    const r = app.getBoundingClientRect();
    for (let i = 0; i < n; i++) parts.push({ x: r.width / 2 + (Math.random() - 0.5) * 60, y: r.height * 0.32, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, g: 0.28, drag: 0.975, life: 1, decay: 0.004 + Math.random() * 0.004, s: 8 + Math.random() * 7, c: CONF[i % CONF.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, kind: 'conf' });
    for (let side = 0; side < 2; side++) for (let i = 0; i < n / 3; i++) parts.push({ x: side ? r.width + 10 : -10, y: r.height * 0.75, vx: (side ? -1 : 1) * (6 + Math.random() * 9), vy: -10 - Math.random() * 10, g: 0.28, drag: 0.975, life: 1, decay: 0.005 + Math.random() * 0.004, s: 8 + Math.random() * 6, c: CONF[i % CONF.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, kind: 'conf' });
    kick();
  },
  sparkle(el) { const r = el.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 12, spread: 4 }); el.classList.remove('fx-pulse'); void el.offsetWidth; el.classList.add('fx-pulse'); },
  shake(el) { el.classList.remove('fx-shake'); void el.offsetWidth; el.classList.add('fx-shake'); },
  pulse(el) { el.classList.remove('fx-pulse'); void el.offsetWidth; el.classList.add('fx-pulse'); },
  floatText(x, y, text, cls = '') { if (!motionAllowed() && cls !== 'big') return; const [lx, ly] = local(x, y); const d = document.createElement('div'); d.className = 'float-text ' + cls; d.textContent = text; d.style.left = lx + 'px'; d.style.top = ly + 'px'; app.appendChild(d); setTimeout(() => d.remove(), 1300); },
  // con movimiento reducido, solo vibraciones cortas (se mantiene la respuesta, sin patrones intensos)
  haptic(p = 12) { if (!motionAllowed()) p = Array.isArray(p) ? Math.min(20, p[0] || 0) : Math.min(20, p); if (store.state.settings.haptics && navigator.vibrate)  try { navigator.vibrate(p); } catch {} },
  // monedas que vuelan de un punto a un elemento (el contador)
  coins(fromX, fromY, toEl, n = 8, onEach) {
    if (!motionAllowed()) { for (let i = 0; i < n; i++) onEach && onEach(i); sfx.coin(0); return; } // sin vuelo: el contador sube directamente
    const [fx0, fy0] = local(fromX, fromY), tr = toEl.getBoundingClientRect(), [tx, ty] = local(tr.left + 22, tr.top + tr.height / 2);
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div'); c.className = 'coin-fly'; c.innerHTML = icons.coin; app.appendChild(c);
      const ox = (Math.random() - 0.5) * 120, oy = (Math.random() - 0.5) * 90;
      const a = c.animate([
        { transform: `translate(${fx0}px,${fy0}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${fx0 + ox}px,${fy0 + oy}px) scale(1.15)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${tx}px,${ty}px) scale(.7)`, opacity: 1 }], { duration: 900 + i * 70, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
      a.onfinish = () => { c.remove(); sfx.coin(i); onEach && onEach(i); };
    }
  },
};
