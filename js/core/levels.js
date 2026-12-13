// Colecciones y niveles de cada juego, a partir de los datos de los libros.
import { store } from './store.js';
import { clean } from '../engines/wordsearch.js';

const cache = {};
// Carga de datos con comprobación y reintentos; si falla, no se queda guardada la promesa rota (se puede volver a intentar)
async function json(path) {
  if (!cache[path]) cache[path] = (async () => {
    let err;
    for (let i = 0; i < 3; i++) {
      try { const r = await fetch(path); if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = await r.json(); if (!Array.isArray(j) || !j.length) throw new Error('datos vacíos'); return j; }
      catch (e) { err = e; await new Promise(res => setTimeout(res, 400 * (i + 1))); }
    }
    throw err;
  })().catch(e => { delete cache[path]; throw e; });
  return cache[path];
}

// Nombre, emoji y colores de cada libro convertido en colección de sopas
const WS_META = {
  '001': { en: 'Classic America', es: 'América clásica', e: '🍔', g: ['#ef6f5e', '#b8324f'] },
  '009': { en: 'Easy & Breezy', es: 'Fácil y tranquila', e: '🌷', g: ['#7fb685', '#3f8a6a'] },
  '017': { en: 'Wild Animals', es: 'Animales salvajes', e: '🦊', g: ['#e39b1f', '#a4560d'] },
  '018': { en: 'Hometown Trades', es: 'Oficios del pueblo', e: '💈', g: ['#2fa4a9', '#1d6a7c'] },
  '015': { en: 'Totally 80s', es: 'Los años 80', e: '📼', g: ['#c060d8', '#6a3cc8'] },
  '008': { en: 'Brain Games Mix', es: 'Mezcla de temas', e: '🧩', g: ['#5b8def', '#3557b8'] },
  '005': { en: 'Bible Stories', es: 'Historias de la Biblia', e: '📖', g: ['#4a6bd8', '#2a3d8f'] },
  '021': { en: 'Women of Faith', es: 'Mujeres de fe', e: '🕊️', g: ['#d987b0', '#a14a7a'] },
  '013': { en: 'Kids Corner', es: 'Rincón infantil', e: '🦕', g: ['#9ccf4f', '#4f9a2c'] },
  '007': { en: 'A Trip Around Spain', es: 'Un paseo por España', e: '🏰', g: ['#ef6f5e', '#b8324f'] },
  '014': { en: 'Animals', es: 'Animales', e: '🐴', g: ['#e39b1f', '#a4560d'] },
  '016': { en: 'Old Trades', es: 'Oficios de antes', e: '⚒️', g: ['#2fa4a9', '#1d6a7c'] },
  '019': { en: "Grandma's Kitchen", es: 'La cocina de la abuela', e: '🥘', g: ['#e0763a', '#a3401c'] },
  '002': { en: 'Memories of Spain', es: 'La España de antes', e: '📻', g: ['#c060d8', '#6a3cc8'] },
  '022': { en: 'Sacred History', es: 'Historia Sagrada', e: '✝️', g: ['#4a6bd8', '#2a3d8f'] },
  '012': { en: 'Kids Corner', es: 'Rincón infantil', e: '🦁', g: ['#9ccf4f', '#4f9a2c'] },
};
const ORDER_ALL = { en: ['009', '001', '017', '018', '015', '008', '005', '021', '013'], es: ['007', '014', '019', '016', '002', '022', '012'] };
// Versión pública para adultos (decisión de Pablo 7-dic): el "Rincón infantil" (libros 013 y 012) no se muestra.
// Los datos siguen en data/*.json; poner ADULT_RELEASE = false para una futura versión familiar.
export const ADULT_RELEASE = true;
const KIDS_BOOKS = ['013', '012'];
const ORDER = Object.fromEntries(Object.entries(ORDER_ALL).map(([l, list]) => [l, ADULT_RELEASE ? list.filter(b => !KIDS_BOOKS.includes(b)) : list]));

export const WS_DIFF = {
  easy: { size: 9, words: 7, level: 'easy', en: 'Easy', es: 'Fácil', mult: 1, info: { en: '9×9 · 7 words · → ↓', es: '9×9 · 7 palabras · → ↓' } },
  medium: { size: 11, words: 9, level: 'medium', en: 'Medium', es: 'Media', mult: 1.3, info: { en: '11×11 · 9 words · + diagonals ↘', es: '11×11 · 9 palabras · + diagonales ↘' } },
  hard: { size: 12, words: 11, level: 'hard', en: 'Hard', es: 'Difícil', mult: 1.6, info: { en: '12×12 · 11 words · any direction, even backwards', es: '12×12 · 11 palabras · en todas direcciones, también al revés' } },
};
export const SU_DIFF = {
  facil: { en: 'Easy', es: 'Fácil', e: '🌱', g: ['#7fb685', '#3f8a6a'], mult: 1 },
  medio: { en: 'Medium', es: 'Medio', e: '🌿', g: ['#2fa4a9', '#1d6a7c'], mult: 1.3 },
  dificil: { en: 'Hard', es: 'Difícil', e: '🔥', g: ['#e39b1f', '#a4560d'], mult: 1.6 },
  experto: { en: 'Expert', es: 'Experto', e: '👑', g: ['#7B6CF6', '#4a3bd0'], mult: 2 },
};
export const CR_DIFF = {
  easy: { reveal: 4, en: 'Easy', es: 'Fácil', mult: 1, info: { en: '4 letters given as clues', es: 'Te damos 4 letras de pista' } },
  medium: { reveal: 2, en: 'Medium', es: 'Media', mult: 1.3, info: { en: '2 letters given as clues', es: 'Te damos 2 letras de pista' } },
  hard: { reveal: 0, en: 'Hard', es: 'Difícil', mult: 1.6, info: { en: 'No clues: crack it from scratch', es: 'Sin pistas: descífralo desde cero' } },
};
const SU_PER = 60, CR_PER = 25;
const CR_G = [['#2fa4a9', '#1d6a7c'], ['#c060d8', '#6a3cc8'], ['#e0763a', '#a3401c'], ['#5b8def', '#3557b8'], ['#7fb685', '#3f8a6a'], ['#d987b0', '#a14a7a'], ['#e39b1f', '#a4560d'], ['#4a6bd8', '#2a3d8f']];
const CR_E = ['📜', '🗝️', '🪶', '🕯️', '🔮', '✉️', '⏳', '🧭', '📯', '🏺', '🎐', '🪔', '🌙'];

// Devuelve [{id, title, emoji, grad, levels: n, key(i) }]
export async function collections(game, lang) {
  if (game === 'ws') {
    const packs = await json(`data/wordpacks_${lang}.json`);
    return ORDER[lang].map(b => {
      const list = packs.filter(p => p.book === b), m = WS_META[b];
      return { id: `ws-${lang}-${b}`, game, title: m[lang], emoji: m.e, grad: m.g, count: list.length, items: list };
    });
  }
  if (game === 'su') return Object.entries(SU_DIFF).map(([k, m]) => ({ id: `su-${k}`, game, title: m[lang], emoji: m.e, grad: m.g, count: SU_PER, level: k }));
  if (game === 'cr') {
    const q = await json(`data/quotes_${lang}.json`), out = [];
    for (let i = 0; i * CR_PER < q.length; i++) out.push({ id: `cr-${lang}-${i + 1}`, game, title: (lang === 'es' ? 'Refranes · Vol. ' : 'Words of Wisdom · Vol. ') + (i + 1), emoji: CR_E[i % CR_E.length], grad: CR_G[i % CR_G.length], count: Math.min(CR_PER, q.length - i * CR_PER), items: q.slice(i * CR_PER, (i + 1) * CR_PER) });
    return out;
  }
}
// Desbloqueo: las 3 primeras abiertas; las demás piden estrellas del juego en ese idioma
export function unlockNeed(idx) { return idx < 3 ? 0 : (idx - 2) * 25; }
// Sopa y criptograma: cada dificultad tiene su propio camino y sus estrellas. Sudoku: la dificultad ya es la colección.
export const levelKey = (coll, i, diff) => coll.game === 'su' || !diff ? `${coll.id}:${i}` : `${coll.id}:${diff}:${i}`;
export const diffMult = (game, diff) => ((game === 'ws' ? WS_DIFF : game === 'cr' ? CR_DIFF : SU_DIFF)[diff] || {}).mult || 1;

// Datos concretos para crear el nivel i (0-based) de una colección
export function levelData(coll, i, diff, lang) {
  const key = levelKey(coll, i, diff);
  const seedBase = [...(`${coll.id}:${i}` + diff)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  if (coll.game === 'ws') {
    const d = WS_DIFF[diff], pack = coll.items[i];
    // temas con pocas palabras cortas: agranda el tablero lo justo para que quepan las palabras de la dificultad
    // (se cuentan palabras reales que caben, no longitudes distintas; el motor agranda más si aun así no salen todas)
    let size = d.size; const lens = [...new Set(pack.words.map(w => clean(w)))].map(w => w.length).filter(l => l >= 3);
    while (size < 13 && lens.filter(l => l <= size).length < d.words) size++;
    return { key, seed: seedBase, data: { pack, size, words: d.words, level: d.level, title: pack.titles[0] || pack.theme } };
  }
  if (coll.game === 'su') return { key, seed: 1000 + i * 37 + ['facil', 'medio', 'dificil', 'experto'].indexOf(coll.level) * 100000, data: { level: coll.level } };
  if (coll.game === 'cr') return { key, seed: seedBase, data: { quote: coll.items[i], reveal: CR_DIFF[diff].reveal } };
}

// Reto del día: un puzle de cada juego, igual para todo el mundo ese día
export async function dailyLevels(lang, date = store.today()) {
  const n = [...date].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5);
  const ws = await collections('ws', lang), cr = await collections('cr', lang);
  const wc = ws[n % ws.length], cc = cr[n % cr.length];
  const wi = n % wc.count, ci = (n >> 3) % cc.count;
  const w = levelData(wc, wi, 'medium', lang), c = levelData(cc, ci, 'medium', lang);
  return {
    ws: { ...w, key: `daily:${date}:${lang}:ws`, coll: wc, index: wi, diff: 'medium' },
    su: { key: `daily:${date}:su`, seed: 900000 + (n % 50000), data: { level: 'medio' }, coll: { id: 'daily', game: 'su', title: '' }, index: 0, diff: 'medio' },
    cr: { ...c, key: `daily:${date}:${lang}:cr`, coll: cc, index: ci, diff: 'medium' },
  };
}

// Reconstruye una partida a medias a partir de lo mínimo guardado (juego, colección, índice, dificultad, reto diario).
// Las partidas guardadas con el formato antiguo (que copiaba todos los datos) se devuelven tal cual.
export async function resolveRoute(R) {
  if (!R || !R.game) return null;
  if (R.data) return R;
  // la sopa y el criptograma dependen del idioma en que se empezaron; el sudoku no (se muestra en el idioma actual)
  const lang = R.game === 'su' ? (store.state.lang || 'en') : (R.lang || (/^(?:ws|cr)-(en|es)-/.exec(R.collId || '') || [])[1] || store.state.lang || 'en');
  if (R.daily) { const L = await dailyLevels(lang, R.daily); const d = L[R.game]; return d && d.key === R.key ? { game: R.game, ...d, daily: R.daily } : null; }
  const list = await collections(R.game, lang); const c = list && list.find(x => x.id === R.collId);
  if (!c || !(R.index >= 0 && R.index < c.count)) return null;
  const L = levelData(c, R.index, R.diff, lang);
  if (L.key !== R.key) return null;
  return { game: R.game, ...L, coll: { id: c.id, game: c.game, title: c.title, count: c.count }, collId: c.id, index: R.index, diff: R.diff };
}
