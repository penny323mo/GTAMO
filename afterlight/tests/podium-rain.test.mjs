import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Scene,Group,Vector3,PerspectiveCamera,Raycaster} from 'three'
import {Sky} from '../src/render/sky.ts'
import {createYoho} from '../src/roma/yoho.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'

function rig(t){
 const gradient={addColorStop(){}}
 const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})})
 const doc=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{
  const scene=new Scene(),sky=new Sky(scene)
  const rain=scene.children.find(o=>o.isLineSegments)
  const bind=(...roofs)=>{
   const zone=new Group(),street=Object.assign(new Group(),{lamps:[]}),waterfront=new Group()
   for(const roof of roofs)waterfront.add(roof)
   zone.add(street,waterfront)
   sky.use(street)
  }
  t.after(()=>sky.dispose())
  return {sky,rain,bind}
 }finally{if(doc)globalThis.document=doc;else delete globalThis.document}
}
function lines(rain,visit){
 const {attributes:{position:p},drawRange}=rain.geometry
 const point=i=>new Vector3().fromBufferAttribute(p,i).add(rain.position)
 for(let i=0;i<Math.min(p.count,drawRange.count);i+=2)visit(point(i),point(i+1),i/2)
}
test('arrival incline has no eye-visible rain under the actual hotel shell',t=>{
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
 const parcel=scenery.buildings.find(b=>b.id===1249374776)
 const hotel=createYoho(scenery)
 t.after(()=>hotel.dispose())
 const eye=new Vector3(-1005.9,5.02,-205.12),to=new Vector3(-1027,8.35,-207.7)
 const lens=new PerspectiveCamera(57,1060/636,.055,6200)
 lens.position.copy(eye);lens.lookAt(to);lens.updateMatrixWorld(true)
 const {sky,rain,bind}=rig(t),open=rig(t)
 bind(hotel)
 hotel.update(eye,1,1);hotel.updateMatrixWorld(true)
 const meshes=[]
 hotel.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 assert.ok(meshes.length&&contains(eye.x,eye.z,parcel.points))
 const up=new Vector3(0,1,0),hit=(p,d,max)=>new Raycaster(p,d,0,max).intersectObjects(meshes,false)[0]
 assert.ok(hit(eye,up,15),'the eye must be under solid hotel geometry')
 for(let i=0;i<20;i++){
  open.sky.update(eye,to,20.5,1,1/60)
  sky.update(eye,to,20.5,1,1/60)
 }
 const exposed=new Map()
 let straddling=0
 lines(open.rain,(a,b)=>{
  const inA=contains(a.x,a.z,parcel.points),inB=contains(b.x,b.z,parcel.points)
  if(inA!==inB)straddling++
  else if(!inA)exposed.set(b.x,[a,b])
 })
 assert.equal(exposed.size,239)
 assert.equal(straddling,7)
 let outside=0,inside=0,projected=0
 const leaks=[]
 lines(rain,(bottom,top)=>{
  if(!contains(bottom.x,bottom.z,parcel.points)&&!contains(top.x,top.z,parcel.points)){
   const pair=exposed.get(top.x)
   if(pair){
    assert.ok(bottom.equals(pair[0])&&top.equals(pair[1]))
    exposed.delete(top.x)
   }
  }
  const mid=bottom.lerp(top,.5)
  if(!contains(mid.x,mid.z,parcel.points)){outside++;return}
  inside++
  const ndc=mid.clone().project(lens)
  if(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))>1)return
  projected++
  const dir=mid.clone().sub(eye),length=dir.length()
  if(hit(eye,dir.normalize(),length))return
  const ceiling=hit(mid,up,40)
  if(ceiling)leaks.push({mid:mid.toArray(),ceiling:ceiling.point.y})
 })
 t.diagnostic(JSON.stringify({outside,inside,projected,leaks:leaks.length,first:leaks[0]}))
 assert.ok(outside>50,'retain the exposed apron')
 assert.equal(leaks.length,0,'projected rain with free line of sight and solid roof above')
 assert.equal(exposed.size,0,'retain every fully exposed streak')
 assert.equal(inside,0,'none of this field reaches the top of the slab')
})
test('exposed streak phases, intensity and density survive shelter, weather and district changes',async t=>{
 const {trackRainRoof}=await import('../src/render/rain-cover.ts')
 const {sky,rain,bind}=rig(t),open=rig(t),roof=new Group()
 const ring=[[-5,-15],[15,-15],[15,-4],[0,-4],[0,15],[-5,15]]
 trackRainRoof(roof,ring,22)
 const pos=rain.geometry.attributes.position
 bind(roof)
 const step=(x,y,z,wet,dt)=>{
  const eye=new Vector3(x,y,z)
  for(const rig of [sky,open.sky])rig.update(eye,eye,20.5,wet,dt)
  assert.equal(rain.visible,wet>.01)
  assert.equal(rain.geometry.attributes.position,pos)
  assert.equal(rain.material.opacity,open.rain.material.opacity)
  if(!rain.visible)return
  let exterior=0,interior=0
  const expected=new Map()
  lines(open.rain,(p,q)=>{
   if(contains(p.x,p.z,ring)&&contains(q.x,q.z,ring)&&q.y<22)interior++
   if(!contains(p.x,p.z,ring)&&!contains(q.x,q.z,ring)||p.y>=22)expected.set(q.x,[p,q])
  })
  let visible=0
  lines(rain,(p,q)=>{
   visible++
   const pair=expected.get(q.x)
   if(pair){
    assert.ok(p.equals(pair[0])&&q.equals(pair[1]),'exposed endpoints stay identical')
    exterior++
   }
   for(const f of [.001,.5,.999]){
    const v=p.clone().lerp(q,f)
    assert.ok(v.y>=22-1e-6||!contains(v.x,v.z,ring),'a visible streak entered the shelter')
   }
  })
  assert.equal(exterior,expected.size,'preserve all fully exposed streaks')
  assert.ok(visible<=1450-interior)
  return visible
 }
 for(const x of [-35,-10,0,10,20,35]){
  const n=step(x,5,0,.65,1/30)
  if(Math.abs(x)>30)assert.equal(n,1450)
  if(x===0)assert.ok(n>500&&n<1300,'preserve the concave opening')
 }
 const previous=pos.array.slice()
 step(0,5,0,0,1/30)
 assert.deepEqual(pos.array,previous)
 assert.equal(step(0,28,0,1,1/60),1450,'when the field is above the deck')
 assert.ok(step(0,5,0,.15,1/60)<1450)
 bind()
 const eye=new Vector3(0,5,0)
 for(const rig of [sky,open.sky])rig.update(eye,eye,20.5,1,1/60)
 assert.deepEqual(pos.array,open.rain.geometry.attributes.position.array)
 assert.equal(rain.geometry.drawRange.count,2900)
 bind(roof)
 assert.ok(step(0,5,0,1,1/30)<1450)
})
test('the first solid intercept clips slanted streaks at a roof, a side edge or an overlapping slab',async()=>{
 const {RainCover,trackRainRoof}=await import('../src/render/rain-cover.ts')
 const group=new Group()
 trackRainRoof(group,[[0,-2],[5,-2],[5,2],[0,2]],5)
 trackRainRoof(group,[[3,-1],[5,-1],[5,1],[3,1]],5.2)
 const phase=new Float32Array([
  1,4.9,0, .948,5.36,.02,
  4,4.9,0, 3.948,5.36,.02,
  .026,2,0, -.026,2.46,.02,
  1,2,0, .948,2.46,.02,
  6,2,0, 5.948,2.46,.02,
 ])
 const projected=new Float32Array(phase.length),shelter=new RainCover(phase)
 shelter.use(group)
 assert.equal(shelter.write(projected,new Vector3(),0),8)
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,[a,b].join())
 close(projected[1],5);close(projected[0],1-.052*.1/.46)
 close(projected[7],5.2);close(projected[6],4-.052*.3/.46)
 close(projected[12],0);close(projected[13],2.23)
 assert.deepEqual(projected.slice(18,24),phase.slice(-6))
})
test('dry unloading and repeated model swaps never retain a departed roof',async t=>{
 const {trackRainRoof}=await import('../src/render/rain-cover.ts')
 const {sky,rain,bind}=rig(t),open=rig(t),eye=new Vector3(0,4,0)
 const geometry=rain.geometry,positions=geometry.attributes.position.array
 const step=wet=>{
  for(const rig of [sky,open.sky])rig.update(eye,eye,20.5,wet,1/60)
  assert.equal(rain.visible,wet>.01)
  assert.equal(rain.geometry,geometry)
  assert.equal(rain.geometry.attributes.position.array,positions)
  return geometry.drawRange.count
 }
 const roof=new Group()
 trackRainRoof(roof,[[-10,-10],[10,-10],[10,10],[-10,10]],20)
 for(let n=0;n<20;n++){
  bind(roof)
  assert.ok(step(.4)<2900)
  if(n%2===0)step(0)
  roof.removeFromParent()
  assert.equal(step(.7),2900,'model unloaded before the next district binds')
  assert.deepEqual(positions,open.rain.geometry.attributes.position.array)
  const other=new Group()
  other.add(roof)
  assert.equal(step(.5),2900,'a different scene cannot revive a detached roof')
  bind()
  assert.equal(step(1),2900)
 }
})
