// Pantallas: colecciones de un juego y mapa de niveles.
import { store } from '../core/store.js';
import { sfx } from '../core/audio.js';
import { fx } from '../core/fx.js';
import { icons } from '../core/icons.js';
import { h, btn, t, go, registerScreen, topbar, header, toast, starsHTML } from '../core/ui.js';
import { makeBg } from '../core/bg.js';
import { collections, unlockNeed, levelKey, levelData, WS_DIFF, CR_DIFF } from '../core/levels.js';
import { GAMES, owlImg, gameArt } from './main.js';

const DIFFS = { ws: WS_DIFF, cr: CR_DIFF };
// Aviso de carga y de error con botón de reintentar (los datos podrían no llegar si falla la conexión en la web)
function loading(box) { const d = h('div', { class: 'pad sub', role: 'status', style: { textAlign: 'center', padding: '30px 10px' } }, t({ en: 'Loading…', es: 'Cargando…' })); box.append(d); return d; }
function failed(box, retry) {
  box.append(h('div', { class: 'pad', role: 'alert', style: { textAlign: 'center', padding: '30px 10px' } },
    h('p', { class: 'sub' }, t({ en: 'The puzzles could not be loaded. Check your connection and try again.', es: 'No se pudieron cargar los pasatiempos. Revisa la conexión e inténtalo de nuevo.' })),
    btn('btn btn-gold', t({ en: 'Try again', es: 'Reintentar' }), retry)));
}

registerScreen('collections', (el, { game }) => {
  el.append(makeBg('fondo_inicio.webp', true));
  const lang = store.state.lang;
  const tb = topbar();
  const sc = h('div', { class: 'scroll' });
  el.append(tb, header(t(GAMES[game].name), t(GAMES[game].desc)), sc);
  const banner = h('div', { class: 'banner pop-in', style: { background: GAMES[game].bg } }, h('div', { class: 'banner-art', html: gameArt(game) }), h('div', { class: 'banner-txt' }, h('div', { class: 'h1' }, t(GAMES[game].name)), h('div', { class: 'banner-stats' })));
  sc.append(banner);
  const grid = h('div', { class: 'colls' }); sc.append(grid);
  const info = h('div', { class: 'diff-info' });
  if (DIFFS[game]) {
    const row = h('div', { class: 'diff' });
    Object.entries(DIFFS[game]).forEach(([k, d], i) => {
      const b = btn((store.state.diff[game] === k ? 'on' : '') + ' d' + i, [h('b', {}, t(d)), d.mult > 1 ? h('small', {}, `+${Math.round((d.mult - 1) * 100)}% 🪙`) : null], () => {
        if (store.state.diff[game] === k) return;
        store.state.diff[game] = k; store.save();
        row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fx.pulse(b); sfx.whoosh(); fx.haptic(12);
        render(true);
      }, { sound: 'select' });
      row.append(b);
    });
    el.insertBefore(row, sc); el.insertBefore(info, sc);
  }
  let list = null;
  function render(anim) {
    if (!list) return;
    const diff = store.state.diff[game], D = DIFFS[game]?.[diff];
    el.dataset.diff = diff;
    if (D) { info.innerHTML = `<span>${t(D.info)}</span>`; if (anim) { info.classList.remove('flash'); void info.offsetWidth; info.classList.add('flash'); } }
    const prefix = game === 'su' ? 'su-' : `${game}-${lang}`;
    const totalStars = store.starsByPrefix(prefix);
    const dp = (c) => game === 'su' ? c.id + ':' : `${c.id}:${diff}:`;
    const solved = list.reduce((a, c) => a + store.countByPrefix(dp(c)), 0), all = list.reduce((a, c) => a + c.count, 0);
    banner.querySelector('.banner-stats').innerHTML = `<span>★ ${totalStars}</span><span>✓ ${solved} / ${all}</span>${D ? `<span>${t(D)}</span>` : ''}`;
    grid.innerHTML = '';
    list.forEach((c, i) => {
      const need = unlockNeed(i), locked = totalStars < need;
      const done = store.countByPrefix(dp(c)), stars = store.starsByPrefix(dp(c));
      const card = btn('coll tappable pop-in' + (locked ? ' locked' : '') + (done === c.count ? ' complete' : ''), [
        h('div', { class: 'emo' }, h('span', {}, c.emoji)),
        h('div', { class: 'ct' }, c.title),
        h('div', { class: 'cs', html: `${done}/${c.count} · <span style="color:#ffe29a">★ ${stars}</span>` }),
        h('div', { class: 'bar' }, h('i', { style: { width: (done / c.count * 100) + '%' } })),
        done === c.count ? h('div', { class: 'crown' }, '👑') : null,
        locked ? h('div', { class: 'lock' }, h('div', { html: `${icons.lock.replace('<svg', '<svg width="26" height="26"')}<br>★ ${need}` })) : null,
      ], () => {
        if (locked) { sfx.wrong(); fx.shake(card); toast(t({ en: `Collect ${need - totalStars} more stars to unlock`, es: `Consigue ${need - totalStars} estrellas más para abrirla` })); return; }
        go('levels', { game, collId: c.id });
      }, { sound: locked ? null : 'pop', label: `${c.title}, ${done} ${t({ en: 'of', es: 'de' })} ${c.count}, ★ ${stars}` + (locked ? ', ' + t({ en: `locked: needs ${need} stars`, es: `bloqueada: necesita ${need} estrellas` }) : done === c.count ? ', ' + t({ en: 'completed', es: 'completada' }) : '') });
      card.style.background = `linear-gradient(150deg,${c.grad[0]},${c.grad[1]})`;
      card.style.animationDelay = Math.min(i, 8) * (anim ? 0.035 : 0.05) + 's';
      grid.append(card);
    });
  }
  let alive = true;
  const load = () => { grid.innerHTML = ''; const ld = loading(grid);
    collections(game, lang).then(l => { if (!alive) return; ld.remove(); list = l; render(false); })
      .catch(err => { console.error(err); if (!alive) return; ld.remove(); failed(grid, load); }); };
  load();
  return { destroy() { alive = false; tb._off && tb._off(); } };
});

// Paisajes del mapa de niveles: van en orden por colección (la 1ª el 1º, la 2ª el 2º...), desplazados por juego
// para que la primera colección de cada juego no tenga el mismo.
// Para añadir uno: imagen en app/arte/fondo_mapa_N.png -> python tools/prepare_art.py -> nombre aquí.
const MAP_BGS = ['fondo_mapa.webp', 'fondo_mapa_2.webp', 'fondo_mapa_3.webp', 'fondo_mapa_4.webp', 'fondo_mapa_5.webp', 'fondo_mapa_6.webp'];
const MAP_OFFSET = { ws: 0, cr: 2, su: 4 };
const mapBgFor = (game, idx) => MAP_BGS[((idx < 0 ? 0 : idx) + (MAP_OFFSET[game] || 0)) % MAP_BGS.length];

registerScreen('levels', (el, { game, collId }) => {
  let bg = makeBg(null); el.append(bg); // el paisaje se pone al saber qué colección es
  const lang = store.state.lang, tb = topbar();
  const sc = h('div', { class: 'scroll' });
  el.append(tb);
  let alive = true;
  const ld = loading(el);
  const build = (list) => {
    if (!alive) return; ld.remove();
    const c = list.find(x => x.id === collId); if (!c) { failed(el, () => goBackSafe()); return; }
    const nb = makeBg(mapBgFor(game, list.indexOf(c))); bg.replaceWith(nb); bg = nb;
    const diff = game === 'su' ? c.level : store.state.diff[game];
    const dp = game === 'su' ? c.id + ':' : `${c.id}:${diff}:`, D = DIFFS[game]?.[diff];
    el.dataset.diff = diff;
    el.insertBefore(header(c.title, `${D ? t(D) + ' · ' : ''}${store.countByPrefix(dp)}/${c.count} · ★ ${store.starsByPrefix(dp)}`), tb.nextSibling);
    el.append(sc);
    const W = Math.min(520, el.clientWidth || 390), STEP = 112, n = c.count;
    const pos = (i) => [W / 2 + Math.sin(i * 0.95) * W * 0.26, 150 + i * STEP];
    const map = h('div', { class: 'map', style: { height: (150 + n * STEP + 40) + 'px' } });
    let current = 0; for (let i = 0; i < n; i++) if (store.starsOf(levelKey(c, i, diff))) current = i + 1; current = Math.min(current, n - 1);
    // camino
    let d = '', dDone = '';
    for (let i = 0; i < n; i++) { const [x, y] = pos(i); if (i === 0) { d = `M${x},${y}`; dDone = d; continue; } const [px, py] = pos(i - 1); const seg = ` C${px},${py + STEP / 2} ${x},${y - STEP / 2} ${x},${y}`; d += seg; if (i <= current) dDone += seg; }
    map.append(h('div', { html: `<svg class="path" height="${150 + n * STEP}" viewBox="0 0 ${W} ${150 + n * STEP}"><path d="${d}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="20" stroke-linecap="round"/><path d="${d}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="14" stroke-linecap="round" stroke-dasharray="2 20"/><path d="${dDone}" fill="none" stroke="#F2B84B" stroke-width="10" stroke-linecap="round" style="filter:drop-shadow(0 0 8px rgba(242,184,75,.8))"/></svg>` }).firstChild);
    for (let i = 0; i < n; i++) {
      const [x, y] = pos(i), st = store.starsOf(levelKey(c, i, diff));
      const state = st ? 'done' : i <= current ? 'open' : 'locked';
      const node = btn('node ' + state, [h('span', {}, String(i + 1)), st ? h('div', { class: 'stars', html: starsHTML(st) }) : null], (e) => {
        if (state === 'locked') { sfx.wrong(); fx.shake(node); toast(t({ en: 'Finish the previous level first', es: 'Termina antes el nivel anterior' })); return; }
        const L = levelData(c, i, diff, lang);
        go('play', { game, ...L, coll: { id: c.id, game, title: c.title, count: c.count }, collId: c.id, index: i, diff });
      }, { sound: state === 'locked' ? null : 'pop', label: t({ en: `Level ${i + 1}`, es: `Nivel ${i + 1}` }) + (c.items && c.items[i] && game === 'ws' ? ', ' + c.items[i].theme : '') + ', ' + (state === 'locked' ? t({ en: 'locked', es: 'bloqueado' }) : st ? t({ en: `${st} of 3 stars`, es: `${st} de 3 estrellas` }) : t({ en: 'not played yet', es: 'sin jugar' })) });
      if (i === current) node.setAttribute('aria-current', 'step');
      node.style.left = x + 'px'; node.style.top = y + 'px';
      if (game === 'ws' && c.items[i]) { node.title = c.items[i].theme; node.append(h('div', { class: 'lbl ' + (x < W / 2 ? 'r' : 'l') + (state === 'locked' ? ' dim' : '') }, c.items[i].theme)); }
      if (game === 'cr' && c.items[i] && st) node.append(h('div', { class: 'lbl ' + (x < W / 2 ? 'r' : 'l') }, c.items[i].author || (lang === 'es' ? 'Refrán' : 'Proverb')));
      if (i === current) node.append(h('div', { class: 'owl-on', html: owlImg('happy', 70) }));
      map.append(node);
    }
    sc.append(map);
    requestAnimationFrame(() => { sc.scrollTop = Math.max(0, pos(current)[1] - sc.clientHeight / 2); });
  };
  const goBackSafe = () => go('collections', { game }, { replace: true });
  const load = () => collections(game, lang).then(build).catch(err => { console.error(err); if (!alive) return; ld.remove(); el.querySelectorAll('[role=alert]').forEach(x => x.remove()); failed(el, () => { el.querySelectorAll('[role=alert]').forEach(x => x.remove()); el.append(ld); load(); }); });
  load();
  return { destroy() { alive = false; tb._off && tb._off(); } };
});
