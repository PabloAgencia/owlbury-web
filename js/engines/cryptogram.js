import {mulberry32,shuffle} from './rng.js';
const AL='ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
// Mayúsculas y sin tildes (Á->A, Ü->U), pero la Ñ se conserva como letra propia.
export const strip=s=>s.toUpperCase().replace(/Ñ/g,'\u0001').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\u0001/g,'Ñ');
// Devuelve {text (sin tildes), display (original), author, map letra->símbolo, used: letras que aparecen, lang}
export function generateCryptogram(quote,seed,lang='en'){
  const rnd=mulberry32(seed*31337+5);const alpha=(lang==='es'?AL:AL.replace('Ñ','')).split('');
  const text=strip(quote.text);const used=[...new Set(text.split('').filter(c=>alpha.includes(c)))];
  const map={};const set=arr=>alpha.forEach((l,i)=>map[l]=arr[i]);
  set(shuffle(alpha,rnd));
  // evitar letras que se cifran a sí mismas
  for(let t=0;t<50&&used.some(l=>map[l]===l);t++)set(shuffle(alpha,rnd));
  // red de seguridad determinista: intercambiar cada punto fijo con la letra siguiente
  for(let i=0;i<alpha.length;i++){const l=alpha[i];if(map[l]!==l||!used.includes(l))continue;
    const o=alpha[(i+1)%alpha.length];const tmp=map[l];map[l]=map[o];map[o]=tmp;}
  return {text,display:quote.text,author:quote.author||'',map,used,lang};
}
