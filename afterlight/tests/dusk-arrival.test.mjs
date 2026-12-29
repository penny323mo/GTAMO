import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector3,Vector4} from 'three'
import {prepareArrivalView} from '../src/render/arrival-view.ts'
import {ContactPools} from '../src/render/ground-light.ts'
import {nightFactor} from '../src/render/sky.ts'

const at=t=>nightFactor(15.9+t/110)
const flat={x:127.7,z:-229.1},kerb={x:27,z:-8.71}
function lamps(p,night,lamp){
  p.begin(night,0)
  p.street({obstacles:[],lamps:[lamp]},[],[],lamp)
  p.end()
}
function active(scene){
  const out=[]
  scene.traverseVisible(m=>{if(m.isMesh&&(!m.isInstancedMesh||m.count))out.push(m)})
  return out
}
for(const failure of [false,true])test('load the first dusk spill on both ground receivers, then restore daylight'+(failure?' after an error':''),t=>{
  const scene=new Scene(),p=new ContactPools(scene),camera=new PerspectiveCamera(),focus=new Vector3(24,1.37,-10.17)
  t.after(()=>p.dispose())
  lamps(p,at(135.517),flat)
  assert.ok(at(135.517)<.02&&at(135.533)>.02)
  assert.deepEqual(active(scene),[])
  const warmed=new Set(),clip=new Vector4()
  let draws=0,enabled=false
  const renderer={getScissor:v=>v.copy(clip),getScissorTest:()=>enabled,setScissorTest:v=>{enabled=v},
    setScissor:(...args)=>args.length===1?clip.copy(args[0]):clip.set(...args),
    render(){
      assert.ok(enabled&&clip.equals(new Vector4(0,0,1,1)))
      draws++
      for(const mesh of active(scene)){
        assert.equal(mesh.material.map,p.spill.material.map)
        if(mesh.isInstancedMesh)assert.ok(mesh.instanceColor)
        else{
          assert.ok(mesh.geometry.getAttribute('color'))
          assert.ok(mesh.geometry.drawRange.count>=3)
        }
        warmed.add(mesh.material)
      }
      if(failure)throw Error('device lost')
    }}
  const draw=()=>prepareArrivalView({renderer,scene,camera},focus,()=>{})
  const run=()=>p.prepareDusk(draw)
  if(failure)assert.throws(run,/device lost/)
  else run()
  assert.equal(draws,failure?1:3)
  assert.equal(warmed.size,2)
  assert.deepEqual(active(scene),[])
  assert.equal(p.spill.count,0)
  for(const lamp of [flat,kerb,flat]){
    lamps(p,at(135.533),lamp)
    const [mesh,...extras]=active(scene)
    assert.equal(extras.length,0)
    assert.equal(mesh===p.spill,lamp===flat)
    assert.ok(warmed.has(mesh.material))
    assert.ok(Math.abs(mesh.material.opacity-.17*at(135.533))<1e-8)
  }
  p.dispose();assert.equal(scene.children.length,0)
})
test('warming must never displace an already enabled street or a live colour buffer',t=>{
  const scene=new Scene(),p=new ContactPools(scene)
  t.after(()=>p.dispose())
  for(const lamp of [flat,kerb]){
    lamps(p,1,lamp)
    const live=active(scene),colour=p.spill.instanceColor.array.slice(),matrices=p.spill.instanceMatrix.array.slice()
    let draws=0
    p.prepareDusk(()=>{draws++;assert.deepEqual(active(scene),live)})
    assert.equal(draws,1)
    assert.deepEqual(active(scene),live)
    assert.equal(p.spill.count,1)
    assert.deepEqual(p.spill.instanceColor.array,colour)
    assert.deepEqual(p.spill.instanceMatrix.array,matrices)
  }
})

for(const failure of [false,true])test('ban a first flat contact compile on leaving Roma'+(failure?' even after a failed warm draw':''),t=>{
  const scene=new Scene(),p=new ContactPools(scene),driver={x:24,y:.105,z:-10.56,yaw:Math.PI/2}
  t.after(()=>p.dispose())
  const show=at=>{
    p.begin(0,0)
    p.person(at,at.y)
    p.person({...at,x:at.x+1},at.y)
    p.end()
  }
  show(driver)
  const [daylight]=active(scene),matrices=p.contact.instanceMatrix.array.slice()
  assert.equal(daylight.name,'Contact penumbra · ground')
  assert.equal(p.contact.visible,false)
  const warmed=new Set()
  const run=()=>p.prepareDusk(()=>{
    for(const m of active(scene))warmed.add(m.material)
    if(failure)throw Error('device lost')
  })
  if(failure)assert.throws(run,/device lost/)
  else run()
  assert.deepEqual(active(scene),[daylight])
  assert.equal(p.contact.count,2)
  assert.equal(p.contact.instanceColor,null)
  assert.deepEqual(p.contact.instanceMatrix.array,matrices)
  assert.ok(warmed.has(daylight.material))
  show({...driver,x:139.1,z:-64.4,y:0})
  assert.deepEqual(active(scene),[p.contact])
  assert.ok(warmed.has(p.contact.material),'flat contact program was not warmed before leaving the Roma receiver')
})
