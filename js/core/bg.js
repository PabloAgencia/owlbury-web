// Fondo vivo: degradado nocturno + luciérnagas doradas. Si existe arte (assets/*.png) lo pone debajo.
const ART = {};
// optimista: una imagen pedida cuenta como disponible salvo que haya fallado (si falla, se usa el dibujo vectorial)
const KNOWN = new Set();
export function hasArt(name) { return !FAILED[name] && (ART[name] || KNOWN.has(name)); }
const FAILED = {};
export function preloadArt(names) {
  names.forEach(n => KNOWN.add(n));
  return Promise.all(names.map(n => new Promise(res => { const i = new Image(); i.onload = () => { ART[n] = i.src; res(); }; i.onerror = () => { FAILED[n] = true; res(); }; i.src = `assets/${n}`; })));
}
export function makeBg(art, dim = false) {
  const bg = document.createElement('div'); bg.className = 'bg' + (dim ? ' dim' : '');
  // si la imagen aún no terminó de precargar, se pide igual (no se espera a todas para arrancar)
  if (art && !FAILED[art]) { bg.classList.add('has-art'); bg.style.backgroundImage = `url(${ART[art] || 'assets/' + art})`; }
  const cv = document.createElement('canvas'); bg.appendChild(cv);
  const c = cv.getContext('2d'); let w, h, raf, flies = [];
  const rs = () => { const r = bg.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); };
  for (let i = 0; i < 26; i++) flies.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, p: Math.random() * 7, s: 0.2 + Math.random() * 0.5, a: Math.random() * 7 });
  // movimiento reducido: se pinta una vez y no se anima; al salir de la pantalla se limpia todo
  const still = () => document.documentElement.dataset.motion === 'off';
  const stop = () => { cancelAnimationFrame(raf); raf = 0; removeEventListener('resize', onRs); };
  const onRs = () => { rs(); if (!raf && bg.isConnected) raf = requestAnimationFrame(tick); };
  const tick = (tm) => {
    raf = 0;
    if (!bg.isConnected) { if (bg._started) stop(); else raf = requestAnimationFrame(tick); return; }
    bg._started = true;
    if (!w) rs();
    c.clearRect(0, 0, w, h);
    for (const f of flies) {
      f.a += 0.004 * f.s; f.x += Math.cos(f.a) * 0.0004; f.y -= 0.00025 * f.s; if (f.y < -0.05) { f.y = 1.05; f.x = Math.random(); }
      const glow = 0.45 + 0.55 * Math.sin(tm / 700 * f.s + f.p);
      const x = f.x * w, y = f.y * h, g = c.createRadialGradient(x, y, 0, x, y, f.r * 7);
      g.addColorStop(0, `rgba(255,226,140,${0.9 * glow})`); g.addColorStop(0.25, `rgba(255,200,90,${0.35 * glow})`); g.addColorStop(1, 'rgba(255,200,90,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, f.r * 7, 0, 7); c.fill();
    }
    if (!still()) raf = requestAnimationFrame(tick);
  };
  addEventListener('resize', onRs); raf = requestAnimationFrame(tick);
  return bg;
}
