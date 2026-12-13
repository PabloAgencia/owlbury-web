// Arranque de la app
import { store } from './core/store.js';
import { unlockAudio } from './core/audio.js';
import { initFx } from './core/fx.js';
import { initUI, resetTo, currentScreen, initBackHandling } from './core/ui.js';
import { preloadArt } from './core/bg.js';
import './screens/main.js';
import './screens/select.js';
import './screens/play.js';

const app = document.getElementById('app');
document.documentElement.style.setProperty('--ts', store.state.settings.textScale);
document.documentElement.lang = store.state.lang || 'en';
initUI(app); initFx(app);
// si el móvil no deja guardar (memoria llena, modo privado), se avisa en vez de perder progreso en silencio
let warned = 0;
store.onSaveError(() => { if (Date.now() - warned < 60000) return; warned = Date.now(); import('./core/ui.js').then(({ toast, t }) => toast(t({ en: '⚠️ Progress could not be saved on this device (storage full?)', es: '⚠️ No se pudo guardar el progreso en este dispositivo (¿memoria llena?)' }))); });
addEventListener('pointerdown', unlockAudio, { once: true });
// arranque rápido: solo se espera el arte de la portada (máx. 2,5 s); el resto se carga por detrás
const ART_ALL = ['fondo_inicio.webp', 'fondo_mapa.webp', 'tarjeta_sopa.webp', 'tarjeta_sudoku.webp', 'tarjeta_cripto.webp', 'owlby_happy.webp', 'owlby_cheer.webp', 'owlby_think.webp', 'owlby_wow.webp', 'owlby_sleep.webp', 'owlby_trophy.webp'];
await Promise.race([preloadArt(['fondo_inicio.webp', 'owlby_happy.webp']), new Promise(r => setTimeout(r, 2500))]);
preloadArt(ART_ALL);
resetTo('splash');
initBackHandling();
// Service Worker solo en la web (no en Android nativo con Capacitor, que ya lleva todo dentro, ni en local)
const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if ('serviceWorker' in navigator && !isNative && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW', err));
// versión nueva instalada mientras la app estaba abierta: se recarga, pero nunca en mitad de una partida
// (así no se mezclan archivos viejos y nuevos)
if ('serviceWorker' in navigator && !isNative) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // primera instalación: no hace falta recargar
    const tryReload = () => { const cur = currentScreen(); if (!cur || cur.route.name !== 'play') location.reload(); else setTimeout(tryReload, 2000); };
    tryReload();
  });
}
