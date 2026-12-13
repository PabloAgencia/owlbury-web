// Sudoku (Owlbury Puzzles). Contrato en app/GAME-API.md.
import { generateSudoku } from '../engines/sudoku.js';

const HMAX = 60; // pasos de deshacer guardados
const bit = d => 1 << d;
const R = i => (i / 9) | 0, C = i => i % 9, B = i => ((R(i) / 3) | 0) * 3 + ((C(i) / 3) | 0);

// Unidades y vecinos precalculados
const ROWS = [], COLS = [], BOXES = [];
for (let k = 0; k < 9; k++) { ROWS.push([]); COLS.push([]); BOXES.push([]); }
for (let i = 0; i < 81; i++) { ROWS[R(i)].push(i); COLS[C(i)].push(i); BOXES[B(i)].push(i); }
const PEERS = [];
for (let i = 0; i < 81; i++) {
  const s = new Set([...ROWS[R(i)], ...COLS[C(i)], ...BOXES[B(i)]]); s.delete(i); PEERS.push([...s]);
}

const ICON = {
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  erase: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 19"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
  notes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  quick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
};

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
// ¿El jugador pidió menos movimiento? (sistema o ajuste de la app)
function reducedMotion() {
  try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (e) { /* sin matchMedia */ }
  return document.documentElement.dataset.motion === 'off';
}
let uidN = 0; // para ids únicos de las celdas (aria-owns)

export default {
  id: 'su',
  create(root, ctx) {
    const t = ctx.t || (d => d.en);
    const S = (n, ...a) => { try { ctx.sfx && ctx.sfx[n] && ctx.sfx[n](...a); } catch (e) { /* sin sonido */ } };
    const F = (n, ...a) => { try { return ctx.fx && ctx.fx[n] && ctx.fx[n](...a); } catch (e) { /* sin efecto */ } };
    const hud = ctx.hud || {};

    const lv = (ctx.level && ctx.level.data && ctx.level.data.level) || 'facil';
    const seed = (ctx.level && ctx.level.seed != null) ? ctx.level.seed : 1;
    const { puzzle, solution } = generateSudoku(seed, lv);
    const sig = puzzle.join('');
    const given = puzzle.map(v => v > 0);
    const totalEmpty = given.filter(g => !g).length;

    let values = puzzle.slice();
    let notes = new Array(81).fill(0);
    let hinted = new Array(81).fill(false);
    let mistakes = 0, hints = 0, history = [], won = false;
    let sel = -1, notesMode = false, quick = false, activeDigit = 0, streak = 0;

    // Restaurar partida a medias
    const sv = ctx.saved;
    if (sv && sv.p === sig && Array.isArray(sv.v) && sv.v.length === 81) {
      values = sv.v.map((v, i) => given[i] ? puzzle[i] : (v | 0) % 10);
      if (Array.isArray(sv.n) && sv.n.length === 81) notes = sv.n.map(n => n | 0);
      if (Array.isArray(sv.h)) sv.h.forEach(i => { if (i >= 0 && i < 81 && !given[i]) { hinted[i] = true; values[i] = solution[i]; } });
      mistakes = sv.m | 0; hints = sv.k | 0;
      history = Array.isArray(sv.u) ? sv.u.slice(-HMAX) : [];
      notesMode = !!sv.nm;
    }

    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

    const isCorrect = i => values[i] === solution[i];
    const isLocked = i => given[i] || hinted[i] || (values[i] > 0 && isCorrect(i));

    // ---------- DOM ----------
    root.innerHTML = '';
    const wrap = el('div', 'su-wrap');
    const boardBox = el('div', 'su-boardbox');
    const board = el('div', 'su-board');
    board.setAttribute('role', 'grid');
    board.setAttribute('aria-label', t({ en: 'Sudoku board', es: 'Tablero de sudoku' }));
    board.setAttribute('aria-rowcount', '9');
    board.setAttribute('aria-colcount', '9');
    const grid = el('div', 'su-grid');
    grid.setAttribute('role', 'none');
    board.appendChild(grid);
    const cells = new Array(81), vals = new Array(81), noteSpans = new Array(81);
    const uid = 'su' + (++uidN);
    for (let b = 0; b < 9; b++) {
      const box = el('div', 'su-box');
      box.setAttribute('role', 'none');
      for (let k = 0; k < 9; k++) {
        const r = ((b / 3) | 0) * 3 + ((k / 3) | 0), c = (b % 3) * 3 + (k % 3), i = r * 9 + c;
        const cell = el('div', 'su-cell');
        cell.dataset.i = i;
        cell.id = uid + '-c' + i;
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-rowindex', String(r + 1));
        cell.setAttribute('aria-colindex', String(c + 1));
        cell.tabIndex = -1;
        const v = el('span', 'su-val');
        v.setAttribute('aria-hidden', 'true');
        const nt = el('span', 'su-notes');
        nt.setAttribute('aria-hidden', 'true');
        const ns = [];
        for (let d = 1; d <= 9; d++) { const s = el('span', null, String(d)); nt.appendChild(s); ns.push(s); }
        cell.appendChild(v); cell.appendChild(nt);
        cells[i] = cell; vals[i] = v; noteSpans[i] = ns;
        box.appendChild(cell);
      }
      grid.appendChild(box);
    }
    // Las celdas están en el DOM agrupadas por cajas 3x3 (por el dibujo). Para el lector de pantalla
    // se agrupan en 9 filas de verdad con aria-owns (estas filas no ocupan sitio en pantalla).
    const rowsBox = el('div', 'su-rows');
    for (let r = 0; r < 9; r++) {
      const row = el('div');
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', String(r + 1));
      row.setAttribute('aria-owns', ROWS[r].map(i => cells[i].id).join(' '));
      rowsBox.appendChild(row);
    }
    board.appendChild(rowsBox);
    // anuncios para lectores de pantalla
    const live = el('div', 'su-sr');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    let liveFlip = false;
    const say = msg => { if (!msg) return; liveFlip = !liveFlip; live.textContent = msg + (liveFlip ? ' ' : ''); };
    boardBox.appendChild(board);

    const tools = el('div', 'su-tools');
    const mkTool = (act, icon, label) => {
      const b = el('button', 'su-tool', icon + '<span class="su-tool-lbl">' + label + '</span>');
      b.type = 'button'; b.dataset.act = act; tools.appendChild(b); return b;
    };
    const btnUndo = mkTool('undo', ICON.undo, t({ en: 'Undo', es: 'Deshacer' }));
    const btnErase = mkTool('erase', ICON.erase, t({ en: 'Erase', es: 'Borrar' }));
    const btnNotes = mkTool('notes', ICON.notes, t({ en: 'Notes', es: 'Notas' }));
    const btnQuick = mkTool('quick', ICON.quick, t({ en: 'Quick', es: 'Rápido' }));

    const pad = el('div', 'su-pad');
    const keys = [], keyCount = [];
    for (let d = 1; d <= 9; d++) {
      const k = el('button', 'su-key', '<span class="su-key-n">' + d + '</span><span class="su-key-c"></span>');
      k.type = 'button'; k.dataset.d = d;
      pad.appendChild(k); keys[d] = k; keyCount[d] = k.lastChild;
    }

    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', t({ en: 'Numbers', es: 'Números' }));
    wrap.appendChild(boardBox); wrap.appendChild(tools); wrap.appendChild(pad); wrap.appendChild(live);
    root.appendChild(wrap);

    // ---------- Pintado ----------
    function renderCell(i) {
      const c = cells[i], v = values[i];
      c.classList.toggle('su-has', v > 0);
      c.classList.toggle('su-given', given[i]);
      c.classList.toggle('su-hinted', hinted[i]);
      c.classList.toggle('su-user', v > 0 && !given[i] && !hinted[i]);
      c.classList.toggle('su-wrong', v > 0 && v !== solution[i]);
      vals[i].textContent = v ? String(v) : '';
      const n = v ? 0 : notes[i], ns = noteSpans[i];
      for (let d = 1; d <= 9; d++) ns[d - 1].classList.toggle('su-on', !!(n & bit(d)));
      c.setAttribute('aria-label', cellLabel(i));
      if (isLocked(i)) c.setAttribute('aria-readonly', 'true'); else c.removeAttribute('aria-readonly');
    }
    // nombre que lee el lector de pantalla: "Fila 2, columna 5, 7, dada"
    function cellLabel(i) {
      const v = values[i];
      const pos = t({ en: `Row ${R(i) + 1}, column ${C(i) + 1}`, es: `Fila ${R(i) + 1}, columna ${C(i) + 1}` });
      let st;
      if (v) {
        if (given[i]) st = t({ en: `${v}, given`, es: `${v}, dada` });
        else if (hinted[i]) st = t({ en: `${v}, hint`, es: `${v}, pista` });
        else if (v !== solution[i]) st = t({ en: `${v}, wrong`, es: `${v}, incorrecta` });
        else st = t({ en: `${v}, yours`, es: `${v}, tuya` });
      } else if (notes[i]) {
        const ds = []; for (let d = 1; d <= 9; d++) if (notes[i] & bit(d)) ds.push(d);
        st = t({ en: 'notes ', es: 'notas ' }) + ds.join(' ');
      } else st = t({ en: 'empty', es: 'vacía' });
      return pos + ', ' + st;
    }
    function renderHL() {
      const sv = sel >= 0 ? values[sel] : 0;
      const digit = (quick && activeDigit) ? activeDigit : sv;
      board.dataset.d = digit || '';
      const sr = sel >= 0 ? R(sel) : -1, sc = sel >= 0 ? C(sel) : -1, sb = sel >= 0 ? B(sel) : -1;
      if (sel >= 0) rov = sel;
      for (let i = 0; i < 81; i++) {
        const c = cells[i];
        c.classList.toggle('su-sel', i === sel);
        c.classList.toggle('su-hl', sel >= 0 && i !== sel && (R(i) === sr || C(i) === sc || B(i) === sb));
        c.classList.toggle('su-same', !!digit && i !== sel && values[i] === digit);
        // roving tabindex: una sola celda en el orden de Tab (la seleccionada o la última)
        c.tabIndex = i === rov ? 0 : -1;
        c.setAttribute('aria-selected', i === sel ? 'true' : 'false');
      }
    }
    let rov = 0; // celda que recibe el Tab
    // mueve el foco real a la celda seleccionada. Sin "force" solo si el foco ya estaba en el tablero
    function focusSel(force) {
      if (sel < 0) return;
      const a = document.activeElement;
      if (force || (a && a !== cells[sel] && board.contains(a))) {
        try { cells[sel].focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
      }
    }
    function counts() {
      const n = new Array(10).fill(0);
      for (let i = 0; i < 81; i++) if (values[i] && isCorrect(i)) n[values[i]]++;
      return n;
    }
    let padInit = false;
    function refreshPad() {
      const n = counts();
      for (let d = 1; d <= 9; d++) {
        const left = 9 - n[d], k = keys[d];
        keyCount[d].textContent = left > 0 ? String(left) : '';
        const wasDone = k.classList.contains('su-key--done');
        k.classList.toggle('su-key--done', left === 0);
        k.setAttribute('aria-label', left > 0
          ? t({ en: `Number ${d}, ${left} left`, es: `Número ${d}, quedan ${left}` })
          : t({ en: `Number ${d}, complete`, es: `Número ${d}, completo` }));
        if (left === 0 && !wasDone && padInit) {
          retrigger(k, 'su-key--finish', 700);
          if (activeDigit === d) activeDigit = 0;
          later(() => digitDone(d), 380);
        }
        k.classList.toggle('su-key--active', quick && activeDigit === d);
        // en modo rápido el número elegido queda "pulsado"
        if (quick) k.setAttribute('aria-pressed', activeDigit === d ? 'true' : 'false'); else k.removeAttribute('aria-pressed');
      }
      padInit = true;
      pad.classList.toggle('su-pad--notes', notesMode);
      btnNotes.classList.toggle('su-tool--on', notesMode);
      btnNotes.setAttribute('aria-pressed', notesMode ? 'true' : 'false');
      btnNotes.setAttribute('aria-label', notesMode ? t({ en: 'Notes: on', es: 'Notas: activadas' }) : t({ en: 'Notes: off', es: 'Notas: desactivadas' }));
      btnQuick.classList.toggle('su-tool--on', quick);
      btnQuick.setAttribute('aria-pressed', quick ? 'true' : 'false');
      btnQuick.setAttribute('aria-label', quick ? t({ en: 'Quick mode: on', es: 'Modo rápido: activado' }) : t({ en: 'Quick mode: off', es: 'Modo rápido: desactivado' }));
    }
    function progress() {
      let f = 0;
      for (let i = 0; i < 81; i++) if (!given[i] && isCorrect(i)) f++;
      if (hud.setProgress) hud.setProgress(totalEmpty ? f / totalEmpty : 1);
    }
    function retrigger(e, cls, dur) {
      e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls);
      if (e._suT && e._suT[cls]) { clearTimeout(e._suT[cls]); timers.delete(e._suT[cls]); }
      e._suT = e._suT || {};
      e._suT[cls] = later(() => { e.classList.remove(cls); delete e._suT[cls]; }, dur);
    }
    function center(e) { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    // x de un texto flotante, sin que se salga por los lados del tablero
    function textX(x) { const r = board.getBoundingClientRect(); return Math.min(Math.max(x, r.left + 90), r.right - 90); }
    function persist() {
      if (won || !ctx.save) return;
      const h = []; for (let i = 0; i < 81; i++) if (hinted[i]) h.push(i);
      ctx.save({ p: sig, v: values.slice(), n: notes.slice(), h, m: mistakes, k: hints, u: history.slice(-HMAX), nm: notesMode ? 1 : 0 });
    }
    function pushHist(e) { history.push(e); if (history.length > HMAX) history.splice(0, history.length - HMAX); }
    function friendly(msg) {
      const [x, y] = center(board);
      F('floatText', x, y, msg, 'su-float');
      say(msg);
    }

    // ---------- Acciones ----------
    // seleccionar (toque o teclado) mueve también el foco real a la celda
    function select(i, sound = true) {
      if (i < 0 || i > 80) return;
      sel = i;
      if (sound) S('tap');
      renderHL();
      focusSel(true);
    }

    function clearPeerNotes(i, d, entry) {
      for (const j of PEERS[i]) {
        if (notes[j] & bit(d)) {
          if (entry) entry.peers.push([j, notes[j]]);
          notes[j] &= ~bit(d);
          renderCell(j);
        }
      }
    }

    function place(i, d) {
      if (won) return;
      if (isLocked(i)) { S('tap'); F('pulse', cells[i]); return; }
      if (values[i] === d) { S('tap'); return; }
      const entry = { i, pv: values[i], pn: notes[i], peers: [] };
      values[i] = d;
      if (d === solution[i]) {
        notes[i] = 0;
        clearPeerNotes(i, d, entry);
        renderCell(i);
        retrigger(cells[i], 'su-pop', 600);
        S('place');
        F('sparkle', cells[i]);
        pushHist(entry);
        refreshPad(); renderHL(); progress(); persist();
        say(t({ en: `${d}, correct`, es: `${d}, correcto` })); // si completa algo, el anuncio siguiente lo sustituye
        streak++;
        const unitsDone = checkUnits(i);
        checkWin();
        if (!won && !unitsDone) celebrateStreak(i);
      } else {
        mistakes++;
        streak = 0;
        if (hud.setMistakes) hud.setMistakes(mistakes);
        renderCell(i);
        if (ctx.fx && ctx.fx.shake) F('shake', cells[i]); else retrigger(cells[i], 'su-shake', 450);
        retrigger(cells[i], 'su-bad', 600);
        S('wrong');
        F('haptic', 40);
        for (const j of PEERS[i]) if (values[j] === d) retrigger(cells[j], 'su-conflict', 1000);
        say(t({ en: `${d} is wrong here. Mistakes: ${mistakes}`, es: `${d} no va aquí. Errores: ${mistakes}` }));
        pushHist(entry);
        refreshPad(); renderHL(); persist();
      }
    }

    function toggleNote(i, d) {
      if (won) return;
      if (isLocked(i) || values[i]) { S('tap'); F('pulse', cells[i]); return; }
      pushHist({ i, pv: values[i], pn: notes[i], peers: [] });
      notes[i] ^= bit(d);
      renderCell(i);
      const s = noteSpans[i][d - 1];
      if (notes[i] & bit(d)) retrigger(s, 'su-note-in', 300);
      S('tap');
      persist();
    }

    function input(d) {
      if (won) return;
      if (sel < 0) { S('tap'); F('pulse', board); friendly(t({ en: 'Tap a square first', es: 'Toca primero una casilla' })); return; }
      if (notesMode) toggleNote(sel, d); else place(sel, d);
    }

    function erase() {
      if (won) return;
      const i = sel;
      if (i < 0) { S('tap'); friendly(t({ en: 'Tap a square first', es: 'Toca primero una casilla' })); return; }
      if (isLocked(i)) { S('tap'); F('pulse', cells[i]); return; }
      if (!values[i] && !notes[i]) { S('tap'); return; }
      pushHist({ i, pv: values[i], pn: notes[i], peers: [] });
      if (values[i]) values[i] = 0; else notes[i] = 0;
      renderCell(i);
      retrigger(cells[i], 'su-erased', 400);
      S('erase');
      refreshPad(); renderHL(); progress(); persist();
    }

    function undo() {
      if (won) return;
      const e = history.pop();
      if (!e) { S('tap'); F('pulse', btnUndo); return; }
      if (!hinted[e.i]) { values[e.i] = given[e.i] ? puzzle[e.i] : e.pv; notes[e.i] = e.pn; }
      for (const [j, m] of e.peers || []) notes[j] = m;
      renderCell(e.i);
      for (const [j] of e.peers || []) renderCell(j);
      sel = e.i;
      retrigger(cells[e.i], 'su-undo', 500);
      S('whoosh');
      refreshPad(); renderHL(); progress(); persist();
      focusSel(false);
      say(t({ en: 'Undone. ', es: 'Deshecho. ' }) + cellLabel(e.i));
    }

    function toggleNotes() {
      notesMode = !notesMode;
      S('pop');
      F('pulse', btnNotes);
      refreshPad(); persist();
      say(btnNotes.getAttribute('aria-label'));
    }

    function toggleQuick() {
      quick = !quick;
      activeDigit = 0;
      S('pop');
      refreshPad(); renderHL();
      if (quick) friendly(t({ en: 'Pick a number, then tap squares', es: 'Elige un número y toca casillas' }));
      else say(btnQuick.getAttribute('aria-label'));
    }

    function onKey(d) {
      if (won) return;
      if (quick) {
        if (keys[d].classList.contains('su-key--done') && !notesMode) { S('tap'); return; }
        activeDigit = activeDigit === d ? 0 : d;
        S('select', d - 1);
        refreshPad(); renderHL();
        return;
      }
      input(d);
    }

    function checkUnits(i) {
      const units = [
        { cells: ROWS[R(i)], name: t({ en: 'Row complete!', es: '¡Fila completa!' }), dist: j => Math.abs(C(j) - C(i)) },
        { cells: COLS[C(i)], name: t({ en: 'Column complete!', es: '¡Columna completa!' }), dist: j => Math.abs(R(j) - R(i)) },
        { cells: BOXES[B(i)], name: t({ en: 'Box complete!', es: '¡Caja completa!' }), dist: j => Math.abs(R(j) - R(i)) + Math.abs(C(j) - C(i)) },
      ].filter(u => u.cells.every(j => values[j] === solution[j]));
      if (!units.length) return false;
      if (won || isSolved()) return true; // la ola final ya lo celebra todo
      if (!reducedMotion()) { // con menos movimiento: sin onda, solo sonido
        for (const u of units) {
          for (const j of u.cells) {
            const delay = u.dist(j) * 60;
            cells[j].style.setProperty('--su-d', delay + 'ms');
            retrigger(cells[j], 'su-glow', delay + 800);
          }
        }
      }
      S('unit');
      if (units.length > 1) S('combo', units.length);
      const [x, y] = center(cells[i]);
      F('burst', x, y, { count: 14 + units.length * 8 });
      const msg = units.length > 1 ? t({ en: 'Combo ×' + units.length + '!', es: '¡Combo ×' + units.length + '!' }) : units[0].name;
      F('floatText', textX(x), y - 10, msg, 'su-float');
      say(units.map(u => u.name).join(' '));
      F('haptic', [12, 30, 12]);
      return true;
    }

    // Los nueve de un número colocados: brillan todos a la vez y la tecla se apaga
    function digitDone(d) {
      if (won || isSolved()) return;
      const list = [];
      for (let i = 0; i < 81; i++) if (values[i] === d) list.push(i);
      if (list.length < 9) return;
      if (!reducedMotion()) list.forEach((j, n) => { cells[j].style.setProperty('--su-d', n * 55 + 'ms'); retrigger(cells[j], 'su-digit', n * 55 + 900); });
      say(t({ en: 'All ' + d + 's done!', es: '¡Todos los ' + d + ' puestos!' }));
      later(() => {
        S('unit');
        const [x, y] = center(keys[d]);
        F('burst', x, y, { count: 16, spread: 5 });
        F('floatText', textX(x), y - 40, t({ en: 'All ' + d + 's done!', es: '¡Todos los ' + d + '!' }), 'su-float');
      }, 120);
    }

    // Racha de aciertos seguidos sin fallo
    function celebrateStreak(i) {
      if (streak < 3) return;
      if (!(streak <= 5 || streak % 5 === 0)) return;
      const [x, y] = center(cells[i]);
      S('combo', Math.min(streak - 1, 6));
      F('floatText', textX(x), y - 14, t({ en: 'Streak ×' + streak + '!', es: '¡Racha ×' + streak + '!' }), 'su-float');
      if (streak % 5 === 0) F('burst', x, y, { count: 12, spread: 4 });
    }

    function isSolved() { for (let i = 0; i < 81; i++) if (values[i] !== solution[i]) return false; return true; }

    function checkWin() {
      if (won) return;
      if (!isSolved()) return;
      won = true;
      sel = -1; activeDigit = 0;
      say(t({ en: 'Sudoku solved!', es: '¡Sudoku resuelto!' }));
      if (reducedMotion()) {
        // menos movimiento: sin ola diagonal; mismo sonido final y misma victoria, antes
        later(() => {
          renderHL();
          S('found');
          later(() => { if (ctx.win) ctx.win({ mistakes, hints }); }, 700);
        }, 450);
        return;
      }
      later(() => {
        renderHL();
        for (let i = 0; i < 81; i++) {
          const delay = (R(i) + C(i)) * 45;
          cells[i].style.setProperty('--su-d', delay + 'ms');
          retrigger(cells[i], 'su-win', delay + 1000);
        }
        for (let d = 0; d <= 16; d += 2) later(() => S('select', d / 2), d * 45);
        later(() => {
          const [x, y] = center(board);
          F('burst', x, y, { count: 40, spread: 1.6 });
          S('found');
        }, 16 * 45 + 300);
        later(() => { if (ctx.win) ctx.win({ mistakes, hints }); }, 16 * 45 + 1000);
      }, 450);
    }

    function hint() {
      if (won) return false;
      let target = -1;
      if (sel >= 0 && !isLocked(sel)) target = sel;
      else {
        let best = Infinity;
        for (let i = 0; i < 81; i++) {
          if (isLocked(i)) continue;
          let used = 0;
          for (const j of PEERS[i]) if (values[j] && isCorrect(j)) used |= bit(values[j]);
          let n = 0; for (let d = 1; d <= 9; d++) if (!(used & bit(d))) n++;
          // desempate: preferir cerca de la selección
          const score = n * 100 + (sel >= 0 ? Math.abs(R(i) - R(sel)) + Math.abs(C(i) - C(sel)) : 0);
          if (score < best) { best = score; target = i; }
        }
      }
      if (target < 0) return false;
      const d = solution[target];
      values[target] = d; hinted[target] = true; notes[target] = 0;
      clearPeerNotes(target, d, null);
      hints++;
      sel = target;
      renderCell(target);
      retrigger(cells[target], 'su-hint-anim', 1200);
      S('whoosh');
      later(() => {
        S('place');
        const [x, y] = center(cells[target]);
        F('burst', x, y, { count: 14, colors: ['#7B6CF6', '#B6ACFF', '#F2B84B'] });
        F('sparkle', cells[target]);
      }, 330);
      refreshPad(); renderHL(); progress(); persist();
      focusSel(false);
      say(t({ en: 'Hint: ', es: 'Pista: ' }) + cellLabel(target));
      later(() => { checkUnits(target); checkWin(); }, 420);
      return true;
    }

    // ---------- Eventos ----------
    let lastDown = 0;
    // TalkBack y otros lectores activan con un "click" sin pointerdown: se trata como un toque
    function onBoardClick(e) { if (Date.now() - lastDown < 700) return; onBoardDown(e); }
    function onBoardDown(e) {
      const cell = e.target.closest && e.target.closest('.su-cell');
      if (!cell || won) return;
      if (e.type === 'pointerdown') lastDown = Date.now();
      if (e.cancelable && e.type === 'pointerdown') e.preventDefault();
      const i = +cell.dataset.i;
      if (quick && activeDigit && !isLocked(i)) { select(i, false); input(activeDigit); }
      else select(i);
    }
    function onTools(e) {
      const b = e.target.closest('.su-tool'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'undo') undo(); else if (a === 'erase') erase(); else if (a === 'notes') toggleNotes(); else if (a === 'quick') toggleQuick();
    }
    function onPad(e) {
      const k = e.target.closest('.su-key'); if (!k) return;
      onKey(+k.dataset.d);
    }
    board.addEventListener('pointerdown', onBoardDown);
    board.addEventListener('click', onBoardClick);
    tools.addEventListener('click', onTools);
    pad.addEventListener('click', onPad);

    // Tamaño del tablero: cuadrado, lo más grande posible
    function fit() {
      const w = boardBox.clientWidth;
      let h = boardBox.clientHeight;
      let size;
      if (h < 140) { size = w; boardBox.style.flex = 'none'; boardBox.style.height = size + 'px'; }
      else size = Math.min(w, h);
      size = Math.max(200, Math.floor(size));
      wrap.style.setProperty('--su-lift', Math.max(0, Math.floor((boardBox.clientHeight - size) / 2)) + 'px');
      board.style.width = size + 'px';
      board.style.height = size + 'px';
      board.style.setProperty('--su-cell', ((size - 22) / 9).toFixed(1) + 'px');
    }
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => fit()); ro.observe(boardBox); }
    else window.addEventListener('resize', fit);

    // Primer pintado
    for (let i = 0; i < 81; i++) renderCell(i);
    refreshPad(); renderHL(); progress();
    if (hud.setMistakes) hud.setMistakes(mistakes);
    fit();
    requestAnimationFrame(fit);
    // partida guardada ya resuelta (se cerró la app durante la animación final): se cierra ya
    if (isSolved()) checkWin();

    return {
      hint,
      keydown(e) {
        if (won || e.altKey) return false;
        // con un diálogo abierto encima, las teclas son suyas
        if (document.querySelector('.modal-back')) return false;
        const k = e.key;
        let handled = true;
        // Enter/Espacio sobre una celda = tocarla (en modo rápido pone el número elegido)
        const onCell = e.target && e.target.closest && e.target.closest('.su-cell');
        if ((k === 'Enter' || k === ' ') && onCell && !e.ctrlKey && !e.metaKey) {
          const i = +onCell.dataset.i;
          if (quick && activeDigit && !isLocked(i)) { select(i, false); input(activeDigit); } else select(i);
          if (e.preventDefault) e.preventDefault();
          return true;
        }
        if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z')) undo();
        else if (e.ctrlKey || e.metaKey) handled = false;
        else if (k && k.startsWith('Arrow')) {
          if (sel < 0) select(40);
          else {
            let r = R(sel), c = C(sel);
            if (k === 'ArrowUp') r = (r + 8) % 9; else if (k === 'ArrowDown') r = (r + 1) % 9;
            else if (k === 'ArrowLeft') c = (c + 8) % 9; else if (k === 'ArrowRight') c = (c + 1) % 9;
            select(r * 9 + c);
          }
        }
        else if (/^[1-9]$/.test(k)) input(+k);
        else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
        else if (k === 'n' || k === 'N') toggleNotes();
        else handled = false;
        if (handled && e.preventDefault) e.preventDefault();
        return handled;
      },
      resize: fit,
      destroy() {
        board.removeEventListener('pointerdown', onBoardDown); board.removeEventListener('click', onBoardClick);
        tools.removeEventListener('click', onTools);
        pad.removeEventListener('click', onPad);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', fit);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        root.innerHTML = '';
      },
    };
  },
};
