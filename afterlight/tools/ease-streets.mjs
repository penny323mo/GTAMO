// node tools/ease-streets.mjs x0,x1,z0,z1 way,way(kept) out.json   (run from the project folder)
// out.json holds the rows of src/world/eased-nodes.ts; out.json.bays.ts is kerbside-data.ts with its bays moved along.
// For each node of a ground-level street: how far it has to move, and which way, for the street and a strip of pavement to clear the buildings.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {gunzipSync} from 'node:zlib'
import {clearHotel} from '../src/world/hotel-street.ts'
import {drivable} from '../src/world/network.ts'
const c=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')));const roads=clearHotel(c.roads)
const src=['roma','city','life','render','world','sim'].flatMap(d=>readdirSync('src/'+d).filter(f=>f.endsWith('.ts')).map(f=>readFileSync('src/'+d+'/'+f,'utf8'))).join('\n')
const inside=(x,z,r)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[d,e]=r[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)k=!k}return k}
const [X0,X1,Z0,Z1]=(process.argv[2]??'-800,250,-460,380').split(',').map(Number),strip=.9,cap=3.2
const B=c.buildings.map(b=>{const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]);return {id:b.id,p:b.points,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}}).filter(b=>b.x1>X0-20&&b.x0<X1+20&&b.z1>Z0-20&&b.z0<Z1+20)
const grid=new Map(),cell=24,none=[]
for(const b of B)for(let i=Math.floor(b.x0/cell);i<=Math.floor(b.x1/cell);i++)for(let j=Math.floor(b.z0/cell);j<=Math.floor(b.z1/cell);j++){const k=i*4096+j;grid.get(k)?.push(b)??grid.set(k,[b])}
const hit=(x,z)=>(grid.get(Math.floor(x/cell)*4096+Math.floor(z/cell))??none).find(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&inside(x,z,b.p))
const list=roads.filter(r=>drivable(r)&&!r.bridge&&!r.tunnel&&!r.layer&&!/service|living/.test(r.kind)&&r.points.some(([x,z])=>x>X0&&x<X1&&z>Z0&&z<Z1))
// clear distance to either side at a point of a road
const clear=(x,z,u,v,o)=>{for(let d=0;d<9;d+=.1)if(hit(x-v*o*d,z+u*o*d))return d;return 9}
const rows=[]
for(const r of list){let worst=0,tight=0,n=0,indoors=0
 for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
  for(let s=.5;s<l;s++){const x=a[0]+u*s,z=a[1]+v*s;if(hit(x,z)){indoors++;continue}const p=clear(x,z,u,v,1),q=clear(x,z,u,v,-1),need=r.width/2+strip,lack=Math.max(need-p,need-q);if(lack>.05){n++;const room=p+q-2*need;if(room<0)tight=Math.min(tight,room);worst=Math.max(worst,lack)}}}
 if(n||indoors)rows.push([r.id,r.zh,r.kind,'w'+r.width,'bad '+n,'worst '+worst.toFixed(1),'short of room '+tight.toFixed(1),'indoors '+indoors,src.includes(String(r.id))?'NAMED':''])}
rows.sort((a,b)=>parseFloat(b[4].slice(4))-parseFloat(a[4].slice(4)));console.log(rows.map(r=>r.join(' ')).join('\n'),rows.length)
// ---- solve
const skip=new Set((process.argv[3]??'').split(',').map(Number)),free=new Set([178464323,173873588,377732399,170528199,408278855])
for(const r of roads)if(!free.has(r.id)&&src.includes(String(r.id)))skip.add(r.id)
const fixed=new Set()
for(const r of roads)if(skip.has(r.id)||r.bridge||r.tunnel||r.layer)for(const n of r.nodes)fixed.add(n)
for(const r of roads)r.points.forEach(([x,z],i)=>{if(Math.hypot(x+10,z)<95||x<X0-100||x>X1+50||z<Z0-60||z>Z1+20&&Z1<900)fixed.add(r.nodes[i])})
const move=new Map(),at=(r,i)=>{const m=move.get(r.nodes[i]);return m?[r.points[i][0]+m[0],r.points[i][1]+m[1]]:r.points[i]}
const go=list.filter(r=>!skip.has(r.id))
const lackAt=(x,z,u,v,half)=>{const p=clear(x,z,u,v,1),q=clear(x,z,u,v,-1),a=half-p,b=half-q;return a>0&&b>0?(a-b)/2:a>0?Math.min(a,Math.max(0,-b)):b>0?-Math.min(b,Math.max(0,-a)):0}
for(let k=0;k<45;k++){const push=new Map()
 for(const r of go)for(let i=1;i<r.points.length;i++){const a=at(r,i-1),b=at(r,i),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)continue;const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
  for(let s=.5;s<l;s++){const x=a[0]+u*s,z=a[1]+v*s;if(hit(x,z))continue;const e=lackAt(x,z,u,v,r.width/2+strip);if(Math.abs(e)<.03)continue
   // positive: too near on the +1 side, so go to the other
   for(const [n,w] of [[r.nodes[i-1],1-s/l],[r.nodes[i],s/l]]){const t=push.get(n)??push.set(n,[0,0,0]).get(n),g=e*w;if(Math.abs(g)>t[2]){t[2]=Math.abs(g);t[0]=v*g;t[1]=-u*g}}}}
 for(const [n,[x,z]] of push){if(fixed.has(n))continue;const m=move.get(n)??[0,0];m[0]+=x*.5;m[1]+=z*.5;const d=Math.hypot(...m);if(d>cap){m[0]*=cap/d;m[1]*=cap/d}move.set(n,m)}}
const bad=(f,extra)=>{let n=0;for(const r of go)for(let i=1;i<r.points.length;i++){const a=f(r,i-1),b=f(r,i),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;for(let s=.5;s<l;s++){const x=a[0]+u*s,z=a[1]+v*s;if(hit(x,z)||Math.min(clear(x,z,u,v,1),clear(x,z,u,v,-1))<r.width/2+extra)n++}}return n}
for(const [n,m] of move)if(Math.hypot(...m)<.12)move.delete(n)
console.log('metres of carriageway inside a wall',bad((r,i)=>r.points[i],-.1),'->',bad(at,-.1),' without pavement',bad((r,i)=>r.points[i],.5),'->',bad(at,.5),' nodes',move.size,'largest',Math.max(...[...move.values()].map(m=>Math.hypot(...m))).toFixed(1))
if(process.argv[4]){writeFileSync(process.argv[4],JSON.stringify([...move].sort((a,b)=>a[0]-b[0]).map(([n,m])=>[n,+m[0].toFixed(2),+m[1].toFixed(2)])))}

{// parking bays go with their street
 const file='src/roma/kerbside-data.ts';const text=readFileSync(file,'utf8');let n=0
 const next=text.split('\n').map(line=>{const q=line.match(/^\[(\d+),(\d+),'(.)',([-\d.]+),([-\d.]+),(.*)$/);if(!q)return line;const id=+q[1],x=+q[4],z=+q[5];let best=1e9,m=[0,0]
  for(const r of roads.filter(r=>r.id===id))for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),d=Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);if(d<best){best=d;const p=move.get(r.nodes[i-1])??[0,0],w=move.get(r.nodes[i])??[0,0];m=[p[0]+(w[0]-p[0])*t,p[1]+(w[1]-p[1])*t]}}
  if(Math.hypot(...m)<.05)return line;n++;return `[${q[1]},${q[2]},'${q[3]}',${+(x+m[0]).toFixed(2)},${+(z+m[1]).toFixed(2)},${q[6]}`})
 if(process.argv[4])writeFileSync(process.argv[4]+'.bays.ts',next.join('\n'));console.log('bays moved',n)}
