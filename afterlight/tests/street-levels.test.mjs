import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {cutting,excavate,jointed,outline,trenches} from '../src/world/cuts.ts'
import {createTunnels} from '../src/render/tunnels.ts'
import {createViaducts} from '../src/render/viaducts.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import RAPIER from '@dimforge/rapier3d-compat'
const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
city.roads=jointed(refineMarineRoads(city.roads))
const alt=gradedRoads(city.roads),index=new CityIndex(city)
const near=(x,z,r=220)=>index.select(x,z,r)
await RAPIER.init?.()

test('the long underpass of Taipa goes down an open ramp, runs under a roof and comes up again',()=>{
  const all=trenches(city.roads,alt).filter(t=>t.road.id===138191485||t.road.id===138191486)
  assert.ok(all.length>10);assert.ok(all.every(t=>!t.open),'whole length is roofed')
  assert.ok(Math.min(...all.map(t=>t.y0))<-5)
  const ramp=trenches(city.roads,alt).filter(t=>t.road.id===46510032)
  assert.ok(ramp.length&&ramp.every(t=>t.open),'the approach is open to the sky')
  assert.ok(ramp.some(t=>Math.max(t.y0,t.y1)>-.3)&&ramp.some(t=>Math.min(t.y0,t.y1)<-5),'from the street to the mouth')
})
test('ground over a cutting is gone, and ground over a tunnel stays',()=>{
  const t=trenches(city.roads,alt).find(t=>t.road.id===46510032&&t.y0<-3)
  const x=(t.a[0]+t.b[0])/2,z=(t.a[1]+t.b[1])/2,d=near(x,z)
  assert.ok(surface(d,alt,x,z,0).y<-2,'stepping off the edge leads down')
  const u=trenches(city.roads,alt).find(t=>t.road.id===138191485&&!t.open&&t.y0<-8),X=(u.a[0]+u.b[0])/2,Z=(u.a[1]+u.b[1])/2,e=near(X,Z)
  assert.ok(surface(e,alt,X,Z,0).y>-.1,'a walker above stays above')
  assert.ok(surface(e,alt,X,Z,u.y0).y<-7,'a driver below stays below')
})
test('taking ground out leaves the rest of the sheet and keeps its area',()=>{
  const f={xyz:[0,0,0,10,0,0,10,0,10,0,0,10],uv:[0,0,10,0,10,10,0,10],indices:[0,2,1,0,3,2]}
  excavate(f,[[[3,2],[5,2],[5,7],[3,7]]])
  let area=0;for(let i=0;i<f.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>f.indices[i+k]*3);area+=Math.abs((f.xyz[b]-f.xyz[a])*(f.xyz[c+2]-f.xyz[a+2])-(f.xyz[c]-f.xyz[a])*(f.xyz[b+2]-f.xyz[a+2]))/2}
  assert.ok(Math.abs(area-90)<1e-6,String(area))
})
test('a tube has walls on both sides and lamps, and its mouth can be walked up to',()=>{
  const d=near(-2260,2110),low=createTunnels(d.roads,alt)
  assert.ok(low.obstacles.length>40);assert.ok(low.root.getObjectByName('Tunnels · lamps'))
  const mouth=low.open.find(t=>t.road.id===46510032);assert.ok(mouth)
  assert.ok(cutting(low.open,(mouth.a[0]+mouth.b[0])/2,(mouth.a[1]+mouth.b[1])/2)&&outline(mouth).length===4)
})
test('whoever climbs the rail of a flyover goes over it',()=>{
  const roads=[{id:1,nodes:[1,2],points:[[0,0],[80,0]],width:7,kind:'primary',bridge:true,tunnel:false,layer:1,zh:'',pt:'',oneway:true,lanes:2,access:'',foot:''}]
  const h=new Map([[1,8],[2,8]]),v=createViaducts(roads,h),physics=new Physics();physics.replace(v.obstacles)
  const p=new Walker(physics,40,0);p.place(40,0,8)
  const d={roads,water:[],land:[{id:1,points:[[-90,-90],[90,-90],[90,90],[-90,90]]}]}
  let lowest=9,out=false
  for(let i=0;i<420;i++){
    p.step({forward:1,right:0,yaw:0,run:true,jump:i>40&&i%45===0},1/60)
    p.followGround(surface(d,h,p.x,p.z,p.y>p.ground+.5?p.y:p.ground).y)
    out||=Math.abs(p.z)>4.2;lowest=Math.min(lowest,p.y)
  }
  assert.ok(out,'over the rail');assert.ok(lowest<.05,'down to the street: '+lowest)
})
