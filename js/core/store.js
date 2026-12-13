// Estado del jugador guardado en el móvil (localStorage). Sin cuentas ni servidores.
const KEY = 'owlby.v1';
export const SCHEMA = 3;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const isDate = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const num = (x, def = 0, min = 0, max = 1e9) => (typeof x === 'number' && isFinite(x) ? Math.min(max, Math.max(min, x)) : def);
const DAILY_KEEP = 400, RUNS_KEEP = 30, IMPORT_MAX = 2 * 1024 * 1024;

const DEFAULT = () => ({
  v: SCHEMA, lang: null, createdAt: today(),
  settings: { sound: true, music: true, haptics: true, textScale: 1, motion: true },
  coins: 150, xp: 0,
  stars: {},            // clave de nivel -> 1..3 (mejor resultado)
  paid: {},             // clave de nivel -> {c, x}: monedas y XP ya pagadas por ese nivel (no se paga dos veces)
  runs: [],             // últimas partidas cobradas [{id, res}] para que una victoria no se cobre dos veces
  diff: { ws: 'easy', su: 'facil', cr: 'easy' },
  streak: { count: 0, best: 0, last: null, days: [] },
  daily: {},            // fecha -> {ws:true, su:true, cr:true, all:true}
  gift: { last: null, n: 0 },
  ach: {},              // id -> fecha
  stats: { played: { ws: 0, su: 0, cr: 0 }, perfect: 0, words: 0, hints: 0, timeMs: 0 },
  saves: {},            // partidas a medias: clave -> estado
  seen: {},
});

// Multiplicador de dificultad sacado de la clave (sin importar levels.js para no crear dependencias circulares)
const MULT = { easy: 1, medium: 1.3, hard: 1.6, facil: 1, medio: 1.3, dificil: 1.6, experto: 2 };
export function keyMult(key) {
  let m = /^(?:ws|cr)-[a-z]{2}-[^:]+:([a-z]+):\d+$/.exec(key); if (m) return MULT[m[1]] || 1;
  m = /^su-([a-z]+):\d+$/.exec(key); if (m) return MULT[m[1]] || 1;
  if (/^daily:.*:(ws|cr|su)$/.test(key)) return 1.3;
  return 1;
}
// Economía lenta (7-dic, decidido por Pablo: progreso largo para que la app dure). Repetir no paga; mejorar paga la diferencia.
export const rewardFor = (stars, mult) => ({ c: Math.round((4 + stars * 5) * mult), x: Math.round((20 + stars * 10) * mult) });

// Valida y repara cualquier estado (cargado, migrado o importado). Nunca lanza.
export function sanitize(raw) {
  const d = DEFAULT(), s = isObj(raw) ? raw : {};
  const out = { ...d, v: SCHEMA };
  out.lang = s.lang === 'en' || s.lang === 'es' ? s.lang : null;
  out.createdAt = isDate(s.createdAt) ? s.createdAt : d.createdAt;
  const st = isObj(s.settings) ? s.settings : {};
  out.settings = { sound: st.sound !== false, music: st.music !== false, haptics: st.haptics !== false, motion: st.motion !== false, textScale: num(st.textScale, 1, 0.9, 2) };
  out.coins = Math.round(num(s.coins, d.coins)); out.xp = Math.round(num(s.xp, 0));
  out.stars = {}; if (isObj(s.stars)) for (const k in s.stars) { const n = s.stars[k] | 0; if (n >= 1 && n <= 3 && k.length < 120) out.stars[k] = n; }
  out.paid = {}; if (isObj(s.paid)) for (const k in s.paid) { const p = s.paid[k]; if (isObj(p) && out.stars[k]) out.paid[k] = { c: Math.round(num(p.c)), x: Math.round(num(p.x)) }; }
  out.runs = Array.isArray(s.runs) ? s.runs.filter(r => isObj(r) && typeof r.id === 'string').slice(-RUNS_KEEP) : [];
  const df = isObj(s.diff) ? s.diff : {};
  out.diff = { ws: ['easy', 'medium', 'hard'].includes(df.ws) ? df.ws : 'easy', cr: ['easy', 'medium', 'hard'].includes(df.cr) ? df.cr : 'easy', su: ['facil', 'medio', 'dificil', 'experto'].includes(df.su) ? df.su : 'facil' };
  const sk = isObj(s.streak) ? s.streak : {};
  out.streak = { count: Math.round(num(sk.count)), best: Math.round(num(sk.best)), last: isDate(sk.last) ? sk.last : null, days: Array.isArray(sk.days) ? [...new Set(sk.days.filter(isDate))].sort().slice(-DAILY_KEEP) : [] };
  out.streak.best = Math.max(out.streak.best, out.streak.count);
  out.daily = {}; if (isObj(s.daily)) for (const k in s.daily) if (isDate(k) && isObj(s.daily[k])) { const v = s.daily[k], o = {}; for (const g of ['ws', 'su', 'cr', 'all']) if (v[g] === true) o[g] = true; out.daily[k] = o; }
  const g = isObj(s.gift) ? s.gift : {}; out.gift = { last: isDate(g.last) ? g.last : null, n: Math.round(num(g.n)) };
  out.ach = {}; if (isObj(s.ach)) for (const k in s.ach) if (isDate(s.ach[k])) out.ach[k] = s.ach[k];
  const ss = isObj(s.stats) ? s.stats : {}, pl = isObj(ss.played) ? ss.played : {};
  out.stats = { played: { ws: Math.round(num(pl.ws)), su: Math.round(num(pl.su)), cr: Math.round(num(pl.cr)) }, perfect: Math.round(num(ss.perfect)), words: Math.round(num(ss.words)), hints: Math.round(num(ss.hints)), timeMs: num(ss.timeMs, 0, 0, 1e13) };
  out.saves = {}; if (isObj(s.saves)) for (const k in s.saves) if (isObj(s.saves[k]) && k.length < 120) out.saves[k] = s.saves[k];
  out.seen = isObj(s.seen) ? s.seen : {};
  return out;
}

// Migraciones por versión. Cada una recibe el estado crudo y lo sube un escalón.
const MIGRATIONS = {
  // v1 -> v2: la sopa y el criptograma guardan estrellas por dificultad
  2(s) {
    const diff = isObj(s.diff) ? s.diff : {};
    const fix = (k) => { const m = /^(ws|cr)-(en|es)-([^:]+):(\d+)$/.exec(k); return m ? `${m[1]}-${m[2]}-${m[3]}:${diff[m[1]] || 'easy'}:${m[4]}` : k; };
    const st = {}; if (isObj(s.stars)) for (const k in s.stars) st[fix(k)] = s.stars[k]; s.stars = st;
    const sv = {}; if (isObj(s.saves)) for (const k in s.saves) { const nk = fix(k); sv[nk] = s.saves[k]; if (isObj(sv[nk]) && isObj(sv[nk]._route)) sv[nk]._route.key = nk; } s.saves = sv;
  },
  // v2 -> v3: registro de lo ya pagado por nivel (los niveles terminados antes cuentan como pagados)
  3(s) {
    s.paid = {}; if (isObj(s.stars)) for (const k in s.stars) { const n = s.stars[k] | 0; if (n >= 1 && n <= 3) s.paid[k] = rewardFor(n, keyMult(k)); }
    s.runs = [];
  },
};
export function migrate(raw) {
  const s = isObj(raw) ? raw : {};
  let v = typeof s.v === 'number' ? s.v : 1;
  while (v < SCHEMA) { v++; if (MIGRATIONS[v]) MIGRATIONS[v](s); s.v = v; }
  return s;
}

let listeners = [], errListeners = [];
export const store = {
  state: null,
  saveError: null,
  load() {
    let raw = null, txt = null;
    try { txt = localStorage.getItem(KEY); } catch (e) { this.saveError = e; }
    if (txt) {
      try { raw = JSON.parse(txt); }
      catch (e) { try { localStorage.setItem(KEY + '.corrupt', txt); } catch {} raw = null; } // datos rotos: se apartan, no se tiran
      if (raw && isObj(raw) && (raw.v || 1) < SCHEMA) { try { localStorage.setItem(`${KEY}.backup-v${raw.v || 1}`, txt); } catch {} } // copia antes de migrar
    }
    this.state = sanitize(migrate(raw));
    this.prune();
    return this.state;
  },
  save() {
    let ok = true;
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); this.saveError = null; }
    catch (e) { ok = false; this.saveError = e; errListeners.forEach(f => f(e)); }
    listeners.forEach(f => f(this.state));
    return ok;
  },
  on(f) { listeners.push(f); return () => (listeners = listeners.filter(x => x !== f)); },
  onSaveError(f) { errListeners.push(f); return () => (errListeners = errListeners.filter(x => x !== f)); },
  reset() { try { localStorage.setItem(KEY + '.before-reset', JSON.stringify(this.state)); localStorage.removeItem(KEY); } catch {} this.load(); this.save(); },
  today,
  // retos diarios de hace más de 400 días: fuera
  prune() { const t = today(); for (const k in this.state.daily) if (dayDiff(k, t) > DAILY_KEEP) delete this.state.daily[k]; },

  // ---- exportar / importar (archivo JSON local; nada sale del móvil) ----
  exportData() { return JSON.stringify({ app: 'owlby-puzzles', schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), data: this.state }); },
  importData(text) {
    if (typeof text !== 'string' || !text.length) throw new Error('empty');
    if (text.length > IMPORT_MAX) throw new Error('too-big');
    let j; try { j = JSON.parse(text); } catch { throw new Error('not-json'); }
    if (!isObj(j) || j.app !== 'owlby-puzzles' || !isObj(j.data)) throw new Error('not-owlby');
    if (typeof j.schemaVersion !== 'number' || j.schemaVersion > SCHEMA) throw new Error('newer-version');
    const next = sanitize(migrate({ ...j.data, v: j.schemaVersion }));
    try { localStorage.setItem(KEY + '.before-import', JSON.stringify(this.state)); } catch {}
    this.state = next; this.prune();
    if (!this.save()) throw new Error('save-failed');
    return { stars: Object.keys(next.stars).length, coins: next.coins };
  },

  // ---- monedas ----
  addCoins(n) { this.state.coins = Math.max(0, this.state.coins + n); this.save(); },
  spend(n) { if (this.state.coins < n) return false; this.state.coins -= n; this.save(); return true; },

  // ---- experiencia y nivel de jugador ----
  levelInfo(xp = this.state.xp) { let lvl = 1, need = 150, rest = xp; while (rest >= need) { rest -= need; lvl++; need = 150 + (lvl - 1) * 80; } return { lvl, cur: rest, need, pct: rest / need }; },
  addXp(n, save = true) { const before = this.levelInfo().lvl; this.state.xp += n; if (save) this.save(); return this.levelInfo().lvl > before; },

  // ---- racha diaria (cuenta al terminar el primer puzle del día) ----
  touchStreak(save = true) {
    const s = this.state.streak, t = today();
    if (s.last === t) return false;
    // fecha guardada en el futuro (reloj cambiado): no se suma ni se pierde; se corrige a hoy
    if (s.last && dayDiff(s.last, t) < 0) { s.last = t; if (save) this.save(); return false; }
    s.count = s.last && dayDiff(s.last, t) === 1 ? s.count + 1 : 1;
    s.best = Math.max(s.best, s.count); s.last = t;
    if (!s.days.includes(t)) s.days.push(t);
    if (s.days.length > DAILY_KEEP) s.days = s.days.slice(-DAILY_KEEP);
    if (save) this.save(); return true;
  },
  streakAlive() { const s = this.state.streak; if (!s.last) return 0; const dd = dayDiff(s.last, today()); return dd <= 1 ? s.count : 0; },

  // ---- regalo diario (idempotente: abrirlo dos veces el mismo día no paga dos veces) ----
  giftReady() { return this.state.gift.last !== today(); },
  openGift() {
    if (!this.giftReady()) return 0;
    const g = this.state.gift, st = Math.max(1, this.streakAlive());
    const coins = 15 + Math.min(st, 10) * 5 + Math.floor(Math.random() * 4) * 5;
    g.last = today(); g.n++; this.state.coins += coins; this.save(); return coins;
  },

  // ---- niveles ----
  setStars(key, n) { const prev = this.state.stars[key] || 0; if (n > prev) this.state.stars[key] = n; this.save(); return prev; },
  starsOf(key) { return this.state.stars[key] || 0; },
  starsByPrefix(prefix) { let t = 0; for (const k in this.state.stars) if (k.startsWith(prefix)) t += this.state.stars[k]; return t; },
  countByPrefix(prefix) { let t = 0; for (const k in this.state.stars) if (k.startsWith(prefix)) t++; return t; },
  dailyOf(date = today()) { return this.state.daily[date] || (this.state.daily[date] = {}); },
};
store.load();
