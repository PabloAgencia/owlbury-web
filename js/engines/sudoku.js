import {mulberry32,shuffle} from './rng.js';
// Cuenta soluciones (se detiene en `limit`). grid: array de 81.
function candidates(g,i){const r=(i/9|0),c=i%9;let used=0;for(let k=0;k<9;k++){used|=1<<g[r*9+k];used|=1<<g[k*9+c]}const br=r-r%3,bc=c-c%3;for(let a=0;a<3;a++)for(let b=0;b<3;b++)used|=1<<g[(br+a)*9+bc+b];const out=[];for(let v=1;v<=9;v++)if(!(used&1<<v))out.push(v);return out}
export function countSolutions(grid,limit=2){const g=grid.slice();let n=0;(function go(){if(n>=limit)return;let best=-1,bc=null;for(let i=0;i<81;i++)if(!g[i]){const c=candidates(g,i);if(!c.length)return;if(!bc||c.length<bc.length){best=i;bc=c;if(c.length===1)break}}if(best<0){n++;return}for(const v of bc){g[best]=v;go();if(n>=limit)break}g[best]=0})();return n}
function fullGrid(rnd){const g=new Array(81).fill(0);(function fill(i){if(i===81)return true;const c=shuffle(candidates(g,i),rnd);for(const v of c){g[i]=v;if(fill(i+1))return true}g[i]=0;return false})(0);return g}
const CLUES={facil:[40,45],medio:[32,36],dificil:[26,30],experto:[22,25]};
// Devuelve {puzzle:[81], solution:[81]} con solución única. level: facil|medio|dificil|experto
export function generateSudoku(seed,level='facil'){
  const rnd=mulberry32(seed*7919+13);const sol=fullGrid(rnd);const p=sol.slice();
  const [lo,hi]=CLUES[level]||CLUES.facil;const target=lo+Math.floor(rnd()*(hi-lo+1));
  let clues=81;for(const i of shuffle([...Array(81).keys()],rnd)){if(clues<=target)break;const v=p[i];p[i]=0;if(countSolutions(p,2)!==1)p[i]=v;else clues--}
  return {puzzle:p,solution:sol,clues};
}
