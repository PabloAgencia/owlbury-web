// Pantallas: bienvenida, inicio, reto diario, logros y ajustes.
import { store } from '../core/store.js';
import { sfx, unlockAudio, applySettings } from '../core/audio.js';
import { fx, syncMotion } from '../core/fx.js';
import { icons, owl } from '../core/icons.js';
import { h, btn, t, go, resetTo, registerScreen, topbar, tabbar, modal, toast, animateCoins, APP_NAME, header } from '../core/ui.js';
import { makeBg, hasArt } from '../core/bg.js';
import { ACH, DAILY_GAME_BONUS, DAILY_ALL_BONUS } from '../core/progress.js';
import { dailyLevels, collections, resolveRoute, SU_DIFF, ADULT_RELEASE } from '../core/levels.js';

export const GAMES = {
  ws: { name: { en: 'Word Search', es: 'Sopa de letras' }, desc: { en: 'Find the hidden words', es: 'Encuentra las palabras escondidas' }, art: 'tarjeta_sopa.webp', bg: 'linear-gradient(135deg,#ffd58a,#f29b4b)' },
  su: { name: { en: 'Sudoku', es: 'Sudoku' }, desc: { en: 'Numbers 1 to 9, no repeats', es: 'Del 1 al 9 sin repetir' }, art: 'tarjeta_sudoku.webp', bg: 'linear-gradient(135deg,#b7adff,#6b5cf0)' },
  cr: { name: { en: 'Cryptogram', es: 'Criptograma' }, desc: { en: 'Crack the secret quote', es: 'Descifra la frase secreta' }, art: 'tarjeta_cripto.webp', bg: 'linear-gradient(135deg,#8fe0d8,#2b8f9a)' },
};
// Ilustraciones vectoriales provisionales de cada juego (se cambian por el arte de ChatGPT al llegar)
export const GAME_SVG = {
  ws: `<svg viewBox="0 0 96 96"><rect width="96" height="96" fill="#ffe0a3"/><g font-family="Fredoka" font-weight="600" font-size="15" fill="#6b4a1e" text-anchor="middle">${'OWLSTARBOOKLAMP'.split('').map((c, i) => `<text x="${16 + (i % 4) * 21}" y="${22 + Math.floor(i / 4) * 21}">${c}</text>`).join('')}</g><rect x="6" y="9" width="84" height="18" rx="9" fill="#EF6F5E" opacity=".35"/><rect x="27" y="30" width="18" height="60" rx="9" fill="#7B6CF6" opacity=".3"/><circle cx="66" cy="62" r="16" fill="none" stroke="#c98112" stroke-width="5"/><path d="M78 74l10 10" stroke="#7a3a12" stroke-width="7" stroke-linecap="round"/></svg>`,
  su: `<svg viewBox="0 0 96 96"><rect width="96" height="96" fill="#d9d3ff"/><rect x="12" y="12" width="72" height="72" rx="8" fill="#fffbf0"/><g stroke="#b9b1ee" stroke-width="1.5"><path d="M36 12v72M60 12v72M12 36h72M12 60h72"/></g><g font-family="Fredoka" font-weight="600" font-size="20" text-anchor="middle"><text x="24" y="31" fill="#1B2440">5</text><text x="72" y="31" fill="#1B2440">3</text><text x="48" y="55" fill="#7B6CF6">9</text><text x="24" y="79" fill="#1B2440">7</text><text x="72" y="79" fill="#7B6CF6">1</text></g><rect x="36" y="36" width="24" height="24" fill="#F2B84B" opacity=".35"/></svg>`,
  cr: `<svg viewBox="0 0 96 96"><rect width="96" height="96" fill="#bfeee8"/><g font-family="Fredoka" font-weight="600" text-anchor="middle"><g font-size="20" fill="#1B2440"><text x="20" y="44">O</text><text x="40" y="44">W</text><text x="60" y="44" fill="#2FA4A9">?</text><text x="80" y="44">Y</text></g><g font-size="12" fill="#5a6178"><text x="20" y="64">K</text><text x="40" y="64">D</text><text x="60" y="64">Q</text><text x="80" y="64">B</text></g></g><path d="M12 52h16M32 52h16M52 52h16M72 52h16" stroke="#1B2440" stroke-width="2.5"/><circle cx="74" cy="80" r="7" fill="none" stroke="#c98112" stroke-width="3.5"/><path d="M67 80H50M56 80v5M61 80v4" stroke="#c98112" stroke-width="3.5"/></svg>`,
};
export const gameArt = (g) => hasArt(GAMES[g].art) ? `<img src="assets/${GAMES[g].art}" alt="">` : GAME_SVG[g];
const owlImg = (mood, size, cls) => hasArt(`owlby_${mood}.webp`) ? `<img class="owl ${cls || 'idle'}" src="assets/owlby_${mood}.webp" style="width:${size}px" alt="">` : owl(mood, size, cls);
export { owlImg };

function greeting() {
  const hr = new Date().getHours(), st = store.streakAlive();
  const part = hr < 13 ? { en: 'Good morning!', es: '¡Buenos días!' } : hr < 20 ? { en: 'Good afternoon!', es: '¡Buenas tardes!' } : { en: 'Good evening!', es: '¡Buenas noches!' };
  const tips = [
    { en: 'Ready for a little brain workout?', es: '¿Te apetece un ratito de pasatiempos?' },
    { en: "Today's challenge is waiting for you.", es: 'El reto de hoy te está esperando.' },
    { en: 'Grab a cup of tea and let’s play!', es: '¡Prepárate un café y a jugar!' },
  ];
  const extra = st > 1 ? { en: `${st} days in a row. Keep it going!`, es: `¡${st} días seguidos! No lo dejes ahora.` } : tips[new Date().getDate() % tips.length];
  return `<b>${t(part)}</b><br>${t(extra)}`;
}

// ---------- BIENVENIDA ----------
registerScreen('splash', (el) => {
  el.classList.add('splash'); el.append(makeBg('fondo_inicio.webp'));
  const o = h('div', { html: owlImg('happy', 150, 'hop') });
  const title = h('div', { class: 'logo-title pop-in', style: { animationDelay: '.15s' } }, h('span', { class: 'gold-text' }, 'Owlbury'), h('small', {}, 'PUZZLES'));
  el.append(o, title);
  const startBtn = (lang) => () => {
    unlockAudio(); store.state.lang = lang; document.documentElement.lang = lang; store.save(); sfx.found(); fx.burst(innerWidth / 2, innerHeight * 0.6, { count: 40 });
    setTimeout(() => resetTo('home'), 350);
  };
  if (!store.state.lang) {
    el.append(h('div', { class: 'sub pop-in', style: { animationDelay: '.35s' } }, 'Choose your language · Elige tu idioma'),
      h('div', { class: 'lang-pick pop-in', style: { animationDelay: '.5s' } },
        btn('', [h('span', { html: icons.flagEN }), 'English'], startBtn('en'), { sound: 'pop' }),
        btn('', [h('span', { html: icons.flagES }), 'Español'], startBtn('es'), { sound: 'pop' })));
  } else {
    const b = btn('btn btn-gold shine pop-in', t({ en: 'Play', es: 'Jugar' }), () => { unlockAudio(); sfx.whoosh(); resetTo('home'); }, { sound: 'pop' });
    b.style.animationDelay = '.4s'; b.style.minWidth = '220px';
    el.append(b);
  }
});

// ---------- INICIO ----------
registerScreen('home', (el) => {
  el.append(makeBg('fondo_inicio.webp'));
  const tb = topbar();
  const sc = h('div', { class: 'scroll' });
  const hero = h('div', { class: 'home-hero' }, h('div', { html: owlImg(store.giftReady() ? 'wow' : 'happy', 104) }), h('div', { class: 'bubble', style: { marginBottom: '26px' }, html: greeting() }));
  hero.style.position = 'relative';
  if (store.giftReady()) {
    const g = btn('gift', icons.chest, (e) => openGift(e, g), { sound: 'pop', label: { en: 'Open your daily gift', es: 'Abre tu regalo diario' } });
    hero.append(g);
  }
  // Reto del día
  const d = store.dailyOf(), done = ['ws', 'su', 'cr'].filter(k => d[k]).length;
  const now = new Date();
  const daily = btn('daily tappable pop-in', [
    h('div', { class: 'row' },
      h('div', { class: 'cal' }, h('i', {}, now.toLocaleDateString(store.state.lang === 'es' ? 'es-ES' : 'en-US', { month: 'short' }).toUpperCase().replace('.', '')), h('b', {}, String(now.getDate()))),
      h('div', { style: { flex: 1 } }, h('div', { class: 'h2', style: { color: '#fff' } }, t({ en: 'Daily Challenge', es: 'Reto del día' })),
        h('div', { style: { opacity: .9, fontWeight: 700, marginTop: '4px' } }, d.all ? t({ en: `Completed! Next one in ${untilTomorrow()} 🌙`, es: `¡Completado! El próximo en ${untilTomorrow()} 🌙` }) : t({ en: `${done}/3 puzzles · Bonus chest`, es: `${done}/3 pasatiempos · Cofre de premio` }))),
      h('span', { class: 'go', style: { width: '44px', height: '44px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.22)' }, html: icons.chevron })),
    h('div', { class: 'daily-dots' }, ['ws', 'su', 'cr'].map(k => h('span', { class: d[k] ? 'done' : '' })))
  ], () => go('daily'));
  daily.style.animationDelay = '.05s'; daily.style.display = 'block'; daily.style.textAlign = 'left'; daily.style.width = 'calc(100% - 36px)';
  const games = h('div', { class: 'games' }, ['ws', 'su', 'cr'].map((g, i) => {
    const pref = g === 'ws' ? `ws-${store.state.lang}` : g === 'cr' ? `cr-${store.state.lang}` : 'su-';
    const lv = store.countByPrefix(pref), n = lv;
    const card = btn('game-card tappable pop-in', [
      h('div', { class: 'art', style: { background: GAMES[g].bg }, html: gameArt(g) }),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 't' }, t(GAMES[g].name)), h('div', { class: 'd' }, t(GAMES[g].desc)),
        h('div', { class: 'd', style: { color: '#b07a1a' } }, n ? t({ en: `${n} solved`, es: n === 1 ? "1 resuelto" : `${n} resueltos` }) : t({ en: 'New!', es: '¡Nuevo!' })),
        h('div', { class: 'prog' }, h('i', { style: { width: Math.min(100, 4 + lv * 3) + '%' } }))),
      h('span', { class: 'go', html: icons.play })
    ], () => go('collections', { game: g }), { sound: 'pop' });
    card.style.animationDelay = (0.12 + i * 0.08) + 's';
    return card;
  }));
  const cont = continueCard();
  sc.append(hero, daily, cont || '', h('div', { class: 'pad', style: { marginTop: '18px' } }, h('div', { class: 'h2' }, t({ en: 'Games', es: 'Juegos' }))), games);
  el.append(tb, sc, tabbar('home'));
  return { destroy() { tb._off && tb._off(); } };
});

function untilTomorrow() { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const mins = Math.round((m - n) / 60000); return `${Math.floor(mins / 60)}h ${mins % 60}m`; }
function continueCard() {
  const saves = Object.values(store.state.saves).filter(s => s._route && s._route.game && !(ADULT_RELEASE && /^ws-(en|es)-(013|012)$/.test(s._route.collId || '')) && (!s._route.daily || s._route.daily === store.today()) && (s._route.game === 'su' || (s._route.key || '').includes(store.state.lang) || s._route.daily));
  if (!saves.length) return null;
  const s = saves.sort((a, b) => (b._at || 0) - (a._at || 0))[0], R = s._route;
  const name = R.daily ? t({ en: 'Daily Challenge', es: 'Reto del día' }) : R.game === 'su' && SU_DIFF[R.diff] ? t(SU_DIFF[R.diff]) : (R.title || R.data?.title || R.coll?.title || '');
  const c = btn('continue tappable pop-in', [h('div', { class: 'art', style: { background: GAMES[R.game].bg }, html: gameArt(R.game) }),
    h('div', { style: { flex: 1, minWidth: 0, textAlign: 'left' } }, h('small', {}, t({ en: 'Continue where you left off', es: 'Continúa donde lo dejaste' })), h('b', {}, `${t(GAMES[R.game].name)} · ${name}`)),
    h('span', { class: 'go', html: icons.play })], async () => {
      let full = null; try { full = await resolveRoute(R); } catch (err) { console.error(err); }
      if (full) { go('play', full); return; }
      // ya no existe (p. ej. colección retirada de la versión pública): se aparta para que la tarjeta no se quede rota
      toast(t({ en: 'That saved game is no longer available.', es: 'Esa partida ya no está disponible.' }));
      delete store.state.saves[R.key]; store.save(); c.remove();
    }, { sound: 'pop' });
  return c;
}
function openGift(e, giftEl) {
  const r = giftEl.getBoundingClientRect();
  sfx.chest(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 50, spread: 9 });
  const coins = store.openGift();
  if (!coins) { giftEl.remove(); return; } // ya abierto hoy (doble toque): no paga dos veces
  store.state.coins -= coins; // las suma animateCoins (solo en pantalla: lo guardado ya las incluye)
  giftEl.style.transition = 'transform .5s, opacity .5s'; giftEl.style.transform = 'scale(1.6) rotate(10deg)'; giftEl.style.opacity = '0';
  setTimeout(() => giftEl.remove(), 500);
  fx.floatText(r.left + r.width / 2, r.top, `+${coins}`, 'big');
  animateCoins(r.left + r.width / 2, r.top + r.height / 2, coins);
  toast(`${icons.coin.replace('<svg', '<svg width="24" height="24"')} ${t({ en: `Daily gift: ${coins} coins!`, es: `Regalo diario: ¡${coins} monedas!` })}`);
}

// ---------- RETO DIARIO ----------
registerScreen('daily', (el) => {
  el.append(makeBg('fondo_inicio.webp', true));
  const tb = topbar(); const sc = h('div', { class: 'scroll' });
  const d = store.dailyOf();
  sc.append(h('div', { class: 'pad', style: { textAlign: 'center', paddingTop: '6px' } },
    h('div', { style: { display: 'flex', justifyContent: 'center' }, html: owlImg(d.all ? 'cheer' : 'think', 96) }), h('div', { class: 'h1 gold-text' }, t({ en: 'Daily Challenge', es: 'Reto del día' })),
    h('div', { class: 'sub', style: { marginTop: '6px' } }, t({ en: 'One puzzle of each game, new every day at midnight. Finish all three for a bonus!', es: 'Un pasatiempo de cada juego, nuevo cada día. ¡Completa los tres y llévate un premio!' }))));
  const list = h('div', { class: 'list' }); sc.append(list);
  dailyLevels(store.state.lang).then(L => {
    ['ws', 'su', 'cr'].forEach((g, i) => {
      const ok = d[g];
      const it = btn('row-item tappable pop-in', [h('div', { class: 'art', style: { width: '64px', height: '64px', borderRadius: '16px', overflow: 'hidden', background: GAMES[g].bg, flex: 'none' }, html: gameArt(g) }),
        h('div', { class: 'grow' }, h('b', {}, t(GAMES[g].name)), h('small', {}, ok ? t({ en: 'Done ✓', es: 'Hecho ✓' }) : t({ en: `+${DAILY_GAME_BONUS.c} bonus coins`, es: `+${DAILY_GAME_BONUS.c} monedas extra` }))),
        h('span', { class: 'medal' + (ok ? '' : ' off'), style: { width: '46px', height: '46px', fontSize: '22px' }, html: ok ? icons.check : icons.play })], () => { if (!ok) go('play', { game: g, ...L[g], daily: store.today() }); else toast(t({ en: 'Already solved today!', es: '¡Ya lo resolviste hoy!' })); });
      it.style.animationDelay = i * 0.08 + 's'; it.style.textAlign = 'left'; it.style.color = '#fff';
      list.append(it);
    });
  });
  // calendario de la racha
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const cal = h('div', { class: 'calendar' });
  (store.state.lang === 'es' ? ['L', 'M', 'X', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']).forEach(x => cal.append(h('span', { class: 'h' }, x)));
  for (let i = 0; i < first; i++) cal.append(h('span'));
  for (let dd = 1; dd <= days; dd++) { const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; cal.append(h('span', { class: (store.state.streak.days.includes(k) ? 'on ' : '') + (dd === now.getDate() ? 'today' : '') }, String(dd))); }
  sc.append(h('div', { class: 'pad' }, h('div', { class: 'h2', style: { margin: '6px 0 10px' } }, t({ en: 'Your streak', es: 'Tu racha' }) + ` · 🔥 ${store.streakAlive()}  ·  ` + t({ en: 'Best', es: 'Mejor' }) + ` ${store.state.streak.best}`), cal, h('div', { style: { height: '24px' } })));
  el.append(tb, sc, tabbar('daily'));
  return { destroy() { tb._off && tb._off(); } };
});

// ---------- LOGROS Y ESTADÍSTICAS ----------
registerScreen('trophies', (el) => {
  el.append(makeBg('fondo_inicio.webp', true));
  const tb = topbar(); const sc = h('div', { class: 'scroll' }); const s = store.state;
  const got = ACH.filter(a => s.ach[a.id]).length;
  const mins = Math.round(s.stats.timeMs / 60000);
  sc.append(h('div', { class: 'pad' }, h('div', { class: 'h1 gold-text', style: { marginTop: '4px' } }, t({ en: 'Awards', es: 'Logros' })), h('div', { class: 'sub' }, `${got} / ${ACH.length}`)),
    h('div', { class: 'bigstats' },
      h('div', { class: 'bigstat' }, h('b', {}, String(s.stats.played.ws + s.stats.played.su + s.stats.played.cr)), h('small', {}, t({ en: 'Puzzles solved', es: 'Pasatiempos resueltos' }))),
      h('div', { class: 'bigstat' }, h('b', {}, String(Object.values(s.stars).reduce((a, b) => a + b, 0))), h('small', {}, t({ en: 'Stars', es: 'Estrellas' }))),
      h('div', { class: 'bigstat' }, h('b', {}, String(s.stats.words)), h('small', {}, t({ en: 'Words found', es: 'Palabras encontradas' }))),
      h('div', { class: 'bigstat' }, h('b', {}, mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`), h('small', {}, t({ en: 'Time playing', es: 'Tiempo jugando' })))),
    h('div', { class: 'list' }, ACH.map((a, i) => { const ok = s.ach[a.id]; const [n, d] = a[store.state.lang || 'en'];
      const r = h('div', { class: 'row-item pop-in', style: { animationDelay: Math.min(i, 10) * 0.04 + 's' } }, h('div', { class: 'medal' + (ok ? '' : ' off') }, a.e), h('div', { class: 'grow' }, h('b', {}, n), h('small', {}, d)), ok ? h('span', { style: { color: 'var(--sage)', width: '28px' }, html: icons.check }) : null);
      return r; })));
  el.append(tb, sc, tabbar('trophies'));
  return { destroy() { tb._off && tb._off(); } };
});

// ---------- COPIA DE SEGURIDAD (archivo local; nada se envía a ningún sitio) ----------
async function exportProgress() {
  const name = `owlbury-backup-${store.today()}.json`;
  // En la app de Android no hay "descargas": se guarda un archivo temporal y se abre el menú de compartir
  // (Drive, Archivos, WhatsApp, correo...) para que el jugador lo guarde donde quiera.
  const P = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins;
  if (P && P.Filesystem && P.Share) {
    try {
      const { uri } = await P.Filesystem.writeFile({ path: name, data: store.exportData(), directory: 'CACHE', encoding: 'utf8' });
      await P.Share.share({ title: t({ en: 'Owlbury Puzzles backup', es: 'Copia de Owlbury Puzzles' }), files: [uri], dialogTitle: t({ en: 'Save your backup', es: 'Guarda tu copia' }) });
    } catch (e) { if (!/cancel/i.test(String(e && (e.message || e)))) toast(t({ en: 'The backup could not be saved.', es: 'No se pudo guardar la copia.' })); }
    return;
  }
  const blob = new Blob([store.exportData()], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(t({ en: 'Backup saved to your downloads', es: 'Copia guardada en tus descargas' }));
}
function importProgress() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast(t({ en: 'That file is too big to be a backup.', es: 'Ese archivo es demasiado grande para ser una copia.' })); return; }
    f.text().then(txt => {
      const m = modal([h('div', { html: owlImg('think', 90) }), h('div', { class: 'h2' }, t({ en: 'Replace your progress?', es: '¿Sustituir tu progreso?' })),
        h('p', {}, t({ en: 'Your current stars, coins and streak will be replaced by the ones in the backup.', es: 'Tus estrellas, monedas y racha actuales se cambiarán por las de la copia.' })),
        h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center' } }, btn('btn btn-ghost', t({ en: 'Cancel', es: 'Cancelar' }), () => m.close()),
          btn('btn btn-gold', t({ en: 'Restore', es: 'Recuperar' }), () => {
            m.close();
            try { const r = store.importData(txt); document.documentElement.lang = store.state.lang || 'en'; toast(t({ en: `Backup restored: ${r.stars} levels`, es: `Copia recuperada: ${r.stars} niveles` })); resetTo('home'); }
            catch (e) { toast(t({ en: 'This file is not a valid Owlbury backup. Nothing was changed.', es: 'Este archivo no es una copia válida. No se ha cambiado nada.' })); }
          }))]);
      m.box.querySelectorAll('.btn-ghost').forEach(b => { b.style.color = 'var(--ink)'; b.style.boxShadow = 'inset 0 0 0 2px rgba(27,36,64,.25)'; });
    }).catch(() => toast(t({ en: 'Could not read that file.', es: 'No se pudo leer ese archivo.' })));
  };
  inp.click();
}

// ---------- AJUSTES ----------
registerScreen('settings', (el) => {
  el.append(makeBg('fondo_inicio.webp', true));
  const tb = topbar(); const sc = h('div', { class: 'scroll' }); const st = store.state.settings;
  // interruptores con estado para lectores de pantalla (role=switch + aria-checked) y texto "Sí/No" visible
  const sw = (key, icon, label) => { const s = h('div', { class: 'switch' + (st[key] !== false ? ' on' : ''), 'aria-hidden': 'true' });
    const b = btn('row-item', [h('span', { html: icon, style: { width: '30px', color: 'var(--gold)' } }), h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, t(label))), s], () => { st[key] = st[key] === false; s.classList.toggle('on', st[key]); b.setAttribute('aria-checked', String(st[key])); store.save(); applySettings(); syncMotion(); if (key === 'haptics' && st.haptics) fx.haptic(30); });
    b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(st[key] !== false)); return b; };
  // tamaño de letra hasta el doble; cada botón enseña su tamaño real
  const SCALES = [1, 1.15, 1.3, 1.5, 1.75, 2];
  const curScale = SCALES.reduce((a, v) => Math.abs(v - st.textScale) < Math.abs(a - st.textScale) ? v : a, SCALES[0]);
  const scale = h('div', { class: 'seg seg-scale', role: 'group', 'aria-label': t({ en: 'Text size', es: 'Tamaño de letra' }) }, SCALES.map((v) => { const b = btn(curScale === v ? 'on' : '', `<span style="font-size:${Math.round(14 * v)}px;line-height:1">A</span>`, () => { st.textScale = v; store.save(); document.documentElement.style.setProperty('--ts', v); scale.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); }, { label: `${Math.round(v * 100)}%`, pressed: curScale === v }); return b; }));
  const langSeg = h('div', { class: 'seg', role: 'group', 'aria-label': t({ en: 'Language', es: 'Idioma' }) }, [['en', 'EN', 'English'], ['es', 'ES', 'Español']].map(([v, l, full]) => btn(store.state.lang === v ? 'on' : '', l, () => { store.state.lang = v; document.documentElement.lang = v; store.save(); resetTo('settings'); }, { label: full, pressed: store.state.lang === v })));
  sc.append(h('div', { class: 'pad' }, h('div', { class: 'h1 gold-text', style: { marginTop: '4px' } }, t({ en: 'Settings', es: 'Ajustes' }))),
    h('div', { class: 'list' },
      sw('sound', icons.sound, { en: 'Sound effects', es: 'Efectos de sonido' }),
      sw('music', icons.music, { en: 'Relaxing music', es: 'Música relajante' }),
      sw('haptics', icons.vibrate, { en: 'Vibration', es: 'Vibración' }),
      sw('motion', icons.sparkle || icons.star, { en: 'Animations and particles', es: 'Animaciones y partículas' }),
      h('div', { class: 'row-item' }, h('span', { html: icons.text, style: { width: '30px', color: 'var(--gold)' } }), h('div', { class: 'grow' }, h('b', {}, t({ en: 'Text size', es: 'Tamaño de letra' }))), scale),
      h('div', { class: 'row-item' }, h('span', { html: icons.globe, style: { width: '30px', color: 'var(--gold)' } }), h('div', { class: 'grow' }, h('b', {}, t({ en: 'Language & puzzles', es: 'Idioma y pasatiempos' })), h('small', {}, t({ en: 'Changes the app and the puzzle content', es: 'Cambia la app y el contenido de los pasatiempos' }))), langSeg),
      h('div', { class: 'sub', style: { textAlign: 'center', marginTop: '18px' } }, `${APP_NAME} · v0.2`),
      h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '12px' } },
        btn('btn btn-ghost', t({ en: 'Save a backup', es: 'Guardar copia' }), exportProgress),
        btn('btn btn-ghost', t({ en: 'Restore a backup', es: 'Recuperar copia' }), importProgress)),
      h('small', { class: 'sub', style: { display: 'block', textAlign: 'center', margin: '6px 16px 0' } }, t({ en: 'Your progress is saved only on this device. The backup is a file you keep.', es: 'Tu progreso se guarda solo en este dispositivo. La copia es un archivo que guardas tú.' })),
      btn('btn btn-ghost', t({ en: 'Reset progress', es: 'Borrar progreso' }), () => {
        const m = modal([h('div', { html: owlImg('wow', 90) }), h('div', { class: 'h2' }, t({ en: 'Erase everything?', es: '¿Borrar todo?' })), h('p', {}, t({ en: 'Stars, coins and streak will be lost.', es: 'Se perderán estrellas, monedas y racha.' })),
          h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center' } }, btn('btn btn-ghost', t({ en: 'Cancel', es: 'Cancelar' }), () => m.close()), btn('btn btn-gold', t({ en: 'Erase', es: 'Borrar' }), () => { const l = store.state.lang; store.reset(); store.state.lang = l; store.save(); m.close(); resetTo('home'); }))]);
        m.box.querySelectorAll('.btn-ghost').forEach(b => { b.style.color = 'var(--ink)'; b.style.boxShadow = 'inset 0 0 0 2px rgba(27,36,64,.25)'; });
      })));
  el.append(tb, sc, tabbar('settings'));
  return { destroy() { tb._off && tb._off(); } };
});
