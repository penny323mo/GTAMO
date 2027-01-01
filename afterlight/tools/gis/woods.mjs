// node tools/gis/woods.mjs <kinds.json from Overpass> <macao.json.gz> <hills.bin> <out.ts>
// Squares of eight metres with a tree of a mapped wood in them, where the land is flat.
import fs from 'node:fs'
import zlib from 'node:zlib'
import {hillHeight,raiseHills,readHills,treeIn} from '../../src/world/hills.ts'
import {guiaDeck} from '../../src/roma/guia-profile.ts'
import {onSports} from '../../src/world/sports.ts'
const [kinds,city,hills,out]=process.argv.slice(2)
const c=JSON.parse(zlib.gunzipSync(fs.readFileSync(city))),kind=new Map(JSON.parse(fs.readFileSync(kinds)).elements.map(e=>[e.id,e.tags.natural??e.tags.landuse??e.tags.leisure]))
const h=zlib.gunzipSync(fs.readFileSync(hills));raiseHills(readHills(h.buffer.slice(h.byteOffset,h.byteOffset+h.length)))
const has=(x,z,p)=>{let a=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!==p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])a=!a;return a}
const gap=(x,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)));return Math.hypot(x-a[0]-t*u,z-a[1]-t*v)}
// Lines to keep clear of, on a grid of 32 m.
const grid=new Map(),put=(a,b,r)=>{for(let i=Math.floor((Math.min(a[0],b[0])-r)/32);i<=(Math.max(a[0],b[0])+r)/32;i++)for(let j=Math.floor((Math.min(a[1],b[1])-r)/32);j<=(Math.max(a[1],b[1])+r)/32;j++){const k=i+','+j;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push([a,b,r])}}
const line=(p,r,closed)=>{for(let i=closed?0:1;i<p.length;i++)put(p[(i+p.length-1)%p.length],p[i],r)}
for(const r of c.roads)line(r.points,(r.width??6)/2+3.4)
for(const r of c.paths)line(r.points,2.1)
for(const b of c.buildings)line(b.points,3.2,true)
for(const w of c.water)line(w.points,2,true)
if(Array.isArray(c.coast))for(const w of c.coast)line(w.points??w,2.5)
const boxed=c.buildings.map(b=>({p:b.points,x0:Math.min(...b.points.map(q=>q[0])),x1:Math.max(...b.points.map(q=>q[0])),z0:Math.min(...b.points.map(q=>q[1])),z1:Math.max(...b.points.map(q=>q[1]))}))
// The slope behind the A-Ma Temple is built by hand, trees and all.
const own=c.parks.filter(p=>p.id===206824413).map(p=>p.points)
const cells=new Set();let areas=0
for(const p of c.parks){
  if(!['wood','forest'].includes(kind.get(p.id)))continue
  const q=p.points,xs=q.map(v=>v[0]),zs=q.map(v=>v[1]);areas++
  for(let i=Math.floor(Math.min(...xs)/8);i<=Math.max(...xs)/8;i++)for(let j=Math.floor(Math.min(...zs)/8);j<=Math.max(...zs)/8;j++){
    const {x,z}=treeIn(i,j);if(!has(x,z,q)||hillHeight(x,z)>=.2||guiaDeck(x,z)!==undefined||onSports(x,z,3))continue
    // The fort and St Paul's have a slope of their own.
    if(Math.hypot(x+700,z+1210)<150||own.some(p=>has(x,z,p)))continue
    if((grid.get(Math.floor(x/32)+','+Math.floor(z/32))??[]).some(([a,b,r])=>gap(x,z,a,b)<r))continue
    if(boxed.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&has(x,z,b.p))||c.water.some(w=>has(x,z,w.points)))continue
    cells.add(i+','+j)
  }
}
const rows=new Map();for(const k of cells){const [i,j]=k.split(',').map(Number);(rows.get(j)??rows.set(j,[]).get(j)).push(i)}
// A row: its number, then how far to go and how many squares, by turns, in base 36.
const text=[...rows].sort((a,b)=>a[0]-b[0]).map(([j,l])=>{l.sort((a,b)=>a-b);const o=[j+1000];let at=-1000;for(let k=0;k<l.length;){let n=1;while(l[k+n]===l[k]+n)n++;o.push(l[k]-at,n);at=l[k]+n;k+=n}return o.map(v=>v.toString(36)).join(' ')}).join(';')
fs.writeFileSync(out,`// © OpenStreetMap contributors · ODbL 1.0 · tools/gis/woods.mjs\nexport const woodRows='${text}'\n`)
console.log(areas,'woods,',cells.size,'squares,',text.length,'characters')
