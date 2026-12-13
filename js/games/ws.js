// Sopa de letras (Owlbury Puzzles). Contrato en app/GAME-API.md.
// Arrastrar con dedo o ratón, o tocar la primera y la última letra. Combos, palabra que vuela a la lista, ola final.
import { generateWordSearch, WS_DIRS } from '../engines/wordsearch.js';

const COLORS = ['#F2B84B', '#7FB685', '#7B6CF6', '#EF6F5E', '#2FA4A9', '#E07BB5', '#5B8DEF', '#E39B1F', '#9CCF4F', '#C060D8', '#F28C5B', '#4FB4A0'];
const COMBO_MS = 12000; // tiempo entre palabras para encadenar combo (holgado: público mayor)
const SVGNS = 'http://www.w3.org/2000/svg';

export default {
  id: 'ws',
  create(root, ctx) {
    const t = ctx.t || (d => d.en);
    const S = (n, ...a) => { try { ctx.sfx && ctx.sfx[n] && ctx.sfx[n](...a); } catch (e) { /* sin sonido */ } };
    const F = (n, ...a) => { try { return ctx.fx && ctx.fx[n] && ctx.fx[n](...a); } catch (e) { /* sin efecto */ } };
    const hud = ctx.hud || {};
    const data = (ctx.level && ctx.level.data) || {};
    const pack = data.pack || { theme: '', titles: [], words: [] };
    const level = data.level || 'easy';
    const P = generateWordSearch({ size: data.size || 9, words: pack.words || [], level, seed: ctx.level.seed, lang: ctx.lang, max: data.words || 7 });
    const N = P.size, words = P.words; // {word, show, r, c, dr, dc}
    const sig = N + ':' + level + ':' + words.map(w => w.word + w.r + '.' + w.c + w.dr + w.dc).join(',');

    // Direcciones a las que "imanta" la selección: las del nivel y sus contrarias (leer al revés también vale)
    const SNAP = [];
    for (const [dr, dc] of (WS_DIRS[level] || WS_DIRS.easy)) for (const s of [1, -1]) if (!SNAP.some(d => d[0] === dr * s && d[1] === dc * s)) SNAP.push([dr * s, dc * s]);

    // ---- estado (restaurar solo si es la misma sopa: la clave del nivel es igual en todas las dificultades) ----
    const st = { found: [], pos: {}, hinted: [], combo: 0, lastFound: 0, miss: 0 };
    const sv = ctx.saved;
    if (sv && sv.sig === sig) {
      st.found = (sv.found || []).filter(i => i >= 0 && i < words.length);
      st.hinted = (sv.hinted || []).filter(i => i >= 0 && i < words.length);
      st.pos = sv.pos && typeof sv.pos === 'object' ? sv.pos : {};
      st.miss = Math.max(0, sv.miss | 0);
    }
    let won = false;
    const isFound = i => st.found.includes(i);
    const endsOf = i => st.pos[i] || [words[i].r, words[i].c, words[i].r + words[i].dr * (words[i].word.length - 1), words[i].c + words[i].dc * (words[i].word.length - 1)];

    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    const ghosts = new Set();

    // ---- DOM ----
    root.innerHTML = '';
    const wrap = el('div', 'ws-wrap');
    const top = el('div', 'ws-top');
    const themeEl = el('div', 'ws-theme');
    themeEl.textContent = pack.titles && pack.titles[1] && pack.titles[1] !== data.title ? pack.titles[1] : (pack.theme || '');
    // contador: lo visible ("3/7") se oculta al lector y se le da un texto claro ("3 de 7 encontradas")
    const counter = el('div', 'ws-count');
    const counterVis = el('span'); counterVis.setAttribute('aria-hidden', 'true');
    const counterSr = el('span', 'ws-sr');
    counter.append(counterVis, counterSr);
    top.append(themeEl, counter);
    const board = el('div', 'ws-board'), gridEl = el('div', 'ws-grid'), svg = document.createElementNS(SVGNS, 'svg');
    svg.classList.add('ws-svg');
    svg.setAttribute('aria-hidden', 'true');
    const capsLayer = document.createElementNS(SVGNS, 'g'), liveLayer = document.createElementNS(SVGNS, 'g');
    svg.append(capsLayer, liveLayer);
    board.append(svg, gridEl);
    // Accesibilidad: la rejilla es role=grid > role=row > role=gridcell.
    // Las filas usan display:contents, así el CSS grid sigue colocando las casillas igual que antes.
    gridEl.setAttribute('role', 'grid');
    gridEl.setAttribute('aria-label', t({ en: 'Word search', es: 'Sopa de letras' }));
    gridEl.setAttribute('aria-rowcount', N);
    gridEl.setAttribute('aria-colcount', N);
    gridEl.style.gridTemplateColumns = `repeat(${N},1fr)`;
    gridEl.style.gridTemplateRows = `repeat(${N},1fr)`;
    const cells = [];
    for (let r = 0; r < N; r++) {
      const row = el('div', 'ws-row'); row.setAttribute('role', 'row'); row.setAttribute('aria-rowindex', r + 1);
      for (let c = 0; c < N; c++) {
        const d = el('div', 'ws-cell'); d.textContent = P.grid[r][c]; d.style.setProperty('--i', r + c);
        d.setAttribute('role', 'gridcell'); d.setAttribute('aria-colindex', c + 1); d.setAttribute('aria-selected', 'false');
        d.tabIndex = -1; d.dataset.r = r; d.dataset.c = c;
        row.append(d); cells.push(d);
      }
      gridEl.append(row);
    }
    const listEl = el('div', 'ws-words');
    listEl.setAttribute('role', 'list');
    listEl.setAttribute('aria-label', t({ en: 'Words to find', es: 'Palabras que buscar' }));
    if (words.length > 8) listEl.classList.add('ws-words--many');
    // cada etiqueta lleva un texto oculto (", encontrada" / ", con pista") para el lector de pantalla
    const chipSr = [];
    const chips = words.map((w, i) => {
      const ch = el('div', 'ws-word'); ch.setAttribute('role', 'listitem'); ch.textContent = w.show; ch.style.setProperty('--wc', COLORS[i % COLORS.length]);
      const s = el('span', 'ws-sr'); ch.append(s); chipSr.push(s);
      listEl.append(ch); return ch;
    });
    // región que lee el lector de pantalla (oculta a la vista): palabra encontrada, fallo, inicio fijado
    const live = el('div', 'ws-sr');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    wrap.append(top, board, listEl, live);
    let verseEl = null;
    if (pack.verses && pack.verses[0]) {
      verseEl = el('div', 'ws-verse'); verseEl.textContent = '“' + pack.verses[0].texto + '”';
      const sm = document.createElement('small'); sm.textContent = (pack.verses[0].ref ? pack.verses[0].ref + ' · ' : '') + (ctx.lang === 'es' ? 'Reina-Valera 1909' : 'KJV'); // versión de la Biblia, visible (licencias) verseEl.append(sm); wrap.append(verseEl);
    }
    root.append(wrap);

    // ---- tamaño ----
    let cell = 30;
    function layout() {
      // horizontal con poca altura (móvil girado): tablero a la izquierda y lista a la derecha
      const land = root.clientWidth > root.clientHeight * 1.3 && root.clientHeight < 560;
      wrap.classList.toggle('ws-land', land);
      const W = land ? Math.floor(root.clientWidth * 0.58) - 24 : Math.min(root.clientWidth, 520) - 24;
      const H = land ? root.clientHeight - 16 : root.clientHeight - top.offsetHeight - listEl.offsetHeight - (verseEl ? verseEl.offsetHeight + 12 : 0) - 30;
      const c = Math.floor(Math.min(W / N, H / N, 56));
      cell = Math.max(land ? 18 : 24, c);
      board.style.width = board.style.height = cell * N + 'px';
      board.style.setProperty('--cell', cell + 'px');
      svg.setAttribute('viewBox', `0 0 ${cell * N} ${cell * N}`);
      redraw();
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => layout()) : null;
    if (ro) ro.observe(root); else window.addEventListener('resize', layout);

    // ---- cápsulas ----
    const center = (r, c) => [(c + 0.5) * cell, (r + 0.5) * cell];
    function capsule(r0, c0, r1, c1, color, cls = '') {
      const [x0, y0] = center(r0, c0), [x1, y1] = center(r1, c1);
      const l = document.createElementNS(SVGNS, 'line');
      l.setAttribute('x1', x0); l.setAttribute('y1', y0); l.setAttribute('x2', x1); l.setAttribute('y2', y1);
      l.setAttribute('stroke', color); l.setAttribute('stroke-width', cell * 0.78); l.setAttribute('stroke-linecap', 'round');
      l.setAttribute('class', 'ws-cap ' + cls); return l;
    }
    function redraw() {
      capsLayer.innerHTML = '';
      st.found.forEach(i => { const [a, b, c, d] = endsOf(i); capsLayer.append(capsule(a, b, c, d, COLORS[i % COLORS.length], 'done')); });
      cells.forEach(c => c.classList.remove('ws-hint'));
      st.hinted.forEach(i => { if (!isFound(i)) cells[words[i].r * N + words[i].c].classList.add('ws-hint'); });
      chips.forEach((ch, i) => { ch.classList.toggle('found', isFound(i)); ch.classList.toggle('ws-word--hinted', !isFound(i) && st.hinted.includes(i)); });
      setCounter();
      updChipsSr();
      updCellsSr();
      if (hud.setProgress) hud.setProgress(words.length ? st.found.length / words.length : 1);
      if (selLine) { liveLayer.innerHTML = ''; selLine = null; showSel(); }
    }

    // ---- accesibilidad: textos para el lector de pantalla ----
    const T = (en, es) => t({ en, es });
    const cellName = (r, c) => T(`${P.grid[r][c]}, row ${r + 1}, column ${c + 1}`, `${P.grid[r][c]}, fila ${r + 1}, columna ${c + 1}`);
    function setCounter() {
      counterVis.textContent = `${st.found.length}/${words.length}`;
      counterSr.textContent = T(`${st.found.length} of ${words.length} found`, `${st.found.length} de ${words.length} encontradas`);
    }
    function updChipsSr() {
      chipSr.forEach((s, i) => { s.textContent = isFound(i) ? T(', found', ', encontrada') : st.hinted.includes(i) ? T(', hinted', ', con pista') : ''; });
    }
    // Casillas que forman parte de palabras encontradas (para decir "encontrada" en su etiqueta)
    function updCellsSr() {
      const done = new Set();
      st.found.forEach(i => {
        const [a, b, c, d] = endsOf(i), L = Math.max(Math.abs(c - a), Math.abs(d - b)), dr = Math.sign(c - a), dc = Math.sign(d - b);
        for (let k = 0; k <= L; k++) done.add((a + dr * k) * N + (b + dc * k));
      });
      cells.forEach((ce, k) => {
        const r = (k / N) | 0, c = k % N;
        ce.setAttribute('aria-label', cellName(r, c) + (done.has(k) ? T(', in a found word', ', en palabra encontrada') : ''));
      });
    }
    // Anuncio en la región "live": se vacía y se rellena un instante después para que repita aunque el texto sea igual
    function say(msg) {
      live.textContent = '';
      later(() => { live.textContent = msg; }, 60);
    }
    // Animaciones largas fuera si la persona pidió menos movimiento (sistema o ajuste de la app)
    function reduced() {
      try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (e) { /* sin matchMedia */ }
      return document.documentElement.dataset.motion === 'off';
    }

    // ---- foco con "roving tabindex": solo una casilla entra con Tab; las flechas mueven el foco ----
    let focusIdx = 0;
    function setFocusIdx(k, move) {
      k = Math.max(0, Math.min(cells.length - 1, k));
      if (cells[focusIdx]) cells[focusIdx].tabIndex = -1;
      focusIdx = k; cells[k].tabIndex = 0;
      if (move) cells[k].focus();
    }
    cells[0].tabIndex = 0;
    const gridHasFocus = () => gridEl.contains(document.activeElement) && document.activeElement !== gridEl;
    function persist() {
      if (won || !ctx.save) return;
      ctx.save({ sig, found: st.found.slice(), pos: st.pos, hinted: st.hinted.slice(), miss: st.miss });
    }

    // ---- selección ----
    let path = [], selLine = null, drag = null, anchor = null, selSet = new Set();
    const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
    function localRC(e) { const b = gridEl.getBoundingClientRect(); return [(e.clientY - b.top) / cell, (e.clientX - b.left) / cell]; }
    function cellOf(fr, fc) { const r = Math.floor(fr), c = Math.floor(fc); return r >= 0 && r < N && c >= 0 && c < N ? [r, c] : null; }
    // Línea desde la casilla s hacia el punto (fr, fc), imantada a la dirección permitida más cercana
    function lineFrom(s, fr, fc) {
      const dy = fr - (s[0] + 0.5), dx = fc - (s[1] + 0.5), dist = Math.hypot(dx, dy);
      if (dist < 0.5) return [s];
      let best = SNAP[0], bd = -2;
      for (const d of SNAP) { const dot = (dy * d[0] + dx * d[1]) / (Math.hypot(d[0], d[1]) * dist); if (dot > bd) { bd = dot; best = d; } }
      const [sr, sc] = best;
      let len = Math.max(0, Math.round((dy * sr + dx * sc) / (sr * sr + sc * sc)));
      while (len > 0 && (s[0] + sr * len < 0 || s[0] + sr * len >= N || s[1] + sc * len < 0 || s[1] + sc * len >= N)) len--;
      const out = []; for (let i = 0; i <= len; i++) out.push([s[0] + sr * i, s[1] + sc * i]); return out;
    }
    function showSel() {
      const ns = new Set(path.map(([r, c]) => r * N + c));
      selSet.forEach(k => { if (!ns.has(k)) { cells[k].classList.remove('sel'); if (!isAnchorK(k)) cells[k].setAttribute('aria-selected', 'false'); } });
      ns.forEach(k => { if (!selSet.has(k)) { cells[k].classList.add('sel'); cells[k].setAttribute('aria-selected', 'true'); } });
      selSet = ns;
      liveLayer.innerHTML = ''; selLine = null;
      if (path.length) { const a = path[0], b = path[path.length - 1]; selLine = capsule(a[0], a[1], b[0], b[1], 'rgba(255,214,110,.8)', 'live'); liveLayer.append(selLine); }
    }
    function setPath(np) {
      if (np.length > path.length) { S('select', np.length - 1); F('haptic', 5); }
      else if (np.length < path.length) S('tap');
      path = np; showSel();
    }
    function clearSel() { path = []; showSel(); }
    const isAnchorK = k => anchor && anchor[0] * N + anchor[1] === k;
    function setAnchor(rc) {
      clearAnchor(); anchor = rc;
      const ce = cells[rc[0] * N + rc[1]];
      ce.classList.add('anchor'); ce.setAttribute('aria-selected', 'true');
    }
    function clearAnchor() {
      if (anchor) {
        const k = anchor[0] * N + anchor[1], ce = cells[k];
        ce.classList.remove('anchor');
        if (!selSet.has(k)) ce.setAttribute('aria-selected', 'false');
      }
      anchor = null;
    }

    function onDown(e) {
      if (won || drag) return;
      if (e.button != null && e.button > 0) return;
      const rc = cellOf(...localRC(e)); if (!rc) return;
      if (e.cancelable) e.preventDefault();
      try { gridEl.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      drag = { start: rc, moved: false, id: e.pointerId };
      if (!anchor) setPath([rc]);
      else F('haptic', 5);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.cancelable) e.preventDefault();
      const [fr, fc] = localRC(e);
      const p = lineFrom(drag.start, fr, fc);
      if (!drag.moved && p.length > 1) { drag.moved = true; clearAnchor(); }
      if (drag.moved) setPath(p);
    }
    let lastPtr = 0; // cuándo terminó el último gesto con dedo/ratón (para no contar dos veces su "click")
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null; lastPtr = Date.now();
      if (d.moved) { if (path.length > 1) finish(); else clearSel(); return; }
      tapCell(d.start);
    }
    // Toque sin arrastrar (dedo, ratón, Enter/Espacio o click del lector): modo tocar primera y última letra
    function tapCell(rc) {
      setFocusIdx(rc[0] * N + rc[1], false);
      if (anchor && same(anchor, rc)) { clearAnchor(); clearSel(); S('tap'); say(T('Start cancelled', 'Inicio cancelado')); return; }
      if (anchor) {
        const a = anchor, dr = rc[0] - a[0], dc = rc[1] - a[1];
        const len = Math.max(Math.abs(dr), Math.abs(dc)), sd = [Math.sign(dr), Math.sign(dc)];
        const aligned = (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) && SNAP.some(x => x[0] === sd[0] && x[1] === sd[1]);
        clearAnchor();
        if (aligned) {
          const p = []; for (let i = 0; i <= len; i++) p.push([a[0] + sd[0] * i, a[1] + sd[1] * i]);
          path = []; setPath(p); finish(); return;
        }
        // no está en línea: la nueva letra pasa a ser el inicio
      }
      setAnchor(rc); clearSel();
      say(T(`Start at ${cellName(rc[0], rc[1])}. Choose the last letter`, `Inicio en ${cellName(rc[0], rc[1])}. Elige la última letra`));
    }
    function onCancel(e) { if (!drag || e.pointerId !== drag.id) return; drag = null; lastPtr = Date.now(); clearSel(); }
    // "click" sin gesto previo: lo manda TalkBack/VoiceOver al tocar dos veces una casilla. Se trata como un toque.
    function onClick(e) {
      if (won || drag || Date.now() - lastPtr < 700) return; // ya lo gestionó pointerdown/pointerup
      let rc = null;
      const ce = e.target && e.target.closest ? e.target.closest('.ws-cell') : null;
      if (ce && gridEl.contains(ce)) rc = [+ce.dataset.r, +ce.dataset.c];
      else if (e.clientX || e.clientY) rc = cellOf(...localRC(e));
      if (!rc) rc = [(focusIdx / N) | 0, focusIdx % N];
      tapCell(rc);
    }
    gridEl.addEventListener('pointerdown', onDown);
    gridEl.addEventListener('pointermove', onMove);
    gridEl.addEventListener('pointerup', onUp);
    gridEl.addEventListener('pointercancel', onCancel);
    gridEl.addEventListener('lostpointercapture', onCancel);
    gridEl.addEventListener('click', onClick);

    // Teclado (el marco de la partida reenvía el keydown de la ventana). Solo actúa si el foco está en una casilla,
    // así no molesta al escribir en otros sitios.
    function keydown(e) {
      if (!e || e.defaultPrevented || e.altKey || e.metaKey || !gridHasFocus()) return;
      const r = (focusIdx / N) | 0, c = focusIdx % N;
      let k = null;
      switch (e.key) {
        case 'ArrowUp': k = r > 0 ? focusIdx - N : focusIdx; break;
        case 'ArrowDown': k = r < N - 1 ? focusIdx + N : focusIdx; break;
        case 'ArrowLeft': k = c > 0 ? focusIdx - 1 : focusIdx; break;
        case 'ArrowRight': k = c < N - 1 ? focusIdx + 1 : focusIdx; break;
        case 'Home': k = e.ctrlKey ? 0 : r * N; break;
        case 'End': k = e.ctrlKey ? N * N - 1 : r * N + N - 1; break;
        case 'Enter': case ' ': case 'Spacebar':
          e.preventDefault();
          if (!won && !drag && !e.repeat) tapCell([r, c]);
          return;
        case 'Escape':
          if (anchor) { e.preventDefault(); clearAnchor(); clearSel(); S('tap'); say(T('Start cancelled', 'Inicio cancelado')); }
          return;
        default: return;
      }
      if (e.ctrlKey && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      setFocusIdx(k, true);
    }

    function finish() {
      const a = path[0], b = path[path.length - 1];
      const str = path.map(([r, c]) => P.grid[r][c]).join('');
      const back = [...str].reverse().join('');
      let idx = words.findIndex((w, i) => !isFound(i) && (w.word === str || w.word === back));
      const sl = selLine; selLine = null;
      if (idx >= 0) {
        if (sl) sl.remove();
        path = []; showSel();
        foundWord(idx, a, b);
      } else {
        if (sl && path.length > 1) {
          sl.classList.add('bad');
          later(() => sl.remove(), 420);
          const already = words.findIndex((w, i) => isFound(i) && (w.word === str || w.word === back));
          if (already >= 0) { S('tap'); F('pulse', chips[already]); say(T(`${words[already].show} was already found`, `${words[already].show} ya estaba encontrada`)); }
          else {
            S('soft'); F('haptic', 18);
            say(T('Not a word from the list', 'No es una palabra de la lista'));
            // intento fallido: cuenta como error (sin quitar monedas); los toques de 1-2 letras no cuentan
            if (path.length >= 3) { st.miss++; if (hud.setMistakes) hud.setMistakes(st.miss); persist(); }
          }
        } else if (sl) sl.remove();
        path = []; showSel();
      }
    }

    function foundWord(i, a, b) {
      st.found.push(i);
      st.pos[i] = [a[0], a[1], b[0], b[1]];
      const now = Date.now();
      st.combo = now - st.lastFound < COMBO_MS ? st.combo + 1 : 0; st.lastFound = now;
      const last = st.found.length === words.length;
      const color = COLORS[i % COLORS.length];
      const len = path.length || words[i].word.length;
      const cap = capsule(a[0], a[1], b[0], b[1], color, 'done new');
      capsLayer.append(cap);
      cells[words[i].r * N + words[i].c].classList.remove('ws-hint');
      // letras que saltan una a una con tono ascendente
      const L = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) + 1, dr = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]);
      const step = Math.min(55, 420 / L);
      for (let k = 0; k < L; k++) {
        const ce = cells[(a[0] + dr * k) * N + (a[1] + dc * k)];
        later(() => { ce.classList.remove('pop'); void ce.offsetWidth; ce.classList.add('pop'); S('letter', k); }, k * step);
      }
      const gb = gridEl.getBoundingClientRect();
      const [mx, my] = [((a[1] + b[1]) / 2 + 0.5) * cell, ((a[0] + b[0]) / 2 + 0.5) * cell];
      const X = gb.left + mx, Y = gb.top + my;
      const TX = Math.min(Math.max(X, gb.left + 80), gb.right - 80); // que el texto flotante no se salga por los lados
      S('found'); F('haptic', [15, 30, 15]);
      F('burst', X, Y, { count: 16 + len * 2, colors: [color, '#fff6d8', '#FFE7A3'] });
      if (st.combo >= 1) {
        const n = st.combo + 1;
        later(() => { S('combo', n); F('floatText', TX, Y - 30, t({ en: `Combo x${n}!`, es: `¡Combo x${n}!` })); }, 260);
      } else if (!last) {
        const praise = [t({ en: 'Nice!', es: '¡Bien!' }), t({ en: 'Great!', es: '¡Genial!' }), t({ en: 'Yes!', es: '¡Eso es!' }), t({ en: 'Well spotted!', es: '¡Buen ojo!' })];
        F('floatText', TX, Y - 24, praise[st.found.length % praise.length]);
      }
      if (hud.setWords) hud.setWords(st.found.length);
      setCounter(); updChipsSr(); updCellsSr();
      say(T(`${words[i].show} found. ${st.found.length} of ${words.length}`, `${words[i].show} encontrada. ${st.found.length} de ${words.length}`)
        + (last ? T('. All words found!', '. ¡Todas encontradas!') : ''));
      if (hud.setProgress) hud.setProgress(st.found.length / words.length);
      persist();
      if (last) won = true;
      flyToChip(i, X, Y, color, L * step + 60, () => { if (last) victory(); });
    }

    // La palabra sale del tablero y vuela hasta su etiqueta de la lista
    function flyToChip(i, X, Y, color, delay, done) {
      const chip = chips[i];
      later(() => {
        // menos movimiento: sin palabra voladora, la etiqueta se marca directamente
        if (reduced()) {
          chip.classList.add('found'); chip.classList.remove('ws-word--hinted');
          done && done();
          return;
        }
        const cr = chip.getBoundingClientRect();
        const g = el('div', 'ws-fly');
        g.textContent = words[i].show;
        g.style.setProperty('--wc', color);
        g.style.left = X + 'px'; g.style.top = Y + 'px';
        document.body.appendChild(g); ghosts.add(g);
        const tx = cr.left + cr.width / 2 - X, ty = cr.top + cr.height / 2 - Y;
        const land = () => {
          if (!ghosts.has(g)) return;
          g.remove(); ghosts.delete(g);
          chip.classList.add('found'); chip.classList.remove('ws-word--hinted');
          chip.classList.remove('just'); void chip.offsetWidth; chip.classList.add('just');
          F('sparkle', chip);
          done && done();
        };
        if (g.animate) {
          const an = g.animate([
            { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
            { transform: 'translate(-50%,-50%) translateY(-26px) scale(1.25)', opacity: 1, offset: 0.25 },
            { transform: `translate(-50%,-50%) translate(${tx}px,${ty}px) scale(.85)`, opacity: 0.9 }
          ], { duration: 720, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
          an.onfinish = land;
          later(land, 900); // por si la animación no termina (pestaña oculta)
        } else land();
      }, delay);
    }

    function victory() {
      // ola dorada por todo el tablero con notas que suben
      // (con menos movimiento no hay ola ni explosión, pero sí el sonido y el final de partida)
      const calm = reduced();
      if (!calm) cells.forEach(c => { c.classList.remove('wave'); void c.offsetWidth; c.classList.add('wave'); });
      board.classList.add('ws-board--win');
      S('unit');
      for (let k = 0; k < 7; k++) later(() => S('select', k + 2), 140 + k * 110);
      later(() => {
        const r = board.getBoundingClientRect();
        if (!calm) F('burst', r.left + r.width / 2, r.top + r.height / 2, { count: 44, spread: 9 });
        F('haptic', [20, 40, 20]);
        S('found');
      }, (2 * N - 2) * 35 + 250);
      later(() => { if (ctx.win) ctx.win({ mistakes: st.miss, hints: st.hinted.length, words: words.length }); }, (2 * N - 2) * 35 + 900);
    }

    function hint() {
      if (won) return false;
      const left = words.map((w, i) => i).filter(i => !isFound(i));
      if (!left.length) return false;
      const fresh = left.filter(i => !st.hinted.includes(i));
      if (fresh.length) {
        // marca la primera letra (se queda marcada) y hace brillar la segunda para indicar la dirección
        const i = fresh.sort((x, y) => words[y].word.length - words[x].word.length)[0], w = words[i];
        st.hinted.push(i);
        const c0 = cells[w.r * N + w.c], c1 = cells[(w.r + w.dr) * N + (w.c + w.dc)];
        c0.classList.add('ws-hint');
        c1.classList.remove('ws-hint2'); void c1.offsetWidth; c1.classList.add('ws-hint2');
        chips[i].classList.add('ws-word--hinted');
        chips[i].classList.remove('hinted'); void chips[i].offsetWidth; chips[i].classList.add('hinted');
        F('sparkle', c0); S('whoosh'); later(() => S('select', 4), 250);
        updChipsSr();
        say(T(`Hint: ${w.show} starts at ${cellName(w.r, w.c)}`, `Pista: ${w.show} empieza en ${cellName(w.r, w.c)}`));
        persist();
        return true;
      }
      // todas las que quedan ya tenían pista: se descubre la más corta entera
      const i = left.sort((x, y) => words[x].word.length - words[y].word.length)[0], w = words[i];
      if (anchor) clearAnchor();
      const L = w.word.length;
      path = []; for (let k = 0; k < L; k++) path.push([w.r + w.dr * k, w.c + w.dc * k]);
      S('whoosh');
      foundWord(i, path[0], path[L - 1]);
      path = [];
      return true;
    }

    // Primer pintado
    redraw();
    layout();
    requestAnimationFrame(layout);
    if (st.miss && hud.setMistakes) hud.setMistakes(st.miss);
    // partida guardada con todas las palabras ya encontradas (se cerró la app durante la animación final): se cierra ya
    if (words.length && st.found.length === words.length) { won = true; later(() => { if (ctx.win) ctx.win({ mistakes: st.miss, hints: st.hinted.length, words: words.length }); }, 400); }

    return {
      hint,
      resize: layout,
      keydown,
      destroy() {
        gridEl.removeEventListener('click', onClick);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        gridEl.removeEventListener('pointerdown', onDown);
        gridEl.removeEventListener('pointermove', onMove);
        gridEl.removeEventListener('pointerup', onUp);
        gridEl.removeEventListener('pointercancel', onCancel);
        gridEl.removeEventListener('lostpointercapture', onCancel);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        ghosts.forEach(g => g.remove()); ghosts.clear();
        root.innerHTML = '';
      },
    };
  },
};
function el(tag, cls) { const d = document.createElement(tag); if (cls) d.className = cls; return d; }
