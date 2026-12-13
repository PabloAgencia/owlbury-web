import {mulberry32,shuffle} from './rng.js';
// quita acentos pero conserva la Ñ
export function clean(w){return w.toUpperCase().replace(/Ñ/g,'\u0001').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\u0001/g,'Ñ').replace(/[^A-ZÑ]/g,'')}
const ALL8=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
export const WS_DIRS={easy:[[0,1],[1,0]],medium:[[0,1],[1,0],[1,1]],hard:ALL8};
// Letras de relleno con la frecuencia real de cada idioma: la sopa parece "natural" y la Ñ no delata palabras.
const FREQ={
  en:{E:12,T:9,A:8,O:8,I:7,N:7,S:6,H:6,R:6,D:4,L:4,C:3,U:3,M:3,W:2,F:2,G:2,Y:2,P:2,B:1.5,V:1,K:1,J:.3,X:.3,Q:.2,Z:.2},
  es:{E:13,A:12,O:9,S:8,R:7,N:7,I:6,D:5,L:5,C:5,T:5,U:4,M:3,P:3,B:2,G:1,V:1,Y:1,Q:1,H:1,F:1,Z:.5,J:.5,Ñ:.4,X:.2,K:.1,W:.1}};
function letterPicker(lang,rnd){const f=FREQ[lang]||FREQ.en,ks=Object.keys(f),acc=[];let s=0;for(const k of ks){s+=f[k];acc.push(s)}return()=>{const x=rnd()*s;for(let i=0;i<acc.length;i++)if(x<acc[i])return ks[i];return ks[ks.length-1]}}
const rev=s=>[...s].reverse().join('');

// opts: {size,words,level:'easy|medium|hard',seed,lang,max}
// Devuelve {size, grid:[[letra]], words:[{word,show,r,c,dr,dc}]} (palabras en orden alfabético).
function build({size=12,words,level='easy',seed=1,lang='en',max=10}){
  const rnd=mulberry32(seed*104729+7);const dirs=WS_DIRS[level]||WS_DIRS.easy;
  // candidatas: sin repetidas y sin que una contenga a otra (si no, "PAN" aparecería dentro de "PANDEPUEBLO")
  const pool=shuffle(words.map(w=>({show:String(w).trim(),w:clean(String(w))})).filter(o=>o.w.length>=3&&o.w.length<=size),rnd);
  const g=Array.from({length:size},()=>Array(size).fill(''));
  const placed=[],taken=[];
  const clash=o=>taken.some(t=>t.includes(o.w)||o.w.includes(t)||t.includes(rev(o.w))||o.w.includes(rev(t)));
  function fits(o,r,c,dr,dc){const er=r+dr*(o.w.length-1),ec=c+dc*(o.w.length-1);if(er<0||er>=size||ec<0||ec>=size)return false;for(let k=0;k<o.w.length;k++){const x=g[r+dr*k][c+dc*k];if(x&&x!==o.w[k])return false}return true}
  function put(o,r,c,dr,dc){for(let k=0;k<o.w.length;k++)g[r+dr*k][c+dc*k]=o.w[k];placed.push({word:o.w,show:o.show,r,c,dr,dc})}
  function tryPlace(o){
    for(let t=0;t<300;t++){const [dr,dc]=dirs[Math.floor(rnd()*dirs.length)];const r=Math.floor(rnd()*size),c=Math.floor(rnd()*size);if(fits(o,r,c,dr,dc)){put(o,r,c,dr,dc);return true}}
    // reserva: recorrer todas las posiciones (en orden barajado) antes de rendirse
    const all=[];for(const d of dirs)for(let r=0;r<size;r++)for(let c=0;c<size;c++)all.push([r,c,d[0],d[1]]);
    for(const [r,c,dr,dc] of shuffle(all,rnd))if(fits(o,r,c,dr,dc)){put(o,r,c,dr,dc);return true}
    return false;
  }
  // primero las elegidas (de larga a corta); si alguna no cabe, se prueban otras del montón hasta llegar a `max`
  const first=[];let pi=0;
  while(first.length<max&&pi<pool.length){const o=pool[pi++];if(clash(o)||first.some(f=>f.w.includes(o.w)||o.w.includes(f.w)||f.w.includes(rev(o.w))||o.w.includes(rev(f.w))))continue;first.push(o)}
  first.sort((a,b)=>b.w.length-a.w.length);
  for(const o of first)if(tryPlace(o))taken.push(o.w);
  while(placed.length<max&&pi<pool.length){const o=pool[pi++];if(clash(o))continue;if(tryPlace(o))taken.push(o.w)}

  // relleno
  const fixed=g.map(row=>row.map(x=>!!x));const pickL=letterPicker(lang,rnd);
  for(let r=0;r<size;r++)for(let c=0;c<size;c++)if(!g[r][c])g[r][c]=pickL();
  // evitar que una palabra aparezca dos veces por casualidad: se cambian las letras de relleno de la copia sobrante
  for(let pass=0;pass<30;pass++){
    let changed=false;
    for(const p of placed){const L=p.word.length;
      for(let r=0;r<size;r++)for(let c=0;c<size;c++)for(const [dr,dc] of ALL8){
        if(r===p.r&&c===p.c&&dr===p.dr&&dc===p.dc)continue;
        const er=r+dr*(L-1),ec=c+dc*(L-1);if(er<0||er>=size||ec<0||ec>=size)continue;
        let k=0;for(;k<L;k++)if(g[r+dr*k][c+dc*k]!==p.word[k])break;if(k<L)continue;
        const free=[];for(k=0;k<L;k++)if(!fixed[r+dr*k][c+dc*k])free.push([r+dr*k,c+dc*k]);
        if(!free.length)continue;
        const [fr,fc]=free[Math.floor(rnd()*free.length)];let nl=pickL();for(let s=0;s<8&&nl===g[fr][fc];s++)nl=pickL();g[fr][fc]=nl;changed=true;
      }
    }
    if(!changed)break;
  }
  placed.sort((a,b)=>a.show.localeCompare(b.show,lang));
  return {size,grid:g,words:placed};
}

// Cuántas veces aparece una palabra en el tablero (8 direcciones; una ruta y su inversa cuentan como una).
export function countOccurrences(grid,word){
  const N=grid.length,L=word.length,seen=new Set();
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)for(const [dr,dc] of ALL8){
    const er=r+dr*(L-1),ec=c+dc*(L-1);if(er<0||er>=N||ec<0||ec>=N)continue;
    let k=0;for(;k<L;k++)if(grid[r+dr*k][c+dc*k]!==word[k])break;if(k<L)continue;
    const a=r+','+c,b=er+','+ec;seen.add(a<b?a+'|'+b:b+'|'+a);
  }
  return seen.size;
}
// Una sopa es válida si cada palabra objetivo sale exactamente una vez.
export function isValidWordSearch(P){return P.words.every(w=>countOccurrences(P.grid,w.word)===1)}

// Genera la sopa y la valida. El primer intento es el de siempre (las sopas buenas no cambian);
// si alguna palabra sale repetida o faltan palabras, se reintenta con otra semilla y, si hace falta, con tablero mayor.
export function generateWordSearch(opts){
  const max=opts.max??10,base=opts.seed??1;let size=opts.size??12,best=null;
  for(let attempt=0;attempt<40;attempt++){
    if(attempt>0&&attempt%10===0&&size<15)size++;
    const P=build({...opts,size,seed:attempt?base+attempt*7919:base});
    if(!isValidWordSearch(P))continue;
    if(P.words.length>=max)return P;
    if(!best||P.words.length>best.words.length)best=P;
  }
  if(best)return best; // el tema no da para más palabras: sopa válida con las que caben
  // último recurso (no debería pasar): quitar las palabras repetidas para no devolver nunca una sopa incorrecta
  const P=build({...opts,size,seed:base});P.words=P.words.filter(w=>countOccurrences(P.grid,w.word)===1);return P;
}
