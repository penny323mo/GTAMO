/** The height of the hills over the flat town, from public/assets/hills.bin.
 * Derived from Copernicus WorldDEM-30, see public/GEODATA.txt and tools/gis/hills.mjs. */
import {woodRows} from './wood-squares.ts'

type Field={x0:number;z0:number;step:number;n:number;chunks:Map<number,Uint16Array>}
let field:Field|undefined
const key=(i:number,j:number)=>i*4096+j
export function readHills(raw:ArrayBuffer):Field{
  const h=new Int32Array(raw,0,6),n=h[4]!,chunks=new Map<number,Uint16Array>()
  if(h[0]!==0x4c4c4948)throw new Error('Unknown hill format')
  for(let k=0,at=24;k<h[5]!;k++,at+=4+n*n*2){const id=new Uint16Array(raw,at,2);chunks.set(key(id[0]!,id[1]!),new Uint16Array(raw,at+4,n*n))}
  return {x0:h[1]!,z0:h[2]!,step:h[3]!,n,chunks}
}
export const raiseHills=(next?:Field)=>{field=next}
export async function loadHills(signal?:AbortSignal,url='./assets/hills.bin'){
  const answer=await fetch(url,{signal});if(!answer.ok||!answer.body)throw new Error('Hills '+answer.status)
  raiseHills(readHills(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
}
const node=(f:Field,i:number,j:number)=>{
  const {n}=f,c=f.chunks.get(key(Math.floor(i/n),Math.floor(j/n)));return c?(c[(j%n)*n+i%n]!&0x7fff)*.05:0}
/** Whether a footpath passes the nearest node. */
export function trodden(x:number,z:number){
  const f=field;if(!f)return false
  const i=Math.round((x-f.x0)/f.step),j=Math.round((z-f.z0)/f.step),c=f.chunks.get(key(Math.floor(i/f.n),Math.floor(j/f.n)))
  return !!c&&i>=0&&j>=0&&(c[(j%f.n)*f.n+i%f.n]!&0x8000)>0
}
/** Metres above the town, nought away from every hill. The same two triangles in each
 * square as the picture shows, so that shoes stand on what is seen. */
export function hillHeight(x:number,z:number){
  const f=field;if(!f)return 0
  const u=(x-f.x0)/f.step,v=(z-f.z0)/f.step,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||!f.chunks.has(key(Math.floor(i/f.n),Math.floor(j/f.n)))&&!f.chunks.has(key(Math.floor((i+1)/f.n),Math.floor((j+1)/f.n)))&&!f.chunks.has(key(Math.floor((i+1)/f.n),Math.floor(j/f.n)))&&!f.chunks.has(key(Math.floor(i/f.n),Math.floor((j+1)/f.n))))return 0
  const a=node(f,i,j),b=node(f,i+1,j),c=node(f,i,j+1),d=node(f,i+1,j+1),s=u-i,t=v-j
  return s+t<1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t)
}
/** Pieces of ground with a hill on them, in metres. */
export function hillPieces(){
  const f=field;if(!f)return []
  const w=f.n*f.step;return [...f.chunks.keys()].map(k=>({x:f.x0+Math.floor(k/4096)*w,z:f.z0+k%4096*w,size:w,step:f.step}))
}
const chance=(i:number,j:number,k:number)=>{let n=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791);n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>13),0x297a2d39);return ((n^(n>>>16))>>>0)/4294967296}
/** What grows and lies between the trees: two kinds on squares of three metres. */
export function hillScrub(x:number,z:number,reach:number){
  const out:(HillTree&{rock:boolean})[]=[];if(!field)return out
  for(let i=Math.floor((x-reach)/3);i<=(x+reach)/3;i++)for(let j=Math.floor((z-reach)/3);j<=(z+reach)/3;j++){
    const q=chance(i,j,11);if(q>.5)continue
    const a=(i+chance(i,j,12))*3,b=(j+chance(i,j,13))*3;if(Math.hypot(a-x,b-z)>reach)continue
    const y=hillHeight(a,b);if(y<.3||trodden(a,b))continue
    out.push({x:a,y,z:b,size:.5+.8*chance(i,j,14),turn:6.28*chance(i,j,15),tone:chance(i,j,16),rock:q<.05})
  }
  return out
}
/** Where the one tree of a square stands. */
export const treeIn=(i:number,j:number)=>({x:(i+.15+.7*chance(i,j,2))*8,z:(j+.15+.7*chance(i,j,3))*8})
/** Squares of the mapped woods down on the flat. */
let flat:Set<number>|undefined
const square=(i:number,j:number)=>(j+1000)*4096+i+1000
const woods=()=>{
  if(flat)return flat
  flat=new Set()
  for(const row of woodRows.split(';')){const [j,...l]=row.split(' ').map(v=>parseInt(v,36));let i=-1000;for(let k=0;k<l.length;k+=2){i+=l[k]!;for(let n=l[k+1]!;n>0;n--,i++)flat.add(square(i,j!-1000))}}
  return flat
}
export const inWood=(x:number,z:number)=>woods().has(square(Math.floor(x/8),Math.floor(z/8)))
/** Corners of the large squares that hold some of it. */
export const woodPieces=(size:number)=>{const s=new Set<string>();for(const k of woods())s.add(Math.floor((k%4096-1000)*8/size)+','+Math.floor((Math.floor(k/4096)-1000)*8/size));return s}
export type HillTree={x:number;y:number;z:number;size:number;turn:number;tone:number}
/** One tree to most squares of eight metres, always the same ones. */
export function hillTrees(x:number,z:number,reach:number,from=0){
  const out:HillTree[]=[],low=woods()
  for(let i=Math.floor((x-reach)/8);i<=(x+reach)/8;i++)for(let j=Math.floor((z-reach)/8);j<=(z+reach)/8;j++){
    if(chance(i,j,1)>.72)continue
    const {x:a,z:b}=treeIn(i,j),d=Math.hypot(a-x,b-z);if(d>reach||d<from)continue
    const y=hillHeight(a,b);if(y<.9?!low.has(square(i,j)):trodden(a,b))continue
    out.push({x:a,y,z:b,size:1.15+.95*chance(i,j,4),turn:6.28*chance(i,j,5),tone:chance(i,j,6)})
  }
  return out
}
