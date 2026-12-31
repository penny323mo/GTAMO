/** Finds the big bare walls in the baked street fronts and which 3 by 3.2 m
 * cells of them are really empty. Run from afterlight/:
 *   node tools/frontage/gables.mjs
 * Writes src/roma/gable-walls.ts. */
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readFrontages} from '../../src/roma/frontages.ts'
const b=gunzipSync(readFileSync('public/assets/frontages.bin')),pack=readFrontages(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
const town=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz'))),mine=new Set(pack.ids)
const inside=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const wide=3,tall=3.2,found=[],pts=[]
for(const q of pack.parts){
  const P=new Int16Array(pack.data,pack.at+q.p,q.n*4),N=new Int8Array(pack.data,pack.at+q.d,q.n*4),I=q.w===4?new Uint32Array(pack.data,pack.at+q.i,q.t*3):new Uint16Array(pack.data,pack.at+q.i,q.t*3)
  const at=i=>[P[i*4]/100+q.o[0],P[i*4+1]/100+q.o[1],P[i*4+2]/100+q.o[2]]
  for(let i=0;i<q.n;i++)pts.push(at(i))
  if(q.m===0)for(let t=0;t<I.length;t+=3){
    const n=I[t],l=Math.hypot(N[n*4],N[n*4+2]);if(Math.abs(N[n*4+1])>25||!l)continue
    const nx=N[n*4]/l,nz=N[n*4+2]/l,v=[0,1,2].map(k=>at(I[t+k])),A=v.map(p=>p[0]*nz-p[2]*nx),Y=v.map(p=>p[1])
    const f={a:Math.min(...A),b:Math.max(...A),low:Math.min(...Y),top:Math.max(...Y),out:Math.max(...v.map(p=>p[0]*nx+p[2]*nz)),nx,nz}
    if(f.b-f.a<9||f.top-f.low<9)continue
    const same=found.find(o=>o.nx*nx+o.nz*nz>.999&&Math.abs(o.a-f.a)<.6&&Math.abs(o.b-f.b)<.6&&Math.abs(o.low-f.low)<.6&&Math.abs(o.top-f.top)<.6&&Math.abs(o.out-f.out)<.8)
    if(same)same.out=Math.max(same.out,f.out);else found.push(f)
  }
}
// A mask holds thirty columns: longer walls are cut into stretches that fit.
for(let i=found.length-1;i>=0;i--){
  const f=found[i],n=Math.ceil((f.b-f.a-1)/wide/30)
  if(n>1)found.splice(i,1,...Array.from({length:n},(_,k)=>({...f,a:f.a+(f.b-f.a)*k/n,b:f.a+(f.b-f.a)*(k+1)/n})))
}
const rows=[]
let cells=0
for(const f of found){
  const cols=Math.floor((f.b-f.a-1)/wide),first=Math.max(f.low,3.4),floors=Math.floor((f.top-first-.6)/tall)
  if(cols<2||floors<2)continue
  const pad=(f.b-f.a-cols*wide)/2,taken=new Set()
  for(const p of pts){
    const d=p[0]*f.nx+p[2]*f.nz-f.out;if(d<.015||d>1.4)continue
    const u=(p[0]*f.nz-p[2]*f.nx-f.a-pad)/wide,v=(p[1]-first)/tall
    if(u>-.1&&u<cols+.1&&(v>-.1||first===3.4&&p[1]>.45)&&v<floors+.1)taken.add(Math.floor(u)+','+Math.floor(v))
  }
  const mask=[]
  for(let r=0;r<floors;r++){let m=0
    for(let c=0;c<cols&&c<30;c++){
      const u=f.a+pad+(c+.5)*wide,x=u*f.nz+(f.out+1)*f.nx,z=-u*f.nx+(f.out+1)*f.nz
      if(!taken.has(c+','+r)&&!town.buildings.some(o=>(o.height??12)>first+r*tall&&Math.abs(o.points[0][0]-x)<160&&inside(x,z,o.points)))m|=1<<c
    }
    mask.push(m)
  }
  // The stretch below the first storey, where the wall comes down to the pavement.
  let foot=0
  if(first===3.4&&f.low<.6)for(let c=0;c<cols&&c<30;c++){
    const u=f.a+pad+(c+.5)*wide,x=u*f.nz+(f.out+1)*f.nx,z=-u*f.nx+(f.out+1)*f.nz
    if(!taken.has(c+',-1')&&!taken.has(c+',-2')&&!town.buildings.some(o=>Math.abs(o.points[0][0]-x)<160&&inside(x,z,o.points)))foot|=1<<c
  }
  const free=mask.reduce((n,m)=>{while(m){n+=m&1;m>>>=1}return n},0)
  if(free<8||free<cols*floors*.45)continue
  cells+=free
  rows.push([+(f.a+pad).toFixed(2),+first.toFixed(2),+(f.out).toFixed(2),+f.nx.toFixed(6),+f.nz.toFixed(6),cols,mask,foot])
}
writeFileSync('src/roma/gable-walls.ts',`/** Written by tools/frontage/gables.mjs: big bare walls of the baked fronts as
 * start along the wall, lowest storey, distance out, normal x and z, columns,
 * a mask of empty cells for every storey, and one for the foot of the wall. */
export const gableWalls:readonly (readonly [number,number,number,number,number,number,readonly number[],number])[]=${JSON.stringify(rows)}\n`)
console.log(rows.length,'walls',cells,'cells')
