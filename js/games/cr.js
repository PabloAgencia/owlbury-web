// Criptograma (Owlbury Puzzles). Contrato en app/GAME-API.md.
//
// Reglas de juego:
// - Comprobación al momento: al elegir una letra para un símbolo se comprueba en el acto.
//   Si acierta, se coloca en TODAS sus apariciones; si falla, parpadea en coral y cuenta como error.
//   Así nunca hay dos símbolos con la misma letra puesta (no hay estados imposibles que corregir).
// - Si se elige una letra que YA está colocada en otro símbolo, se marca claramente
//   (parpadean las casillas donde está) y NO cuenta como error: es un despiste, no un fallo.
// - Las tildes se tratan como su letra base para el cifrado (Á = A), pero en la frase se ven con tilde.
//   La Ñ es una letra propia (solo en español).
// - Dificultad: data.reveal = letras de regalo al empezar (easy 4, medium 2, hard 0).
//   Fácil y media se escalan con lo variada que sea la frase (fácil ~30 % de las letras distintas,
//   media ~15 %, nunca menos que reveal). Difícil se queda en 0: con la comprobación al momento
//   siempre se puede avanzar, incluso en frases cortas.
//   Las letras regaladas se ven en verde azulado (pista inicial) y las de pista pagada en violeta.
import { generateCryptogram } from '../engines/cryptogram.js';

const AL_ES = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const AL_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ROWS = {
  en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  es: ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'],
};
// Igual que el motor: mayúsculas, sin tildes, conservando la Ñ.
const strip = s => s.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// ¿El jugador pidió menos movimiento? (sistema o ajuste de la app)
function reducedMotion() {
  try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (_) {}
  return document.documentElement.dataset.motion === 'off';
}
let uidN = 0; // para ids únicos (aria-describedby)

export default {
  id: 'cr',
  create(root, ctx) {
    const t = ctx.t || (d => d.en);
    const sfx = ctx.sfx || {};
    const fx = ctx.fx || {};
    const hud = ctx.hud || {};
    const play = (name, ...a) => { try { sfx[name] && sfx[name](...a); } catch (_) {} };
    const vfx = (name, ...a) => { try { fx[name] && fx[name](...a); } catch (_) {} };
    const lang = ctx.lang === 'es' ? 'es' : 'en';
    const alpha = lang === 'es' ? AL_ES : AL_EN;
    const data = (ctx.level && ctx.level.data) || {};
    const quote = data.quote || { id: 'x', text: 'Hello world', author: '' };
    const seed = (ctx.level && Number.isFinite(+ctx.level.seed)) ? +ctx.level.seed : 1;
    const g = generateCryptogram(quote, seed, lang);

    // ---------- modelo ----------
    // Se recorre el texto ORIGINAL para poder enseñar las tildes; la letra "real" es la base sin tilde.
    const tiles = [];   // {i, real, show, ciph, word, el, g}
    const words = [];   // {tiles:[], parts:[], el}
    {
      let cur = null;
      for (const ch of String(quote.text)) {
        if (/\s/.test(ch)) { cur = null; continue; }
        if (!cur) { cur = { tiles: [], parts: [] }; words.push(cur); }
        const up = ch.toUpperCase();
        const base = up.length === 1 ? strip(up) : '';
        if (base.length === 1 && alpha.includes(base)) {
          const tile = { i: tiles.length, real: base, show: up, ciph: g.map[base], word: words.length - 1 };
          tiles.push(tile); cur.tiles.push(tile); cur.parts.push(tile);
        } else cur.parts.push(ch);
      }
    }
    const freq = {};
    tiles.forEach(x => { freq[x.real] = (freq[x.real] || 0) + 1; });
    const firstPos = {};
    tiles.forEach(x => { if (!(x.real in firstPos)) firstPos[x.real] = x.i; });
    const used = [...new Set(tiles.map(x => x.real))];
    const byFreq = used.slice().sort((a, b) => (freq[b] - freq[a]) || (firstPos[a] - firstPos[b]));
    const ciphCount = {};
    tiles.forEach(x => { ciphCount[x.ciph] = (ciphCount[x.ciph] || 0) + 1; });

    // letras de regalo según dificultad
    const baseReveal = Math.max(0, data.reveal | 0);
    const giftN = baseReveal <= 0 ? 0
      : Math.max(0, Math.min(used.length - 2, Math.max(baseReveal, Math.round(used.length * baseReveal * 0.075))));

    const sv = ctx.saved;
    const saved = sv && sv.qid === quote.id && Array.isArray(sv.solved) && (sv.seed == null || sv.seed === seed) ? sv : null;
    const solved = new Set();
    const hinted = new Set();
    const given = new Set();
    let mistakes = 0, hints = 0, sel = -1, done = false, streak = 0, bestStreak = 0;
    let gifts = [];
    if (saved) {
      saved.solved.forEach(l => used.includes(l) && solved.add(l));
      (saved.hinted || []).forEach(l => solved.has(l) && hinted.add(l));
      (saved.given || []).forEach(l => solved.has(l) && given.add(l));
      mistakes = saved.mistakes | 0; hints = saved.hints | 0;
      streak = saved.streak | 0; bestStreak = saved.best | 0;
      sel = Number.isInteger(saved.sel) ? saved.sel : -1;
    } else {
      gifts = byFreq.slice(0, giftN);
      gifts.forEach(l => { solved.add(l); given.add(l); });
    }

    // ---------- DOM ----------
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

    root.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'cr-root';
    const authorTxt = g.author || t({ en: 'Proverb', es: 'Refrán popular' });
    const usedId = 'cr-used-' + (++uidN);
    // La línea de estado ya no es "live": cambia en cada selección y sería muy pesada de oír.
    // Lo importante se anuncia en .cr-sr (oculta a la vista).
    el.innerHTML = `
      <div class="cr-status"></div>
      <div class="cr-sr" aria-live="polite" aria-atomic="true"></div>
      <span class="cr-sr" id="${usedId}">${esc(t({ en: 'already placed', es: 'ya colocada' }))}</span>
      <div class="cr-board"><div class="cr-phrase" role="group" aria-label="${esc(t({ en: 'Coded phrase', es: 'Frase cifrada' }))}"></div></div>
      <div class="cr-kb" role="group" aria-label="${esc(t({ en: 'Letters', es: 'Letras' }))}"></div>
      <div class="cr-win" hidden>
        <div class="cr-scroll">
          <div class="cr-rod"></div>
          <div class="cr-paper"><div class="cr-paper-in">
            <div class="cr-paper-title">${esc(t({ en: 'The secret message', es: 'El mensaje secreto' }))}</div>
            <div class="cr-quote">“${esc(g.display)}”</div>
            <div class="cr-author">— ${esc(authorTxt)}</div>
          </div></div>
          <div class="cr-rod cr-rod-b"></div>
        </div>
      </div>`;
    root.appendChild(el);
    const statusEl = el.querySelector('.cr-status');
    const liveEl = el.querySelector('.cr-sr[aria-live]');
    const board = el.querySelector('.cr-board');
    const phrase = el.querySelector('.cr-phrase');
    const kb = el.querySelector('.cr-kb');
    const winEl = el.querySelector('.cr-win');

    // frase
    words.forEach(w => {
      const we = document.createElement('div');
      we.className = 'cr-word';
      w.parts.forEach(p => {
        if (typeof p === 'string') {
          const pe = document.createElement('span');
          pe.className = 'cr-p';
          pe.setAttribute('aria-hidden', 'true');
          pe.textContent = p;
          we.appendChild(pe);
        } else {
          const te = document.createElement('div');
          te.className = 'cr-tile';
          te.dataset.i = p.i;
          te.dataset.c = p.ciph;
          // casilla accesible: botón con nombre propio; el foco se mueve con "roving tabindex"
          te.setAttribute('role', 'button');
          te.tabIndex = -1;
          te.innerHTML = `<span class="cr-g" aria-hidden="true"></span><span class="cr-c" aria-hidden="true">${p.ciph}</span>`;
          p.el = te; p.g = te.firstChild;
          we.appendChild(te);
        }
      });
      w.el = we;
      phrase.appendChild(we);
    });

    // teclado
    const keyEls = {};
    ROWS[lang].forEach((row, r) => {
      const re = document.createElement('div');
      re.className = 'cr-kr';
      if (r === 2) re.appendChild(mkKey('prev', '‹', t({ en: 'Previous box', es: 'Casilla anterior' }), 'cr-k-nav'));
      for (const L of row) re.appendChild(mkKey(L, L, L));
      if (r === 2) re.appendChild(mkKey('next', '›', t({ en: 'Next box', es: 'Casilla siguiente' }), 'cr-k-nav'));
      kb.appendChild(re);
    });
    function mkKey(code, label, aria, cls) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cr-k' + (cls ? ' ' + cls : '');
      b.dataset.k = code;
      b.textContent = label;
      b.setAttribute('aria-label', aria);
      keyEls[code] = b;
      return b;
    }

    // ---------- pintado ----------
    // nombre que lee el lector de pantalla: "Símbolo Q, letra 3 de 25, vacía"
    function tileLabel(x) {
      const pos = t({ en: `Symbol ${x.ciph}, letter ${x.i + 1} of ${tiles.length}`, es: `Símbolo ${x.ciph}, letra ${x.i + 1} de ${tiles.length}` });
      const st = solved.has(x.real) ? t({ en: `written: ${x.show}`, es: `escrita: ${x.show}` }) : t({ en: 'empty', es: 'vacía' });
      return pos + ', ' + st;
    }
    function paintTile(x) {
      const ok = solved.has(x.real);
      x.g.textContent = ok ? x.show : '';
      x.el.classList.toggle('cr-solved', ok);
      x.el.classList.toggle('cr-hinted', hinted.has(x.real));
      x.el.classList.toggle('cr-given', given.has(x.real));
      x.el.setAttribute('aria-label', tileLabel(x));
    }
    function paintKeys() {
      for (const L of alpha) {
        const k = keyEls[L];
        if (!k) continue;
        const u = solved.has(L);
        k.classList.toggle('cr-k-used', u);
        // el nombre es solo la letra; "ya colocada" va como descripción aparte
        k.setAttribute('aria-label', L);
        if (u) k.setAttribute('aria-describedby', usedId); else k.removeAttribute('aria-describedby');
      }
    }
    // anuncio para lectores de pantalla (el espacio duro alterno obliga a repetir un mensaje igual)
    let liveFlip = false;
    function say(msg) {
      if (!msg) return;
      liveFlip = !liveFlip;
      liveEl.textContent = msg + (liveFlip ? ' ' : '');
    }
    function progress() {
      try { hud.setProgress && hud.setProgress(solved.size / used.length); } catch (_) {}
    }
    function mistakesHud() { try { hud.setMistakes && hud.setMistakes(mistakes); } catch (_) {} }
    function persist() {
      if (done) return;
      try {
        ctx.save && ctx.save({ qid: quote.id, seed, solved: [...solved], hinted: [...hinted], given: [...given],
          mistakes, hints, sel, streak, best: bestStreak });
      } catch (_) {}
    }

    // línea de estado (con mensajes temporales)
    let statusHold = 0;
    function flashStatus(html, ms = 1800) {
      if (done) return;
      statusHold = Date.now() + ms;
      statusEl.innerHTML = html;
      statusEl.classList.remove('cr-st-pop'); void statusEl.offsetWidth; statusEl.classList.add('cr-st-pop');
      later(() => { if (Date.now() >= statusHold - 5) { statusHold = 0; setStatus(); } }, ms);
    }
    function setStatus() {
      if (done) { statusEl.innerHTML = `<span class="cr-st-win">${esc(t({ en: 'Code cracked!', es: '¡Código descifrado!' }))}</span>`; return; }
      if (statusHold && Date.now() < statusHold) return;
      const x = tiles[sel];
      if (!x || solved.has(x.real)) {
        statusEl.textContent = t({ en: 'Tap a box and pick its real letter', es: 'Toca una casilla y elige su letra real' });
        return;
      }
      const n = ciphCount[x.ciph] || 1;
      statusEl.innerHTML = esc(t({ en: 'Which letter is ', es: '¿Qué letra es la ' })) +
        `<b class="cr-st-c">${x.ciph}</b>` + esc('?') +
        (n > 1 ? ` <span class="cr-st-n">${esc(t({ en: `${n} times`, es: `${n} veces` }))}</span>` : '');
    }
    function paintSel() {
      const cur = tiles[sel];
      const open = !!cur && !solved.has(cur.real);
      tiles.forEach(x => {
        const on = x === cur;
        x.el.classList.toggle('cr-sel', on);
        x.el.classList.toggle('cr-same', open && x !== cur && x.ciph === cur.ciph);
        // solo la casilla seleccionada entra en el orden de Tab
        x.el.tabIndex = on ? 0 : -1;
        if (on) x.el.setAttribute('aria-current', 'true'); else x.el.removeAttribute('aria-current');
      });
      setStatus();
    }
    // mueve el foco real a la casilla seleccionada. Sin "force" solo lo hace si el foco ya
    // estaba en la frase (así no se le quita el foco a quien usa el teclado en pantalla)
    function focusSel(force) {
      const x = tiles[sel];
      if (!x || done) return;
      const a = document.activeElement;
      if (force || (a && a !== x.el && phrase.contains(a))) {
        try { x.el.focus({ preventScroll: true }); } catch (_) {}
      }
    }
    function scrollTo(x) {
      if (!x) return;
      const br = board.getBoundingClientRect(), r = x.el.getBoundingClientRect();
      if (r.top < br.top + 6 || r.bottom > br.bottom - 6) {
        board.scrollTo({ top: board.scrollTop + (r.top - br.top) - br.height / 2 + r.height / 2, behavior: 'smooth' });
      }
    }
    function select(i, quiet, force) {
      sel = i;
      paintSel();
      if (!quiet) scrollTo(tiles[i]);
      focusSel(force);
    }
    function nextOpen(from, dir = 1) {
      const N = tiles.length;
      for (let k = 1; k <= N; k++) {
        const j = ((from + dir * k) % N + N) % N;
        if (!solved.has(tiles[j].real)) return j;
      }
      return -1;
    }
    function wordDone(w) { return w.tiles.length > 0 && w.tiles.every(x => solved.has(x.real)); }
    function center(e) { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; }

    // ---------- tamaño de ficha ----------
    function fit() {
      const cs = getComputedStyle(board);
      const bw = board.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const bh = board.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (bw <= 0 || bh <= 0) return;
      const scale = (ctx.settings && +ctx.settings.textScale) || 1;
      const sc = Math.min(1.25, Math.max(0.9, scale));
      let tw = Math.round(Math.min(54, bw / 7.5) * sc);
      const min = Math.round(28 * Math.min(1.1, sc));
      for (; tw > min; tw--) {
        phrase.style.setProperty('--tw', tw + 'px');
        if (phrase.scrollWidth <= Math.ceil(bw) + 1 && phrase.scrollHeight <= bh) break;
      }
      phrase.style.setProperty('--tw', tw + 'px');
      // si ni con la mínima cabe a lo ancho, reducir aún más (palabras muy largas)
      while (tw > 18 && phrase.scrollWidth > Math.ceil(bw) + 1) {
        tw--; phrase.style.setProperty('--tw', tw + 'px');
      }
      edges();
      if (tiles[sel]) scrollTo(tiles[sel]);
    }
    // difuminado arriba/abajo cuando hay más frase fuera de la vista
    function edges() {
      const max = board.scrollHeight - board.clientHeight;
      board.classList.toggle('cr-more-down', max > 2 && board.scrollTop < max - 2);
      board.classList.toggle('cr-more-up', max > 2 && board.scrollTop > 2);
    }
    board.addEventListener('scroll', edges, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      let raf = 0;
      ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); });
      ro.observe(board);
    }

    // ---------- jugadas ----------
    const wrongTimers = new Map(); // ciph -> timeout
    function clearWrong(ciph) {
      const id = wrongTimers.get(ciph);
      if (id) { clearTimeout(id); timers.delete(id); wrongTimers.delete(ciph); }
      tiles.forEach(x => {
        if (x.ciph === ciph && x.el.classList.contains('cr-bad')) {
          x.el.classList.remove('cr-bad', 'cr-shake');
          paintTile(x);
        }
      });
    }
    function clearAllWrong() { [...wrongTimers.keys()].forEach(clearWrong); }

    const TILE_FX = ['cr-okfx', 'cr-hintfx', 'cr-revfx', 'cr-peek', 'cr-wave', 'cr-dup'];
    function restartAnim(e, cls) {
      if (!e) return;
      if (TILE_FX.includes(cls)) e.classList.remove(...TILE_FX); else e.classList.remove(cls);
      void e.offsetWidth; e.classList.add(cls);
    }

    let almostShown = false;
    function reveal(L, how) {
      // how: 'ok' (acierto) | 'hint' (pista)
      const before = new Set(words.filter(wordDone));
      solved.add(L);
      if (how === 'hint') hinted.add(L);
      const group = tiles.filter(x => x.real === L);
      const cls = how === 'hint' ? 'cr-hintfx' : 'cr-okfx';
      const rm = reducedMotion();
      const step = group.length > 6 ? 55 : 75;
      group.forEach((x, k) => {
        const show = () => {
          clearWrong(x.ciph);
          paintTile(x);
          restartAnim(x.el, cls);
          if (!rm || k === 0) play('letter', k);
        };
        // con menos movimiento: todas las casillas a la vez (un solo sonido), sin cascada
        if (rm) show(); else later(show, k * step);
      });
      const cascade = rm ? 0 : group.length * step + 200;
      // partículas en la ficha seleccionada (o la primera)
      const focus = tiles[sel] && tiles[sel].real === L ? tiles[sel] : group[0];
      const fc = focus ? center(focus.el) : null;
      if (fc) {
        vfx('burst', fc.x, fc.r.top + fc.r.height / 3,
          how === 'hint' ? { count: 14, colors: ['#7B6CF6', '#B9AFFF', '#FFFFFF'] } : { count: 10 + Math.min(10, group.length * 2) });
      }
      vfx('haptic', how === 'hint' ? 20 : 12);
      // racha de aciertos seguidos (las pistas no suman ni rompen)
      let floated = false;
      if (how === 'ok') {
        streak++;
        bestStreak = Math.max(bestStreak, streak);
        if (streak >= 2 && fc) {
          play('combo', streak - 1);
          const txt = streak >= 5 ? t({ en: `Amazing! x${streak}`, es: `¡Increíble! x${streak}` })
            : streak >= 3 ? t({ en: `On fire! x${streak}`, es: `¡Imparable! x${streak}` })
              : t({ en: `Streak x${streak}`, es: `Racha x${streak}` });
          later(() => vfx('floatText', fc.x, fc.r.top - 6, txt), 120);
          floated = true;
        }
      }
      // letra de varias apariciones: un detalle extra al completar todas
      if (!floated && group.length >= 3 && fc) later(() => vfx('floatText', fc.x, fc.r.top - 6, `${L} ×${group.length}`, how === 'hint' ? 'violet' : ''), 120);
      // palabras completadas
      const fresh = words.filter(w => !before.has(w) && wordDone(w));
      const finished = solved.size === used.length;
      // anuncio: letra puesta, palabras completas y, si toca, la frase resuelta
      {
        const n = group.length;
        let msg = how === 'hint' ? t({ en: `Hint: ${L}`, es: `Pista: ${L}` }) : t({ en: `${L}, correct`, es: `${L}, correcta` });
        if (n > 1) msg += t({ en: `, in ${n} boxes`, es: `, en ${n} casillas` });
        msg += '.';
        if (fresh.length && !finished) {
          // la palabra sin los signos de los bordes ("AYUDA." -> "AYUDA")
          const wtxt = fresh.map(w => w.parts.map(p => typeof p === 'string' ? p : p.show).join('')
            .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')).join(', ');
          msg += ' ' + t({ en: fresh.length > 1 ? 'Words complete: ' : 'Word complete: ', es: fresh.length > 1 ? 'Palabras completas: ' : 'Palabra completa: ' }) + wtxt + '.';
        }
        if (finished) msg += ' ' + t({ en: 'Code cracked!', es: '¡Código descifrado!' }) + ' ' + g.display;
        say(msg);
      }
      if (fresh.length && !finished) {
        later(() => {
          play('unit');
          vfx('haptic', [10, 40, 14]);
          if (rm) return; // sin ola ni destellos
          fresh.forEach(w => {
            w.tiles.forEach((x, k) => {
              x.el.style.setProperty('--wd', (k * 55) + 'ms');
              restartAnim(x.el, 'cr-wave');
            });
            vfx('sparkle', w.el);
          });
        }, cascade);
      }
      paintKeys();
      restartAnim(keyEls[L], 'cr-k-flash');
      progress();
      if (finished) { finish(cascade); return; }
      const left = used.length - solved.size;
      if (!almostShown && left <= 2 && used.length >= 6) {
        almostShown = true;
        later(() => flashStatus(`<span class="cr-st-good">${esc(t({ en: 'Almost there!', es: '¡Casi lo tienes!' }))}</span>`, 1600), cascade);
      }
      const nx = nextOpen(sel >= 0 ? sel : -1, 1);
      select(nx);
      persist();
    }

    function wrong(x, L) {
      mistakes++;
      streak = 0;
      mistakesHud();
      play('wrong');
      vfx('haptic', 45);
      clearWrong(x.ciph);
      const group = tiles.filter(y => y.ciph === x.ciph);
      group.forEach(y => {
        y.g.textContent = L;
        y.el.classList.add('cr-bad');
        restartAnim(y.el, 'cr-shake');
      });
      if (keyEls[L]) restartAnim(keyEls[L], 'cr-k-bad');
      say(t({ en: `${L} is not right. Mistakes: ${mistakes}`, es: `${L} no es correcta. Errores: ${mistakes}` }));
      const id = later(() => {
        wrongTimers.delete(x.ciph);
        group.forEach(y => { y.el.classList.remove('cr-bad', 'cr-shake'); paintTile(y); });
      }, 800);
      wrongTimers.set(x.ciph, id);
      persist();
    }

    // la letra ya está colocada en otro símbolo: se señala dónde, sin contar error
    function duplicate(L) {
      play('erase');
      vfx('haptic', [15, 30, 15]);
      if (keyEls[L]) restartAnim(keyEls[L], 'cr-k-bad');
      const spots = tiles.filter(y => y.real === L);
      spots.forEach(y => restartAnim(y.el, 'cr-dup'));
      if (spots[0]) scrollTo(spots[0]);
      flashStatus(`<b class="cr-st-c cr-st-dup">${L}</b>` +
        esc(t({ en: ' is already placed: look at the blinking boxes', es: ' ya está puesta: mira las casillas que parpadean' })), 2200);
      say(t({ en: `${L} is already placed in another symbol. It does not count as a mistake.`, es: `${L} ya está puesta en otro símbolo. No cuenta como error.` }));
      if (tiles[sel]) restartAnim(tiles[sel].el, 'cr-shake');
    }

    function typeLetter(L) {
      if (done) return;
      if (sel < 0 || !tiles[sel] || solved.has(tiles[sel].real)) {
        const j = nextOpen(sel < 0 ? -1 : sel, 1);
        if (j < 0) return;
        select(j);
      }
      const x = tiles[sel];
      if (L === x.real) reveal(L, 'ok');
      else if (solved.has(L)) duplicate(L);
      else wrong(x, L);
    }

    // force = mover también el foco real (teclado físico)
    function move(dir, force) {
      if (done) return;
      clearAllWrong();
      const j = nextOpen(sel < 0 ? (dir > 0 ? -1 : 0) : sel, dir);
      if (j >= 0) { play('tap'); select(j, false, force); }
    }
    function moveVert(dir, force) {
      if (done) return;
      const cur = tiles[sel];
      if (!cur) return move(dir, force);
      const cr = cur.el.getBoundingClientRect();
      const cx = cr.left + cr.width / 2;
      let best = -1, bestD = Infinity;
      tiles.forEach(x => {
        if (solved.has(x.real)) return;
        const r = x.el.getBoundingClientRect();
        const dy = (r.top - cr.top) * dir;
        if (dy < cr.height * 0.5) return;
        const d = dy * 3 + Math.abs(r.left + r.width / 2 - cx);
        if (d < bestD) { bestD = d; best = x.i; }
      });
      if (best >= 0) { play('tap'); select(best, false, force); }
    }

    // ---------- final ----------
    let winCalled = false;
    function finish(delay) {
      if (done) return;
      done = true;
      sel = -1;
      statusHold = 0;
      paintSel();
      el.classList.add('cr-done');
      // con menos movimiento: sin ola por la frase y el pergamino sale enseguida (mismos sonidos)
      const rm = reducedMotion();
      later(() => {
        play('found');
        vfx('haptic', [20, 50, 20, 50, 40]);
        if (!rm) {
          tiles.forEach((x, k) => {
            x.el.style.setProperty('--wd', (k * 28) + 'ms');
            restartAnim(x.el, 'cr-wave');
          });
        }
        const c = center(phrase);
        vfx('burst', c.x, c.y, { count: 30, spread: 10 });
      }, delay);
      const allWave = rm ? delay + 400 : delay + Math.min(tiles.length * 28, 1800) + 500;
      later(() => {
        winEl.hidden = false;
        play('whoosh');
        requestAnimationFrame(() => winEl.classList.add('cr-open'));
      }, allWave);
      later(() => {
        const q = el.querySelector('.cr-quote');
        if (q) { const c = center(q); vfx('burst', c.x, c.y, { count: 24 }); }
        play('unit');
      }, allWave + (rm ? 300 : 1300));
      later(() => {
        if (!winCalled) { winCalled = true; try { ctx.win && ctx.win({ mistakes, hints }); } catch (_) {} }
      }, allWave + (rm ? 1600 : 2300));
    }

    // ---------- entrada ----------
    let down = null;
    function onPhraseDown(e) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; }
    // TalkBack y otros lectores activan con un "click" sin gesto previo: se trata como un toque
    let lastUp = 0;
    function onPhraseClick(e) { if (Date.now() - lastUp < 700) return; down = { x: 0, y: 0, id: 'click' }; onPhraseUp({ pointerId: 'click', clientX: 0, clientY: 0, target: e.target, synthetic: true }); }
    function onPhraseUp(e) {
      if (!down || down.id !== e.pointerId) return;
      if (!e.synthetic) lastUp = Date.now();
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12;
      down = null;
      if (moved || done) return;
      const te = e.target.closest && e.target.closest('.cr-tile');
      if (!te) return;
      const x = tiles[+te.dataset.i];
      if (!x) return;
      clearAllWrong();
      if (solved.has(x.real)) {
        play('tap');
        tiles.forEach(y => { if (y.real === x.real) restartAnim(y.el, 'cr-peek'); });
        return;
      }
      play('select', Math.min(8, (ciphCount[x.ciph] || 1) - 1));
      select(x.i, true, true);
      vfx('pulse', x.el);
    }
    // Teclado en pantalla. Se procesa en pointerdown (respuesta rápida al dedo) y TAMBIÉN en click,
    // que es lo que mandan Enter/Espacio y TalkBack. Para no escribir dos veces: el click que llega
    // justo después de un pointerdown en el mismo botón se ignora. Un click sin pointerdown
    // (e.detail === 0: teclado, lector de pantalla, el.click()) siempre se procesa.
    let pending = null; // botón ya procesado en pointerdown que espera su click
    function pressKey(b) {
      restartAnim(b, 'cr-k-press');
      const k = b.dataset.k;
      if (k === 'prev' || k === 'next') {
        const before = sel;
        move(k === 'prev' ? -1 : 1);
        // quien usa lector de pantalla no ve a qué casilla se ha ido: se le dice
        if (sel !== before && tiles[sel]) say(tileLabel(tiles[sel]));
        return;
      }
      play('tap');
      typeLetter(k);
    }
    function onKeyDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const b = e.target.closest && e.target.closest('.cr-k');
      pending = null;
      if (!b) return;
      // sin esto el botón se quedaría con el foco al tocarlo (y el foco de la frase se perdería)
      e.preventDefault();
      pending = b;
      pressKey(b);
    }
    function onKeyClick(e) {
      const b = e.target.closest && e.target.closest('.cr-k');
      if (!b) return;
      e.preventDefault();
      if (e.detail !== 0 && pending === b) { pending = null; return; }
      pending = null;
      pressKey(b);
    }
    const onCancel = () => { down = null; };
    const onKeyCancel = () => { pending = null; };
    phrase.addEventListener('pointerdown', onPhraseDown);
    phrase.addEventListener('pointerup', onPhraseUp);
    phrase.addEventListener('pointercancel', onCancel);
    phrase.addEventListener('click', onPhraseClick);
    kb.addEventListener('pointerdown', onKeyDown);
    kb.addEventListener('pointercancel', onKeyCancel);
    kb.addEventListener('click', onKeyClick);

    // ---------- arranque ----------
    tiles.forEach(paintTile);
    paintKeys();
    progress();
    mistakesHud();
    if (sel < 0 || !tiles[sel] || solved.has(tiles[sel].real)) sel = nextOpen(-1, 1);
    paintSel();
    fit();
    requestAnimationFrame(fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (el.isConnected) fit(); });
    if (solved.size >= used.length) {
      // guardado raro con todo resuelto: terminar en vez de dejar el puzle atascado
      later(() => finish(0), 300);
    } else if (!saved) {
      // aviso de la dificultad: qué letras se regalan (o que no hay ninguna)
      if (gifts.length) {
        const chips = gifts.map(l => `<b class="cr-st-c cr-st-gift">${l}</b>`).join('');
        later(() => {
          flashStatus(esc(t({ en: 'Free letters: ', es: 'Letras de regalo: ' })) + chips, 2600);
          say(t({ en: 'Free letters: ', es: 'Letras de regalo: ' }) + gifts.join(', '));
        }, 120);
        let k = 0;
        tiles.forEach(x => {
          if (!given.has(x.real) || reducedMotion()) return; // sin movimiento: ya se ven puestas
          x.el.classList.add('cr-pre');
          const d = 350 + k * 45; k++;
          later(() => { x.el.classList.remove('cr-pre'); restartAnim(x.el, 'cr-revfx'); }, d);
        });
        later(() => play('pop'), 350);
      } else {
        later(() => flashStatus(`<span class="cr-st-good">${esc(t({ en: 'No free letters. You can do it!', es: 'Sin letras de regalo. ¡Tú puedes!' }))}</span>`, 2400), 120);
      }
    }
    persist();

    // ---------- instancia ----------
    return {
      hint() {
        if (done) return false;
        let L = null;
        const cur = tiles[sel];
        if (cur && !solved.has(cur.real)) L = cur.real;
        else L = byFreq.find(l => !solved.has(l)) || null;
        if (!L) return false;
        hints++;
        if (!cur || cur.real !== L) {
          const first = tiles.find(x => x.real === L);
          if (first) select(first.i);
        }
        play('pop');
        reveal(L, 'hint');
        return true;
      },
      keydown(e) {
        if (!e || e.ctrlKey || e.metaKey || e.altKey) return;
        // con un diálogo abierto encima, las teclas son suyas
        if (document.querySelector('.modal-back')) return;
        const k = e.key;
        // Tab ya no se captura: sirve para salir de la frase e ir al teclado y a la cabecera.
        // Las flechas mueven la selección y el foco real.
        if (k === 'ArrowLeft') { e.preventDefault(); move(-1, true); return; }
        if (k === 'ArrowRight') { e.preventDefault(); move(1, true); return; }
        if (k === 'ArrowUp') { e.preventDefault(); moveVert(-1, true); return; }
        if (k === 'ArrowDown') { e.preventDefault(); moveVert(1, true); return; }
        // Enter/Espacio sobre una casilla: es la seleccionada (el foco va con la selección)
        if ((k === 'Enter' || k === ' ') && e.target && e.target.closest && e.target.closest('.cr-tile')) {
          e.preventDefault();
          const x = tiles[+e.target.closest('.cr-tile').dataset.i];
          if (x && !done && !solved.has(x.real)) { play('select', Math.min(8, (ciphCount[x.ciph] || 1) - 1)); select(x.i, true, true); }
          return;
        }
        if (k === 'Backspace' || k === 'Delete') {
          e.preventDefault();
          if (done) return;
          const cur = tiles[sel];
          if (cur && wrongTimers.has(cur.ciph)) { clearWrong(cur.ciph); play('erase'); }
          else move(-1);
          return;
        }
        if (typeof k === 'string' && k.length === 1) {
          const L = strip(k);
          if (alpha.includes(L)) {
            e.preventDefault();
            if (e.repeat) return;
            const kbtn = keyEls[L];
            if (kbtn) restartAnim(kbtn, 'cr-k-press');
            play('tap');
            typeLetter(L);
          }
        }
      },
      resize() { fit(); },
      destroy() {
        timers.forEach(id => clearTimeout(id));
        timers.clear();
        if (ro) ro.disconnect();
        board.removeEventListener('scroll', edges);
        phrase.removeEventListener('pointerdown', onPhraseDown);
        phrase.removeEventListener('pointerup', onPhraseUp); phrase.removeEventListener('click', onPhraseClick);
        phrase.removeEventListener('pointercancel', onCancel);
        kb.removeEventListener('pointerdown', onKeyDown);
        kb.removeEventListener('pointercancel', onKeyCancel);
        kb.removeEventListener('click', onKeyClick);
        el.remove();
      },
    };
  },
};
