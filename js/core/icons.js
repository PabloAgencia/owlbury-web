// Iconos SVG dibujados a mano (sin dependencias).
const s = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const line = (d, w = 2.6) => s('0 0 24 24', `<g fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);

export const icons = {
  coin: s('0 0 32 32', `<defs><radialGradient id="cg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#F7C548"/><stop offset="1" stop-color="#C9861A"/></radialGradient></defs><circle cx="16" cy="16" r="14" fill="#9b5d0c"/><circle cx="16" cy="15" r="13.5" fill="url(#cg)"/><circle cx="16" cy="15" r="9.5" fill="none" stroke="#b9770f" stroke-width="1.6" opacity=".7"/><path d="M16 9.5l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" fill="#fff3c0" stroke="#b9770f" stroke-width=".8"/>`),
  flame: s('0 0 32 32', `<defs><linearGradient id="fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a2a"/><stop offset=".6" stop-color="#ffa62b"/><stop offset="1" stop-color="#ffe17a"/></linearGradient></defs><path d="M16 2c1.5 5 7 8 7 15.5A7.5 7.5 0 0 1 16 30a7.5 7.5 0 0 1-7.5-7.5c0-4 2-6 3.5-7.5 0 3 1.2 4.5 2.6 4.5C13 14 14 8 16 2z" fill="url(#fg)"/><path d="M16 17c2 2.5 4 4 4 6.8a4 4 0 0 1-8 0c0-2.3 1.6-3.6 2.4-4.6.3 1.4.9 2 1.6 2-.5-1.4-.6-2.6 0-4.2z" fill="#fff4b8"/>`),
  flameOff: s('0 0 32 32', `<path d="M16 2c1.5 5 7 8 7 15.5A7.5 7.5 0 0 1 16 30a7.5 7.5 0 0 1-7.5-7.5c0-4 2-6 3.5-7.5 0 3 1.2 4.5 2.6 4.5C13 14 14 8 16 2z" fill="#56638a"/>`),
  star: s('0 0 32 32', `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".55" stop-color="#F7C548"/><stop offset="1" stop-color="#E08E14"/></linearGradient></defs><path d="M16 2.5l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L16 23.5l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="url(#sg)" stroke="#a7620a" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 12.5l3-1 2-5" fill="none" stroke="#fffbe6" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`),
  starOff: s('0 0 32 32', `<path d="M16 2.5l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L16 23.5l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#2a3760" stroke="#43517f" stroke-width="1.4" stroke-linejoin="round"/>`),
  back: line('<path d="M15 5l-7 7 7 7"/>', 3),
  close: line('<path d="M6 6l12 12M18 6L6 18"/>', 3),
  chevron: line('<path d="M9 5l7 7-7 7"/>', 3.2),
  gear: line('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>'),
  home: line('<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>'),
  trophy: line('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5a3.5 3.5 0 0 0 4 4M16 6h3.5a3.5 3.5 0 0 1-4 4"/><path d="M12 13v4M8.5 20h7M10 17h4"/>'),
  calendar: line('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>'),
  chart: line('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  bulb: s('0 0 32 32', `<path d="M16 3a9 9 0 0 0-5.4 16.2c1 .8 1.6 1.8 1.6 3V24h7.6v-1.8c0-1.2.6-2.2 1.6-3A9 9 0 0 0 16 3z" fill="#fff3b0" stroke="#fff" stroke-width="1.5"/><path d="M12.5 27h7M13.5 30h5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M13 13.5a3.5 3.5 0 0 1 3-3.4" stroke="#e0a526" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  pause: line('<path d="M9 5v14M15 5v14"/>', 3.2),
  lock: s('0 0 24 24', `<rect x="4.5" y="10.5" width="15" height="11" rx="3" fill="#c9d0e6"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="#c9d0e6" stroke-width="2.6"/><circle cx="12" cy="16" r="1.8" fill="#2b3a63"/>`),
  check: line('<path d="M5 12.5l4.5 4.5L19 7"/>', 3.4),
  play: s('0 0 24 24', `<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>`),
  sound: line('<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>'),
  music: line('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  vibrate: line('<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4.5 8v8M19.5 8v8M2 10v4M22 10v4"/>'),
  text: line('<path d="M4 19l5-14 5 14M5.8 14h6.4M15 19l3-8 3 8M15.8 17h4.4"/>'),
  globe: line('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'),
  chest: s('0 0 64 64', `<defs><linearGradient id="cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c46a2c"/><stop offset="1" stop-color="#7a3a12"/></linearGradient><linearGradient id="cgd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#d98f16"/></linearGradient></defs><rect x="8" y="28" width="48" height="28" rx="4" fill="url(#cw)"/><path d="M8 30c0-12 10-20 24-20s24 8 24 20z" fill="url(#cw)"/><path d="M8 28h48v6H8z" fill="url(#cgd)"/><rect x="27" y="26" width="10" height="14" rx="2" fill="url(#cgd)" stroke="#8a4d06" stroke-width="1.5"/><circle cx="32" cy="32" r="2" fill="#5a2e00"/><path d="M14 13l3 5M50 13l-3 5M32 2v6" stroke="#ffe17a" stroke-width="2.5" stroke-linecap="round"/><path d="M12 56V30M52 56V30" stroke="url(#cgd)" stroke-width="3"/>`),
  flagES: s('0 0 72 52', `<rect width="72" height="52" fill="#c60b1e"/><rect y="13" width="72" height="26" fill="#ffc400"/><rect x="16" y="20" width="9" height="12" rx="2" fill="#c60b1e" opacity=".55"/>`),
  flagEN: s('0 0 72 52', `<rect width="72" height="52" fill="#012169"/><path d="M0 0l72 52M72 0L0 52" stroke="#fff" stroke-width="10"/><path d="M0 0l72 52M72 0L0 52" stroke="#C8102E" stroke-width="4"/><path d="M36 0v52M0 26h72" stroke="#fff" stroke-width="16"/><path d="M36 0v52M0 26h72" stroke="#C8102E" stroke-width="9"/>`),
};

// Owlby (versión vectorial hasta que llegue el arte): mood = happy | cheer | think | wow | sleep
export function owl(mood = 'happy', size = 120, cls = 'idle') {
  const eyes = mood === 'sleep' ? `<path d="M37 56q8 6 16 0M67 56q8 6 16 0" stroke="#3b2414" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : mood === 'cheer' ? `<path d="M37 58q8-9 16 0M67 58q8-9 16 0" stroke="#3b2414" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<g><circle cx="45" cy="56" r="${mood === 'wow' ? 11 : 10}" fill="#2a1a10"/><circle cx="75" cy="56" r="${mood === 'wow' ? 11 : 10}" fill="#2a1a10"/>
       <circle cx="48.5" cy="52" r="4" fill="#fff"/><circle cx="78.5" cy="52" r="4" fill="#fff"/><circle cx="42" cy="60" r="1.8" fill="#fff" opacity=".7"/><circle cx="72" cy="60" r="1.8" fill="#fff" opacity=".7"/>
       <g class="lid"><ellipse cx="45" cy="56" rx="12.5" ry="12.5" fill="#e9b97c"/><ellipse cx="75" cy="56" rx="12.5" ry="12.5" fill="#e9b97c"/></g></g>`;
  const beak = mood === 'wow' ? `<ellipse cx="60" cy="72" rx="5" ry="6" fill="#7a3a12"/><path d="M54 67h12l-6 4z" fill="#F2A71B"/>` : `<path d="M54 66h12l-6 9z" fill="#F2A71B" stroke="#c97c0a" stroke-width="1.2" stroke-linejoin="round"/>`;
  const wings = mood === 'cheer' ? `<path d="M22 70q-16-14-10-34 10 10 16 26z" fill="#9c6233"/><path d="M98 70q16-14 10-34-10 10-16 26z" fill="#9c6233"/>`
    : mood === 'think' ? `<path d="M22 74q-8 14 4 30 6-14 2-28z" fill="#9c6233"/><path d="M96 80q-8 2-18-6 6 14 18 12z" fill="#9c6233"/>`
    : `<path d="M22 72q-8 14 2 32 8-14 4-30z" fill="#9c6233"/><path d="M98 72q8 14-2 32-8-14-4-30z" fill="#9c6233"/>`;
  return `<svg class="owl ${cls}" width="${size}" height="${size * 1.05}" viewBox="0 0 120 126" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="ob" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#d79a5e"/><stop offset=".7" stop-color="#b47640"/><stop offset="1" stop-color="#8a5326"/></radialGradient>
  <radialGradient id="of" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fff6e4"/><stop offset="1" stop-color="#f1d3a6"/></radialGradient></defs>
  <ellipse cx="60" cy="121" rx="30" ry="4.5" fill="#000" opacity=".25"/>
  <path d="M30 34l-6-20 18 12zM90 34l6-20-18 12z" fill="#8a5326"/>
  ${wings}
  <ellipse cx="60" cy="72" rx="40" ry="46" fill="url(#ob)"/>
  <ellipse cx="60" cy="92" rx="25" ry="24" fill="#f3dcb4"/>
  <path d="M48 86q4 3 8 0M60 94q4 3 8 0M50 100q4 3 8 0M64 82q4 3 8 0" stroke="#d8b47f" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M60 30c-22 0-34 12-34 27s12 23 34 23 34-8 34-23-12-27-34-27z" fill="url(#of)"/>
  ${eyes}
  <g fill="none" stroke="#D9A22B" stroke-width="3"><circle cx="45" cy="56" r="14"/><circle cx="75" cy="56" r="14"/><path d="M59 55q1-2 2 0"/></g>
  ${beak}
  <path d="M48 116h8M64 116h8" stroke="#F2A71B" stroke-width="5" stroke-linecap="round"/>
  ${mood === 'sleep' ? '<path d="M30 28q30-30 60 0l-6 4q-24-16-48 0z" fill="#7B6CF6"/><circle cx="92" cy="24" r="5" fill="#fff"/>' : ''}
  ${mood === 'cheer' ? '<g fill="#FFE17A"><path d="M14 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M104 18l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/></g>' : ''}
</svg>`;
}
