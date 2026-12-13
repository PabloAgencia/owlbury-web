// Recompensas al terminar un puzle, logros y estadísticas.
import { store, rewardFor } from './store.js';
import { diffMult } from './levels.js';

export const ACH = [
  { id: 'first', e: '🌟', en: ['First Puzzle', 'Solve your first puzzle'], es: ['Primer pasatiempo', 'Resuelve tu primer pasatiempo'], ok: s => total(s) >= 1 },
  { id: 'ws1', e: '🔍', en: ['Word Hunter', 'Finish a word search'], es: ['Cazapalabras', 'Termina una sopa de letras'], ok: s => s.stats.played.ws >= 1 },
  { id: 'su1', e: '🔢', en: ['Number Sense', 'Finish a sudoku'], es: ['Buen ojo para los números', 'Termina un sudoku'], ok: s => s.stats.played.su >= 1 },
  { id: 'cr1', e: '🗝️', en: ['Code Breaker', 'Crack a cryptogram'], es: ['Descifrador', 'Descifra un criptograma'], ok: s => s.stats.played.cr >= 1 },
  { id: 'all3', e: '🎩', en: ['All-Rounder', 'Finish one of each game'], es: ['Todoterreno', 'Termina uno de cada juego'], ok: s => s.stats.played.ws && s.stats.played.su && s.stats.played.cr },
  { id: 'perfect1', e: '💎', en: ['Flawless', 'Get 3 stars without hints or mistakes'], es: ['Impecable', '3 estrellas sin pistas ni errores'], ok: s => s.stats.perfect >= 1 },
  { id: 'perfect10', e: '👑', en: ['Perfectionist', '10 flawless puzzles'], es: ['Perfeccionista', '10 pasatiempos impecables'], ok: s => s.stats.perfect >= 10 },
  { id: 'win10', e: '🥉', en: ['Getting Warm', 'Solve 10 puzzles'], es: ['Cogiendo carrerilla', 'Resuelve 10 pasatiempos'], ok: s => total(s) >= 10 },
  { id: 'win50', e: '🥈', en: ['Puzzle Fan', 'Solve 50 puzzles'], es: ['Gran aficionado', 'Resuelve 50 pasatiempos'], ok: s => total(s) >= 50 },
  { id: 'win200', e: '🥇', en: ['Puzzle Master', 'Solve 200 puzzles'], es: ['Maestro del pasatiempo', 'Resuelve 200 pasatiempos'], ok: s => total(s) >= 200 },
  { id: 'streak3', e: '🔥', en: ['On a Roll', '3-day streak'], es: ['En racha', 'Racha de 3 días'], ok: s => s.streak.best >= 3 },
  { id: 'streak7', e: '📅', en: ['Week of Wonder', '7-day streak'], es: ['Una semana entera', 'Racha de 7 días'], ok: s => s.streak.best >= 7 },
  { id: 'streak30', e: '🏆', en: ['Unstoppable', '30-day streak'], es: ['Imparable', 'Racha de 30 días'], ok: s => s.streak.best >= 30 },
  { id: 'words100', e: '📚', en: ['Bookworm', 'Find 100 words'], es: ['Ratón de biblioteca', 'Encuentra 100 palabras'], ok: s => s.stats.words >= 100 },
  { id: 'words1000', e: '🦉', en: ['Wise Owl', 'Find 1,000 words'], es: ['Búho sabio', 'Encuentra 1.000 palabras'], ok: s => s.stats.words >= 1000 },
  { id: 'daily1', e: '☀️', en: ['Daily Ritual', 'Complete a full daily challenge'], es: ['Ritual diario', 'Completa un reto del día entero'], ok: s => Object.values(s.daily).some(d => d.all) },
  { id: 'daily7', e: '🌈', en: ['Seven Suns', 'Complete 7 daily challenges'], es: ['Siete soles', 'Completa 7 retos del día'], ok: s => Object.values(s.daily).filter(d => d.all).length >= 7 },
  { id: 'lvl5', e: '⭐', en: ['Rising Star', 'Reach player level 5'], es: ['Estrella en ascenso', 'Llega al nivel 5'], ok: () => store.levelInfo().lvl >= 5 },
  { id: 'lvl15', e: '🌠', en: ['Shining Bright', 'Reach player level 15'], es: ['Brillo propio', 'Llega al nivel 15'], ok: () => store.levelInfo().lvl >= 15 },
  { id: 'rich', e: '💰', en: ['Treasure Keeper', 'Hold 1,000 coins'], es: ['Guardián del tesoro', 'Junta 1.000 monedas'], ok: s => s.coins >= 1000 },
];
// niveles distintos resueltos (repetir el mismo no suma para los logros de cantidad)
const total = s => Object.keys(s.stars).length;

export function checkAch(save = true) {
  const s = store.state, fresh = [];
  for (const a of ACH) if (!s.ach[a.id] && a.ok(s)) { s.ach[a.id] = store.today(); fresh.push(a); }
  if (fresh.length && save) store.save();
  return fresh;
}

// stars: sin pistas ni errores = 3; hasta 2 fallos/pistas = 2; si no, 1
export function starsFor(mistakes, hints) { const f = mistakes + hints * 1; return f === 0 ? 3 : f <= 2 ? 2 : 1; }

export const DAILY_GAME_BONUS = { c: 20, x: 30 }, DAILY_ALL_BONUS = 60;

// Cierra una partida en UNA sola transacción guardada: estrellas, monedas, XP, reto diario, racha,
// estadísticas y logros. La pantalla de victoria solo enseña el resultado ya guardado.
// - runId: identificador de esa partida; si llega dos veces, devuelve el mismo resultado sin volver a pagar.
// - Repetir un nivel solo paga la diferencia si mejoras las estrellas (registro `paid`).
// - En la sopa los fallos se cuentan y salen en pantalla, pero no quitan estrellas (decisión 6).
export function completeLevel({ game, key, diff = null, mistakes = 0, hints = 0, timeMs = 0, words = 0, daily = null, runId = null }) {
  const s = store.state;
  if (runId) { const r = s.runs.find(x => x.id === runId); if (r) return { ...r.res, duplicate: true }; }
  const stars = starsFor(game === 'ws' ? 0 : mistakes, hints);
  const perfect = stars === 3 && !hints && !mistakes;
  const prev = s.stars[key] || 0, best = Math.max(prev, stars);
  s.stars[key] = best;
  const mult = diffMult(game, diff);
  const target = rewardFor(best, mult), paid = s.paid[key] || { c: 0, x: 0 };
  let coins = Math.max(0, target.c - paid.c), xp = Math.max(0, target.x - paid.x);
  s.paid[key] = { c: Math.max(paid.c, target.c), x: Math.max(paid.x, target.x) };
  s.stats.played[game]++; s.stats.timeMs += timeMs; if (prev === 0) s.stats.words += words; if (perfect) s.stats.perfect++;
  let dailyDone = false, dailyGame = false;
  if (daily) {
    const d = store.dailyOf(daily);
    if (!d[game]) { d[game] = true; dailyGame = true; coins += DAILY_GAME_BONUS.c; xp += DAILY_GAME_BONUS.x; }
    if (d.ws && d.su && d.cr && !d.all) { d.all = true; dailyDone = true; coins += DAILY_ALL_BONUS; }
  }
  const streakUp = store.touchStreak(false);
  s.coins += coins;
  const leveledUp = store.addXp(xp, false);
  delete s.saves[key];
  const ach = checkAch(false);
  const res = { stars, prev, best, firstTime: prev === 0, improved: stars > prev, perfect, coins, xp, leveledUp, ach: ach.map(a => a.id), streakUp, dailyDone, dailyGame, mult };
  if (runId) { s.runs.push({ id: runId, res }); if (s.runs.length > 30) s.runs = s.runs.slice(-30); }
  store.save();
  return res;
}
// Para la pantalla: de id de logro a su ficha
export const achById = (id) => ACH.find(a => a.id === id);
