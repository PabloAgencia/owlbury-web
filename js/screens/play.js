// Pantalla de partida (marco común a los 3 juegos) y celebración de victoria.
import { store } from '../core/store.js';
import { sfx, unlockAudio } from '../core/audio.js';
import { fx } from '../core/fx.js';
import { icons } from '../core/icons.js';
import { h, btn, t, go, goBack, registerScreen, modal, toast, resetTo } from '../core/ui.js';
import { makeBg } from '../core/bg.js';
import { completeLevel, achById, DAILY_ALL_BONUS } from '../core/progress.js';
import { collections, levelData } from '../core/levels.js';
import { GAMES, owlImg } from './main.js';

export const HINT_COST = 25;
const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

registerScreen('play', (el, P) => {
  el.append(makeBg('fondo_inicio.webp', true));
  const { game, key } = P;
  const saved = store.state.saves[key] || null;
  // ciclo de vida: al salir de la pantalla se cancelan temporizadores, cargas y callbacks pendientes
  let alive = true; const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms); timers.add(id); return id; };
  // identificador de esta partida: la victoria se cobra una sola vez aunque llegue repetida
  const runId = saved?._run || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  let elapsed = saved?._elapsed || 0, last = performance.now(), running = true, finished = false, mistakes = saved?._mistakes || 0, hints = saved?._hints || 0, inst = null, words = 0;
  const timeChip = h('span', { class: 'chip' }, '⏱ 0:00');
  const missChip = h('span', { class: 'chip', style: { display: mistakes ? '' : 'none' } }, `✖ ${mistakes}`);
  const hintBtn = btn('hint-btn', [h('span', { html: icons.bulb, style: { display: 'contents' } }), h('small', { html: `${icons.coin.replace('<svg', '<svg width="16" height="16"')}${HINT_COST}` })], useHint, { sound: 'pop', label: { en: `Hint, costs ${HINT_COST} coins`, es: `Pista, cuesta ${HINT_COST} monedas` } });
  const title = P.daily ? t({ en: 'Daily Challenge', es: 'Reto del día' }) : (P.data?.title || P.coll?.title || t(GAMES[game].name));
  const DL = { easy: { en: 'Easy', es: 'Fácil' }, medium: { en: 'Medium', es: 'Media' }, hard: { en: 'Hard', es: 'Difícil' } };
  const sub = P.daily ? t(GAMES[game].name) : `${P.coll?.title && P.data?.title ? P.coll.title + ' · ' : ''}${t({ en: 'Level', es: 'Nivel' })} ${P.index + 1}${DL[P.diff] && game !== 'su' ? ' · ' + t(DL[P.diff]) : ''}`;
  const bar = h('i');
  const body = h('div', { class: `play-body game-${game}` });
  el.append(
    h('div', { class: 'play-head' }, btn('icon-btn', icons.back, exit, { sound: 'whoosh', label: { en: 'Back to menu (game is saved)', es: 'Volver al menú (la partida se guarda)' } }), h('div', { class: 'play-title' }, h('b', {}, title), h('small', {}, sub)), hintBtn),
    h('div', { class: 'play-info' }, timeChip, missChip, h('span', { class: 'chip', id: 'play-coins', html: `${icons.coin.replace('<svg', '<svg width="20" height="20"')} <span>${store.state.coins}</span>` })),
    h('div', { class: 'progress' }, bar), body);

  const timer = setInterval(() => { const now = performance.now(); if (running && !document.hidden && !finished) elapsed += now - last; last = now; timeChip.textContent = '⏱ ' + fmt(elapsed); }, 250);
  // partida a medias: solo lo mínimo para reconstruirla (no se copian la colección ni los datos del nivel)
  const route = { game, key, collId: P.collId, index: P.index, diff: P.diff, daily: P.daily || null, lang: store.state.lang, title };
  const persist = (state) => { if (finished || !alive) return; store.state.saves[key] = { ...state, _elapsed: elapsed, _mistakes: mistakes, _hints: hints, _at: Date.now(), _run: runId, _route: route }; store.save(); };
  const ctx = {
    lang: store.state.lang, t,
    level: { key, collectionId: P.collId, index: P.index, seed: P.seed, difficulty: P.diff, data: P.data },
    saved, save: persist, settings: store.state.settings, sfx, fx,
    hud: { setProgress: (p) => (bar.style.width = Math.round(p * 100) + '%'), setMistakes: (n) => { mistakes = n; missChip.style.display = n ? '' : 'none'; missChip.textContent = `✖ ${n}`; fx.pulse(missChip); }, setWords: (n) => (words = n) },
    win: (r) => onWin(r),
  };
  import(`../games/${game}.js`).then(m => { if (!alive) return; inst = m.default.create(body, ctx); }).catch(err => { if (!alive) return; body.append(h('div', { class: 'pad sub' }, t({ en: 'This puzzle could not be loaded. Go back and try again.', es: 'No se pudo cargar este pasatiempo. Vuelve atrás e inténtalo de nuevo.' }))); console.error(err); });
  const onKey = (e) => inst?.keydown && inst.keydown(e);
  addEventListener('keydown', onKey);
  // al pasar a segundo plano (o cerrar la pestaña) se guarda el tiempo jugado de la partida a medias
  const onHide = (e) => { if ((e.type !== 'pagehide' && !document.hidden) || finished || !alive) return; const sv = store.state.saves[key]; if (sv) { sv._elapsed = elapsed; sv._at = Date.now(); store.save(); } };
  document.addEventListener('visibilitychange', onHide); addEventListener('pagehide', onHide);

  function useHint(e) {
    if (finished || !inst) return;
    if (!store.spend(HINT_COST)) {
      sfx.wrong(); fx.shake(hintBtn);
      const m = modal([h('div', { html: owlImg('think', 96) }), h('div', { class: 'h2' }, t({ en: 'Not enough coins', es: 'No tienes monedas suficientes' })),
        h('p', {}, t({ en: 'Solve puzzles, open your daily gift and finish the daily challenge to earn more coins.', es: 'Resuelve pasatiempos, abre el regalo diario y completa el reto del día para ganar más.' })), btn('btn btn-gold', 'OK', () => m.close())]);
      return;
    }
    updCoins();
    if (inst.hint()) { hints++; const r = hintBtn.getBoundingClientRect(); fx.floatText(r.left, r.bottom + 10, `-${HINT_COST}`, 'violet'); persistMeta(); }
    else { store.addCoins(HINT_COST); updCoins(); toast(t({ en: 'Nothing left to reveal!', es: '¡No queda nada por revelar!' })); }
  }
  const persistMeta = () => { if (store.state.saves[key]) { store.state.saves[key]._hints = hints; store.save(); } };
  const updCoins = () => updCoinsTo(store.state.coins);
  function updCoinsTo(n) { const s = el.querySelector('#play-coins span'); if (s) s.textContent = n; }

  function exit() {
    if (!finished && elapsed > 3000) toast(`💾 ${t({ en: 'Game saved', es: 'Partida guardada' })}`);
    goBack();
  }

  function onWin(r = {}) {
    if (finished || !alive) return; finished = true; running = false;
    // todo se guarda AQUÍ, antes de cualquier animación; si la app se cierra después, no se pierde ni se duplica nada
    const res = completeLevel({ game, key, diff: P.diff, mistakes: r.mistakes ?? mistakes, hints: r.hints ?? hints, timeMs: elapsed, words: r.words || 0, daily: P.daily || null, runId });
    updCoinsTo(store.state.coins - res.coins); // el contador sube con la animación hasta el valor ya guardado
    later(() => showWin(res), 650);
  }

  function showWin(res) {
    sfx.win(); fx.confetti(); fx.haptic([30, 40, 30]);
    const titles = res.perfect ? [{ en: 'Perfect!', es: '¡Perfecto!' }, { en: 'Brilliant!', es: '¡Brillante!' }, { en: 'Flawless!', es: '¡Impecable!' }] : res.stars >= 2 ? [{ en: 'Great job!', es: '¡Muy bien!' }, { en: 'Well done!', es: '¡Bien hecho!' }] : [{ en: 'Solved!', es: '¡Resuelto!' }, { en: 'You did it!', es: '¡Lo conseguiste!' }];
    const tt = titles[Math.floor(Math.random() * titles.length)];
    const starRow = h('div', { class: 'stars-row' }, [0, 1, 2].map(() => h('div', { class: 'st', html: icons.star })));
    const coinN = h('span', {}, '0'), xpN = h('span', {}, '0');
    const li0 = store.levelInfo(store.state.xp - res.xp), li1 = store.levelInfo();
    const xpFill = h('i', { style: { width: (li0.pct * 100) + '%' } });
    const nextLabel = P.daily ? t({ en: 'Back to challenge', es: 'Volver al reto' }) : t({ en: 'Next level', es: 'Siguiente nivel' });
    const m = modal([
      h('div', { class: 'rays' }),
      h('div', { html: owlImg(res.perfect ? 'trophy' : 'cheer', 120, 'hop'), style: { marginTop: '-90px' } }),
      h('div', { class: 'h1', style: { color: 'var(--ink)' } }, t(tt)),
      h('div', { style: { color: '#4b536e', fontWeight: 800, marginTop: '4px' } }, `⏱ ${fmt(elapsed)}${res.firstTime ? '' : ' · ' + t({ en: 'Replay', es: 'Repetido' })}`),
      starRow,
      // repetir un nivel: explicar por qué hay (o no) premio, para que nadie piense que es un fallo
      !res.firstTime && !P.daily ? h('div', { style: { color: '#4b536e', fontWeight: 700, fontSize: '15px', margin: '-4px 0 10px' } }, res.improved
        ? t({ en: 'New best! You earn the reward for the extra stars.', es: '¡Mejoras tu marca! Ganas el premio de las estrellas nuevas.' })
        : t({ en: `You already had ${res.best}★ here. Beat it to earn more.`, es: `Ya tenías ${res.best}★ aquí. Supéralo para ganar más.` })) : null,
      h('div', { class: 'reward-row' }, h('div', { class: 'reward', html: icons.coin }, coinN), h('div', { class: 'reward' }, h('span', { style: { color: 'var(--violet)', fontWeight: 900 } }, 'XP'), xpN), res.mult > 1 ? h('div', { class: 'reward bonus' }, `×${res.mult}`) : null),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '14px', color: '#4b536e', padding: '0 8px' } }, h('span', {}, `${t({ en: 'Level', es: 'Nivel' })} ${li1.lvl}`), h('span', {}, `${li1.cur}/${li1.need}`)),
      h('div', { class: 'xpbar' }, xpFill),
      h('div', { style: { display: 'grid', gap: '12px', marginTop: '20px' } },
        btn('btn btn-gold shine', nextLabel, () => { m.close(); next(); }, { sound: 'pop' }),
        btn('btn btn-ghost', t({ en: 'Menu', es: 'Menú' }), () => { m.close(); P.daily ? resetTo('daily') : goBack(); }, { sound: 'whoosh' })),
    ], { dismiss: false, cls: 'win', onBack: () => { m.close(); P.daily ? resetTo('daily') : goBack(); } });
    m.box.style.overflow = 'visible'; m.box.style.marginTop = '60px';
    m.box.querySelector('.btn-ghost').style.cssText += ';color:var(--ink);box-shadow:inset 0 0 0 2px rgba(27,36,64,.2)';
    // estrellas una a una
    [...starRow.children].forEach((s, i) => { if (i < res.stars) later(() => { s.classList.add('on'); sfx.star(i); fx.haptic(20); const r = s.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 26, spread: 8 }); }, 450 + i * 380); });
    const t0 = 450 + res.stars * 380 + 200;
    later(() => { // contar monedas y XP (ya están guardadas: esto solo las enseña)
      const c0 = store.state.coins - res.coins;
      const N = 18; for (let k = 1; k <= N; k++) later(() => { coinN.textContent = Math.round(res.coins * k / N); xpN.textContent = Math.round(res.xp * k / N); updCoinsTo(c0 + Math.round(res.coins * k / N)); if (k % 3 === 0 && res.coins) sfx.coin(k / 3); }, k * 40);
      xpFill.style.width = (li1.lvl > li0.lvl ? 100 : li1.pct * 100) + '%';
    }, t0);
    let q = t0 + 1100;
    if (res.leveledUp) later(() => { sfx.levelup(); fx.confetti(80); toast(`⭐ ${t({ en: `Level up! You are now level ${li1.lvl}`, es: `¡Subes de nivel! Ahora eres nivel ${li1.lvl}` })}`); xpFill.style.transition = 'none'; xpFill.style.width = '0%'; requestAnimationFrame(() => { xpFill.style.transition = ''; xpFill.style.width = li1.pct * 100 + '%'; }); }, (q += 300));
    if (res.dailyDone) later(() => { sfx.chest(); toast(`🎁 ${t({ en: `Daily challenge complete! +${DAILY_ALL_BONUS} coins`, es: `¡Reto del día completado! +${DAILY_ALL_BONUS} monedas` })}`); }, (q += 1600));
    if (res.streakUp && store.streakAlive() > 1) later(() => toast(`🔥 ${t({ en: `${store.streakAlive()}-day streak!`, es: `¡Racha de ${store.streakAlive()} días!` })}`), (q += 1600));
    res.ach.map(achById).filter(Boolean).forEach((a) => later(() => { sfx.unlock(); toast(`${a.e} ${t({ en: 'Award: ', es: 'Logro: ' })}${a[store.state.lang || 'en'][0]}`); }, (q += 1700)));
  }

  let going = false;
  async function next() {
    if (P.daily) { resetTo('daily'); return; }
    if (going) return; going = true;
    try {
      const list = await collections(game, store.state.lang); if (!alive) return;
      const c = list.find(x => x.id === P.collId);
      if (!c || P.index + 1 >= c.count) { toast(t({ en: 'Collection complete! 🏆', es: '¡Colección completada! 🏆' })); goBack(); return; }
      const L = levelData(c, P.index + 1, P.diff, store.state.lang);
      go('play', { ...P, ...L, index: P.index + 1 }, { replace: true });
    } catch (err) {
      console.error(err); if (!alive) return; going = false;
      toast(t({ en: 'Could not open the next level. Try again.', es: 'No se pudo abrir el siguiente nivel. Inténtalo otra vez.' })); goBack();
    }
  }

  return { back: exit, destroy() { alive = false; document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', onHide); timers.forEach(clearTimeout); timers.clear(); clearInterval(timer); removeEventListener('keydown', onKey); inst?.destroy && inst.destroy(); } };
});
