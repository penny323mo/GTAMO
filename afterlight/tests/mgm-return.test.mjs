import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color,Raycaster,Vector3} from 'three'
import {createWestDistrict} from '../src/roma/west-district.ts'
import {westFootprints} from '../src/roma/west-anchors.ts'
import {edges,locate} from '../src/roma/sightline-kit.ts'

const hotel=westFootprints[192179915]
const ring=edges(hotel.points)
function scene(t,far=false){
 const city=createWestDistrict([])
 t.after(()=>city.dispose())
 city.update(new Vector3(far?170:-445.5,1.72,255),.33,.47)
 city.updateMatrixWorld(true)
 const meshes=[]
 city.getObjectByName('west:mgm').traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
 assert.ok(meshes.length&&meshes.length<=6)
 if(far)assert.ok(meshes.every(m=>m.parent.name.endsWith(':silhouette')))
 const cast=(i,t,y,d=1.68,up=false)=>{
  const f=ring[i],[x,z]=locate(f,f.l*t,d)
  const ray=new Raycaster(new Vector3(x,y,z),up?new Vector3(0,1,0):new Vector3(f.v,0,-f.u),0,up?8:3.4)
  const hit=ray.intersectObjects(meshes,false)[0]
  assert.ok(hit,'open shell at '+[i,t,y])
  return {depth:d-hit.distance,height:hit.point.y,glass:hit.object.material.name==='glass',
    rgb:new Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a)}
 }
 return cast
}

test('The five bends at Avenida 24 de Junho have a recessed ground floor and a continuous solid overhang',t=>{
 const cast=scene(t)
 for(let i=9;i<=13;i++){
  const sample=Array.from({length:19},(_,k)=>cast(i,.05+k*.05,1.52))
  assert.ok(sample.filter(h=>h.glass&&h.depth<-.19).length>=9,'glazing '+i)
  assert.ok(sample.some(h=>!h.glass&&h.depth>.04),'solid reveal '+i)
  for(const f of [.18,.48,.78]){
   const top=cast(i,f,1.74,.43,true)
   assert.ok(top.height>3.4&&top.height<5.7,'soffit '+i)
  }
 }
})

test('Sun Yat-Sen return has warm relief with distinct recessed dark accent courses',t=>{
 const cast=scene(t)
 for(const [edge,fraction] of [[8,.33],[11,.34],[14,.35],[15,.041]]){
  const wall=Array.from({length:138},(_,k)=>cast(edge,fraction,5.73+k*.1))
  const warm=h=>!h.glass&&h.rgb.r>.36&&h.rgb.r>h.rgb.b*1.21
  assert.ok(wall.filter(warm).length>57,'warm stone '+edge)
  const dark=wall.map(h=>h.rgb.r<.16&&h.rgb.g<.19)
  const groups=dark.filter((v,i)=>v&&dark[i+1]&&!dark[i-1]).length
  assert.ok(groups>=3,'dark courses '+edge+' got '+groups)
  assert.ok(Math.max(...wall.map(h=>h.depth))-Math.min(...wall.map(h=>h.depth))>.18,'relief '+edge)
 }
})

test('Distant return is sealed at each surveyed corner and never swaps in a flat wall over the recess',t=>{
 const cast=scene(t,true)
 for(let i=8;i<=15;i++){
  for(const u of [.02,.26,.52,.75,.98]){
   for(const y of [.09,1.35,4.18,5.51,9.66,14.28,19.83,20.23])cast(i,u,y)
  }
  assert.ok(cast(i,.42,1.21).depth<-.19,'far glazing '+i)
 }
})
