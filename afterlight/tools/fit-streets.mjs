// node tools/fit-streets.mjs out.ts   (run from the project folder)
// The map knows where the houses stand, but mostly guesses how wide a street is. This measures the room
// between the house fronts along every ordinary street and writes, for src/world/fitted-streets.ts, the
// width that leaves a pavement on both sides and how far each node moves to the middle of that room.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {gunzipSync} from 'node:zlib'
import {easeStreets} from '../src/world/ease.ts'
import {drivable} from '../src/world/network.ts'
import {arcaded} from '../src/world/arcades.ts'
const c=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')));easeStreets(c,false)
const roads=c.roads,src=['roma','city','life','render','world','sim'].flatMap(d=>readdirSync('src/'+d).filter(f=>f.endsWith('.ts')&&!/eased-nodes|fitted-streets|arcades/.test(f)).map(f=>readFileSync('src/'+d+'/'+f,'utf8'))).join('\n')
const core=([x,z])=>x>-800&&x<300&&z>-460&&z<500
const named=r=>new RegExp('(?<!\\d)'+r.id+'(?!\\d)').test(src)
const cell=16,grid=new Map(),none=[]
for(const b of c.buildings){if((b.base??0)>2||b.kind==='roof')continue
 for(let i=0;i<b.points.length;i++){const p=b.points[i],q=b.points[(i+1)%b.points.length]
  for(let x=Math.floor(Math.min(p[0],q[0])/cell);x<=Math.floor(Math.max(p[0],q[0])/cell);x++)for(let z=Math.floor(Math.min(p[1],q[1])/cell);z<=Math.floor(Math.max(p[1],q[1])/cell);z++){const k=x*8192+z;grid.get(k)?.push([p,q])??grid.set(k,[[p,q]])}}}
const far=12
/** Metres to the first house front from a point, going one way. */
const ray=(x,z,u,v)=>{let best=far;const seen=new Set()
 for(let s=0;s<=far;s+=4){const k=Math.floor((x+u*s)/cell)*8192+Math.floor((z+v*s)/cell);if(seen.has(k))continue;seen.add(k)
  for(const [p,q] of grid.get(k)??none){const ex=q[0]-p[0],ez=q[1]-p[1],D=u*ez-v*ex;if(Math.abs(D)<1e-9)continue
   const t=((p[0]-x)*ez-(p[1]-z)*ex)/D,w=((p[0]-x)*v-(p[1]-z)*u)/D;if(t>0&&w>=0&&w<=1&&t<best)best=t}}
 return best}
const list=roads.filter(r=>drivable(r)&&!r.bridge&&!r.tunnel&&!r.layer&&!/service|motorway|trunk|footway/.test(r.kind)&&!r.points.some(core)&&!named(r))
const fixed=new Set();const go=new Set(list)
for(const r of roads)if(!go.has(r))for(const n of r.nodes)if(r.bridge||r.tunnel||r.layer||r.points.some(core)||named(r))fixed.add(n)
const move=new Map(),at=(r,i)=>{const m=move.get(r.nodes[i]);return m?[r.points[i][0]+m[0],r.points[i][1]+m[1]]:r.points[i]}
function *samples(r,every=2){for(let i=1;i<r.points.length;i++){const a=at(r,i-1),b=at(r,i),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1)continue
 const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;for(let s=Math.min(1,l/2);s<l;s+=every){const x=a[0]+u*s,z=a[1]+v*s;yield {i,t:s/l,u,v,p:ray(x,z,-v,u),q:ray(x,z,v,-u)}}}}
const strip=r=>arcaded.has(r.zh)?.42:1.15,widths=new Map(),width=r=>widths.get(r.id)??r.width
for(const r of list){if(r.widthSource==='tag')continue
 const gaps=[...samples(r)].filter(s=>s.p<far&&s.q<far).map(s=>s.p+s.q).sort((a,b)=>a-b);if(gaps.length<3)continue
 const gap=gaps[Math.floor(gaps.length*.2)],least=r.oneway?Math.min(r.width,3.1):Math.min(r.width,5.2)
 let w=Math.min(r.width,gap-2*strip(r));if(w<least)w=Math.min(least,Math.max(2.8,gap-1.3))
 w=Math.min(r.width,Math.round(w*20)/20);if(r.width-w>.15)widths.set(r.id,w)}
const count=w=>{let bad=0,all=0;for(const r of list)for(const s of samples(r,4)){all++;if(Math.min(s.p,s.q)<w(r)/2+.6)bad++}return bad+' of '+all}
console.log('short of pavement before',count(r=>r.width),' widths fitted',widths.size,'->',count(width))
const cap=3.4
for(let k=0;k<40;k++){const push=new Map()
 for(const r of list)for(const s of samples(r,3)){const need=width(r)/2+strip(r),a=need-s.p,b=need-s.q
  const e=a>0&&b>0?(a-b)/2:a>0?Math.min(a,Math.max(0,-b)):b>0?-Math.min(b,Math.max(0,-a)):0;if(Math.abs(e)<.04)continue
  for(const [n,w] of [[r.nodes[s.i-1],1-s.t],[r.nodes[s.i],s.t]]){const t=push.get(n)??push.set(n,[0,0,0]).get(n),g=e*w;if(Math.abs(g)>t[2]){t[2]=Math.abs(g);t[0]=s.v*g;t[1]=-s.u*g}}}
 for(const [n,[x,z]] of push){if(fixed.has(n))continue;const m=move.get(n)??[0,0];m[0]+=x*.5;m[1]+=z*.5;const d=Math.hypot(...m);if(d>cap){m[0]*=cap/d;m[1]*=cap/d}move.set(n,m)}
 // neighbours on one street move together, the nearer the more
 if(k<36){const ease=new Map();for(const r of list)for(let i=0;i<r.nodes.length;i++)for(const j of [i-1,i+1]){if(j<0||j>=r.nodes.length)continue
  const d=Math.hypot(r.points[i][0]-r.points[j][0],r.points[i][1]-r.points[j][1]),w=1/(1+(d/9)**2),t=ease.get(r.nodes[i])??ease.set(r.nodes[i],[0,0,0]).get(r.nodes[i]),m=move.get(r.nodes[j])??[0,0];t[0]+=m[0]*w;t[1]+=m[1]*w;t[2]+=w}
 for(const [n,[x,z,w]] of ease){if(fixed.has(n))continue;const m=move.get(n)??[0,0],f=.45*Math.min(1,w);move.set(n,[m[0]+(x/w-m[0])*f,m[1]+(z/w-m[1])*f])}}}
// a straight street must not become a row of kinks
let kinks=0;for(const r of list)for(let i=1;i<r.points.length-1;i++){const f=g=>{const a=g(r,i-1),b=g(r,i),d=g(r,i+1);return Math.abs(Math.atan2((b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0]),(b[0]-a[0])*(d[0]-b[0])+(b[1]-a[1])*(d[1]-b[1])))};if(f(at)>f((r,i)=>r.points[i])+.35)kinks++}
for(const [n,m] of move)if(Math.hypot(...m)<.12)move.delete(n)
console.log('after moving',count(width),' nodes',move.size,' new kinks',kinks)
const text=`/** Written by tools/fit-streets.mjs. Road positions © OpenStreetMap contributors, ODbL 1.0.
 * Street widths measured between the mapped house fronts, and the metres each node
 * moves east and south to lie in the middle of that room. */
export const fittedWidths='${[...widths].map(([i,w])=>i.toString(36)+' '+w).join(' ')}'
export const fittedNodes='${[...move].map(([n,m])=>n.toString(36)+' '+m.map(v=>+v.toFixed(1)).join(' ')).join(' ')}'
`
if(process.argv[2])writeFileSync(process.argv[2],text);console.log(text.length,'bytes')
