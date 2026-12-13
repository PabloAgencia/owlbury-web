// Sonido: efectos grabados de Pixabay (www/audio, ver app/sonido/FUENTES.txt) con WebAudio,
// tonos que suben acelerando la grabación, reserva sintetizada si algo no carga, y música de fondo con fundidos.
import { store } from './store.js';

let ctx = null, master = null, sfxBus = null, verb = null;
const BUF = {};
const FILES = ['tap', 'pop', 'place', 'found', 'unit', 'wrong', 'coin', 'win', 'chest', 'achievement', 'levelup', 'whoosh'];
const PENTA = [0, 2, 4, 7, 9];
const penta = (i, base = 0) => base + PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
const noteHz = (semi) => 440 * Math.pow(2, (semi - 9) / 12);

function impulse(sec = 1.8) {
  const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  return b;
}
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); music.kick(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 1;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  verb = ctx.createConvolver(); verb.buffer = impulse(); const vg = ctx.createGain(); vg.gain.value = 0.18; verb.connect(vg).connect(master);
  FILES.forEach(n => fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(d => (BUF[n] = d)).catch(() => {}));
  applySettings(); music.kick();
}
export function applySettings() {
  if (ctx) sfxBus.gain.setTargetAtTime(store.state.settings.sound ? 1 : 0, ctx.currentTime, 0.03);
  music.apply();
}
const on = () => ctx && store.state.settings.sound;

function play(name, { rate = 1, vol = 1, when = 0, rev = 0 } = {}) {
  const b = BUF[name]; if (!b) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(sfxBus); if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r).connect(verb); }
  s.start(ctx.currentTime + when); return true;
}
// --- reserva sintetizada ---
function tone(freq, { type = 'sine', dur = 0.25, vol = 0.3, attack = 0.005, when = 0, slide = 0, rev = 0.3 } = {}) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxBus); if (rev) { const s = ctx.createGain(); s.gain.value = rev; g.connect(s).connect(verb); }
  o.start(t); o.stop(t + dur + 0.05);
}
const bell = (f, o = {}) => { tone(f, { dur: 1.1, vol: 0.2, ...o }); tone(f * 2.01, { dur: 0.6, vol: 0.07, ...o }); };
function noise(dur = 0.2, { vol = 0.12, freq = 1200, sweep = 0 } = {}) {
  const t = ctx.currentTime, n = ctx.createBufferSource(), len = ctx.sampleRate * dur, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(sfxBus); n.start(t);
}
const st = (i) => Math.pow(2, i / 12);

export const sfx = {
  tap() { if (!on()) return; play('tap', { vol: 0.8 }) || tone(880, { type: 'triangle', dur: 0.07, vol: 0.12, slide: 0.8 }); },
  soft() { if (!on()) return; play('tap', { vol: 0.5, rate: 1.2 }) || tone(520, { dur: 0.09, vol: 0.12 }); },
  select(i = 0) { if (!on()) return; play('pop', { rate: st(penta(i, -2)), rev: 0.15 }) || tone(noteHz(penta(i, 12)), { type: 'triangle', dur: 0.18, vol: 0.18 }); },
  letter(i = 0) { if (!on()) return; play('pop', { rate: st(penta(i, 5)), vol: 0.9, rev: 0.2 }) || tone(noteHz(penta(i, 19)), { dur: 0.22, vol: 0.18 }); },
  place() { if (!on()) return; play('place', { rate: 0.95 + Math.random() * 0.1 }) || tone(660, { dur: 0.12, vol: 0.2 }); },
  erase() { if (!on()) return; noise(0.12, { vol: 0.08, freq: 2400, sweep: 0.4 }); },
  pop() { if (!on()) return; play('pop', { rate: 0.8 }) || tone(300, { dur: 0.12, vol: 0.25, slide: 2.4 }); },
  wrong() { if (!on()) return; play('wrong', { vol: 0.8 }) || tone(220, { type: 'triangle', dur: 0.22, vol: 0.2, slide: 0.7 }); },
  found() { if (!on()) return; play('found', { rev: 0.25 }) || [0, 4, 7, 12].forEach((s, k) => bell(noteHz(24 + s), { when: k * 0.06 })); },
  unit() { if (!on()) return; play('unit', { vol: 0.9, rev: 0.2 }) || [0, 2, 4, 7, 9, 12].forEach((s, k) => tone(noteHz(24 + s), { dur: 0.35, vol: 0.12, when: k * 0.045 })); },
  combo(n = 2) { if (!on()) return; play('found', { rate: st(Math.min(n, 6) * 2), vol: 0.8, rev: 0.3 }); play('unit', { rate: 1.2, vol: 0.5, when: 0.08 }) || [0, 7, 12, 16].forEach((s, k) => tone(noteHz(26 + n * 2 + s), { type: 'square', dur: 0.14, vol: 0.06, when: k * 0.05 })); },
  whoosh() { if (!on()) return; play('whoosh', { vol: 0.8 }) || noise(0.35, { vol: 0.1, freq: 400, sweep: 6 }); },
  coin(k = 0) { if (!on()) return; play('coin', { rate: st(Math.min(k, 8)), vol: 0.75 }) || tone(1975 + k * 60, { type: 'square', dur: 0.15, vol: 0.05 }); },
  star(i = 0) { if (!on()) return; const b = noteHz(24 + [0, 4, 7][i] ?? 0); bell(b); bell(b * 1.5, { when: 0.05, vol: 0.08 }); play('unit', { rate: st([0, 4, 7][i] ?? 0), vol: 0.45 }); },
  win() { if (!on()) return; play('win', { rev: 0.2 }) || [0, 4, 7, 12, 16, 19, 24].forEach((s, k) => tone(noteHz(12 + s), { type: 'triangle', dur: 0.4, vol: 0.14, when: k * 0.08 })); },
  chest() { if (!on()) return; play('chest') || [0, 4, 7, 11, 14].forEach((s, k) => bell(noteHz(19 + s), { when: 0.25 + k * 0.07 })); },
  unlock() { if (!on()) return; play('achievement', { vol: 0.85 }) || bell(noteHz(31)); },
  levelup() { if (!on()) return; play('levelup') || [0, 4, 7, 12].forEach(s => bell(noteHz(26 + s), { when: 0.1 })); },
};

// ---- Música de fondo: menús = mágica; partidas = lista de piano/lofi que va rotando ----
const TRACKS = { menu: ['music_menu'], game: ['music_1', 'music_2', 'music_3', 'music_4'] };
const VOL = 0.32;
export const music = (() => {
  let mode = 'menu', cur = null, gi = Math.floor(Math.random() * 4), fadeT = null;
  const make = (name) => { const a = new Audio(`audio/${name}.mp3`); a.preload = 'auto'; a.volume = 0; a.loop = mode === 'menu'; return a; };
  function fade(a, to, ms, done) { const from = a.volume, t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = from + (to - from) * k; if (k < 1) requestAnimationFrame(step); else done && done(); }; requestAnimationFrame(step); }
  function startTrack() {
    if (!ctx || !store.state.settings.music || document.hidden) return;
    const list = TRACKS[mode], name = mode === 'menu' ? list[0] : list[gi++ % list.length];
    const old = cur; const a = make(name); cur = a; a._name = name;
    a.addEventListener('ended', () => { if (cur === a && mode === 'game') startTrack(); });
    a.play().then(() => fade(a, VOL, 1500)).catch(() => {});
    if (old) fade(old, 0, 900, () => old.pause());
  }
  return {
    state() { return cur ? { track: cur._name, paused: cur.paused, t: Math.round(cur.currentTime), vol: +cur.volume.toFixed(2) } : null; },
    setMode(m) { if (m === mode && cur) return; mode = m; if (cur && m === 'menu' && cur._name === 'music_menu') return; startTrack(); },
    kick() { if (!cur || cur.paused) startTrack(); },
    apply() { if (!store.state.settings.music) { if (cur) { const c = cur; cur = null; fade(c, 0, 500, () => c.pause()); } } else if (!cur) startTrack(); },
    hidden(h) { if (!cur) return; if (h) cur.pause(); else if (store.state.settings.music) cur.play().catch(() => {}); },
  };
})();
document.addEventListener('visibilitychange', () => { music.hidden(document.hidden); if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });

export function audioDebug() { return { ctx: ctx && ctx.state, loaded: Object.keys(BUF), music: music.state() }; }
