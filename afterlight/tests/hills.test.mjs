import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {Mesh} from 'three'
import {hillHeight,hillTrees,raiseHills,readHills,trodden} from '../src/world/hills.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {jointed,trenches} from '../src/world/cuts.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {guiaDeck} from '../src/roma/guia-profile.ts'
import {contains} from '../src/world/index.ts'
import {Hills} from '../src/render/hills.ts'

const raw=gunzipSync(readFileSync('public/assets/hills.bin')),city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
raiseHills(readHills(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)))
const roads=jointed(refineMarineRoads(city.roads))
const top=(x,z,r)=>{let m=0;for(let a=x-r;a<=x+r;a+=8)for(let b=z-r;b<=z+r;b+=8)m=Math.max(m,hillHeight(a,b));return m}

test('the two hills of Taipa and the ridge of Coloane stand over the town',()=>{
  assert.ok(top(-272,3880,150)>90)
  assert.ok(top(-1448,2688,150)>55)
  assert.ok(top(-2104,7728,200)>125)
  assert.equal(top(0,0,120),0,'the avenue stays level')
})
test('no street or house is buried',()=>{
  for(const r of city.roads)if(!r.tunnel)for(const [x,z] of r.points)assert.ok(hillHeight(x,z)<.05,`road ${r.id}`)
  // The tanks and pavilions on top of Guia, and the college on Mong Ha hill, stand in its ground, their tops mapped over the sea.
  const ridges=[170004499,192194480].map(id=>city.parks.find(p=>p.id===id).points),upon=b=>b.points.reduce((a,q)=>a+q[1],0)/b.points.length<-800&&ridges.some(ridge=>contains(b.points.reduce((a,q)=>a+q[0],0)/b.points.length,b.points.reduce((a,q)=>a+q[1],0)/b.points.length,ridge))
  for(const b of city.buildings)if(!upon(b))for(const [x,z] of b.points)assert.ok(hillHeight(x,z)<.05,`house ${b.id}`)
  assert.ok(city.buildings.filter(upon).length<40)
})
test('Guia is a ridge of two tops, the fort stands clear of it and the tunnel stays open',()=>{
  assert.ok(top(320,-930,60)>70&&top(480,-1080,60)>60);assert.ok(hillHeight(204,-884)>40,'joined to the fort')
  for(let x=-45;x<110;x+=3)for(let z=-920;z<-780;z+=3){const y=guiaDeck(x,z);if(y>=83.9)assert.ok(hillHeight(x,z)<y+.01,[x,z]+'')}
  for(const t of trenches(roads,gradedRoads(roads)))if(t.open)for(const k of [.1,.5,.9])assert.ok(hillHeight(t.a[0]+(t.b[0]-t.a[0])*k,t.a[1]+(t.b[1]-t.a[1])*k)<.05,'ramp of '+t.road.id)
})
test('mapped woods on the flat have their trees, and none on a street',()=>{
  const list=hillTrees(-560,4090,60);assert.ok(list.length>60&&list.every(t=>t.y<1||hillHeight(t.x,t.z)>.9))
  for(const r of city.roads)if(!r.tunnel&&!r.bridge)for(const [x,z] of r.points)if(Math.abs(x+640)<300&&Math.abs(z-4000)<300)assert.ok(!hillTrees(x,z,r.width/2+2).length,`road ${r.id}`)
})
test('every slope can be walked, and shoes stand on what is drawn',()=>{
  for(let x=-800;x<400;x+=7)for(let z=3500;z<4200;z+=7){const h=hillHeight(x,z);assert.ok(Math.abs(hillHeight(x+1,z)-h)<1.15&&Math.abs(hillHeight(x,z+1)-h)<1.15)}
  const d={roads:[],land:[],parks:[],water:[]};assert.equal(surface(d,new Map(),-272,3880,0).y,hillHeight(-272,3880))
  const h=new Hills();h.update(-272,3880);for(let i=0;i<30;i++)h.update(-272,3880)
  const ground=h.children.filter(m=>m instanceof Mesh&&m.name==='Hill · ground');assert.ok(ground.length>0)
  for(const m of ground){const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i+=37)if(p.getY(i)>0)assert.ok(Math.abs(p.getY(i)-hillHeight(p.getX(i),p.getZ(i)))<.01)}
  h.dispose()
})
test('trees are always the same and leave the footpaths open',()=>{
  const a=hillTrees(-272,3880,120);assert.ok(a.length>200);assert.deepEqual(a.slice(0,5),hillTrees(-272,3880,120).slice(0,5))
  assert.ok(a.every(t=>!trodden(t.x,t.z)))
})

test('the far hills go to the screen in few pieces, and every one of them is there',()=>{
  const h=new Hills(),far=h.children.filter(o=>o.name==='Hill · far'),box={a:Infinity,b:-Infinity};let tris=0
  for(const m of far){tris+=m.geometry.index.count/3;m.geometry.computeBoundingBox();box.a=Math.min(box.a,m.geometry.boundingBox.min.x);box.b=Math.max(box.b,m.geometry.boundingBox.max.x)
    const top=m.geometry.getAttribute('position').count;for(const i of m.geometry.index.array)assert.ok(i<top)}
  assert.ok(far.length<60,far.length+' pieces');assert.ok(tris>60000,'hills missing: '+tris);assert.ok(box.b-box.a>4000)
  h.update(-1046,-900);assert.ok(far.filter(m=>m.visible).length>far.length*.8);h.dispose()
})
