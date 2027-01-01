// How high the ground lies under the houses, from the licensed GLO-30 surface model.
// The map gives heights above the sea; streets are laid flat, so the ground has to come off.
// node tools/gis/ground.mjs <N22E113.tif> <public/macao.json.gz> <out.ts>
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,inflateSync} from 'node:zlib'
const [tif,map,out]=process.argv.slice(2),b=readFileSync(tif)
if(createHash('sha256').update(b).digest('hex')!=='074e13244e6da6745bcf76150fdc6e06f774140a7aac796785922fce962eacbb')throw Error('Check the source version before refreshing')
const size=3600,tile=1024,tag={};{let o=b.readUInt32LE(4);const n=b.readUInt16LE(o);for(let i=0;i<n;i++){const q=o+2+i*12;tag[b.readUInt16LE(q)]=[b.readUInt32LE(q+4),b.readUInt32LE(q+8)]}}
const tiles=new Map(),load=k=>{
  let t=tiles.get(k);if(t)return t
  const raw=inflateSync(b.subarray(b.readUInt32LE(tag[324][1]+k*4),b.readUInt32LE(tag[324][1]+k*4)+b.readUInt32LE(tag[325][1]+k*4)))
  t=new Float32Array(tile*tile);const row=tile*4,view=Buffer.alloc(4)
  for(let y=0;y<tile;y++){const s=y*row;for(let i=1;i<row;i++)raw[s+i]=(raw[s+i]+raw[s+i-1])&255;for(let x=0;x<tile;x++){for(let c=0;c<4;c++)view[c]=raw[s+c*tile+x];t[y*tile+x]=view.readFloatBE(0)}}
  tiles.set(k,t);return t}
const px=(c,r)=>load(Math.floor(r/tile)*4+Math.floor(c/tile))[r%tile*tile+c%tile]
const R=6378137,C=.9267075486066869,K=.3757833409763995,lat0=22.1893276,lon0=113.5525348,deg=180/Math.PI
const city=JSON.parse(gunzipSync(readFileSync(map)))
const raw=(x,z)=>{const e=C*x+K*z,n=K*x-C*z,lat=lat0+n/R*deg*1.00283,lon=lon0+e/(R*Math.cos(lat0/deg))*deg*.99952;return px(Math.round((lon-113)*size-.5),Math.round((23-lat)*size-.5))}

// Roofs and crowns off: a low share of everything within a hundred and twenty metres, smoothed once.
const step=40,far=120,share=.08
// Where houses stand wall to wall even the lowest share is roofs. No house is lower than
// five metres, so the ground lies at least that far under the lowest few about it.
const tops=city.buildings.filter(b=>b.heightSource==='height'&&!(b.base>0)).map(b=>[b.points.reduce((s,p)=>s+p[0],0)/b.points.length,b.points.reduce((s,p)=>s+p[1],0)/b.points.length,b.height])
const under=(x,z)=>{const a=tops.filter(b=>Math.hypot(b[0]-x,b[1]-z)<110).map(b=>b[2]).sort((p,q)=>p-q);return a.length<6?99:a[Math.floor(a.length*.05)]-5}
const low=(x,z)=>{const a=[];for(let u=-far;u<=far;u+=30)for(let v=-far;v<=far;v+=30)a.push(raw(x+u,z+v));a.sort((p,q)=>p-q);return Math.min(a[Math.floor(a.length*share)],Math.max(0,under(x,z)))}
// The peninsula, Taipa, Coloane. Half metres, one byte each.
const areas=[[-2640,-3120,108,94],[-2640,2400,90,58],[-2800,5800,72,86]]
const out1=areas.map(([x0,z0,nx,nz])=>{
  const g=new Float32Array((nx+2)*(nz+2)),W=nx+2;for(let j=0;j<nz+2;j++)for(let i=0;i<W;i++)g[j*W+i]=low(x0+(i-1)*step,z0+(j-1)*step)
  const q=Buffer.alloc(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let s=0;for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)s+=(u?1:2)*(v?1:2)*g[(j+1+v)*W+i+1+u];q[j*nx+i]=Math.max(0,Math.min(255,Math.round(s/16*2)))}
  return {x0,z0,nx,nz,rows:q.toString('base64')}})
writeFileSync(out,`/** Ground under the houses in half metres, every ${step} m. Written by tools/gis/ground.mjs. */\nexport const groundStep=${step}\nexport const groundAreas:readonly {x0:number;z0:number;nx:number;nz:number;rows:string}[]=${JSON.stringify(out1)}\n`)
