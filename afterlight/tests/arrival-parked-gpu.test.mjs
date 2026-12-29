import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {prepareArrivalView} from '../src/render/arrival-view.ts'
import {createParked} from '../src/roma/parked.ts'
import {romaCurb} from '../src/roma/furnish.ts'
import {romaParking} from '../src/roma/parked-layout.ts'

const focus=new Vector3(24,1.3680560311009486,-10.17)
const start=new Vector3(20.16729200133951,2.0101261665669705,-10.17)
const shape=fleet=>fleet.children.filter(o=>o.visible).map(o=>[
  o.name,o.count,o.isInstancedMesh?Array.from(o.instanceMatrix.array.slice(0,o.count*16)):o.matrix.toArray(),
  o.morphTexture&&Array.from(o.morphTexture.image.data.slice(0,2*o.count))])
for(const gpu of [false,true])for(const fail of [false,true]){
  test('only WebGPU loading views prepare the nearby parked saloon and restore live LOD '+gpu+' / '+fail,t=>{
    const all=romaParking(romaCurb)
    const b1=all.find(s=>s.seed===6601)
    const fleet=createParked([b1,{...b1,x:100,seed:8032,style:1}])
    t.after(()=>fleet.dispose())
    const camera=new PerspectiveCamera(59,951/585,.055,6200),scene=new Scene()
    camera.position.copy(start)
    camera.lookAt(focus);camera.updateMatrixWorld()
    scene.add(fleet)
    fleet.restoreDamage(6601,.36)
    fleet.update(start,0,0)
    const live=shape(fleet),solids=structuredClone(fleet.colliders)
    const sample=fleet.driveSample(true),parts=sample.children.slice()
    const warm=new Set(),clip=new Vector4()
    let scissor=false,draws=0
    const renderer={
      isWebGLRenderer:!gpu,isWebGPURenderer:gpu,compile(){},
      getScissor:v=>v.copy(clip),getScissorTest:()=>scissor,setScissorTest:v=>{scissor=v},
      setScissor:(...args)=>args.length===1?clip.copy(args[0]):clip.set(...args),
      render(){
        assert.ok(scissor&&clip.equals(new Vector4(0,0,1,1)))
        draws++
        for(const o of fleet.children)if(o.visible){
          assert.ok(!o.name.includes('car.1.2.'),'no distant style warmup')
          warm.add(o)
        }
        if(fail&&draws===3)throw Error('lost device')
      }}
    const run=()=>prepareArrivalView({renderer,camera,scene},focus,
      nearby=>fleet.update(camera.position,0,0,nearby),sample)
    if(fail)assert.throws(run,/lost device/)
    else run()
    assert.equal(draws,3)
    assert.deepEqual(shape(fleet),live)
    assert.deepEqual(fleet.colliders,solids)
    assert.equal(fleet.active,undefined)
    assert.equal(sample.parent,null)
    assert.deepEqual(sample.children,parts)
    const near=fleet.children.filter(o=>o.name.includes('car.0.2.'))
    assert.equal(near.length,3)
    fleet.update(new Vector3(30.63,1.78,-10.22),0,0)
    assert.ok(near.every(o=>!o.visible))
    fleet.update(new Vector3(30.62,1.78,-10.15),0,0)
    assert.ok(near.every(o=>o.visible))
    assert.equal(near.filter(o=>warm.has(o)).length,gpu?3:0)
    const coat=near.find(o=>o.morphTexture)
    assert.ok(Math.abs(coat.morphTexture.image.data[1]-.36)<1e-6)
    assert.ok(coat.castShadow&&coat.receiveShadow)
  })
}
test('WebGPU must see the parked depth and both paint variants together before the first shadow pass',t=>{
  const b1=romaParking(romaCurb).filter(p=>p.seed===6601)
  const fleet=createParked(b1),scene=new Scene(),camera=new PerspectiveCamera(59,951/585,.055,6200)
  scene.add(fleet)
  t.after(()=>fleet.dispose())
  camera.position.copy(start);camera.lookAt(focus);camera.updateMatrixWorld()
  fleet.update(start,0,0)
  const live=shape(fleet)
  let side=0
  const renderer={isWebGPURenderer:true,getScissor:v=>v,getScissorTest:()=>false,
    setScissorTest(){},setScissor(){},render(){
      if(!side++){
        for(const detail of [1,2]){
          const coat=fleet.getObjectByName('roma.parked.car.0.'+detail+'.coat')
          assert.ok(coat.visible&&coat.castShadow&&coat.count===1,
            'first shadow pass did not receive tier '+detail)
        }
      }
    }}
  prepareArrivalView({renderer,camera,scene},focus,nearby=>fleet.update(camera.position,0,0,nearby))
  assert.equal(side,3)
  assert.deepEqual(shape(fleet),live)
})
test('restore active counts without a camera change and keep the selected bay empty',t=>{
  const placements=romaParking(romaCurb).filter(p=>p.seed===6601||p.seed===6604)
  const fleet=createParked(placements)
  t.after(()=>fleet.dispose())
  const start=new Vector3(30.7,1.92,-10.14)
  const target=fleet.take(6601)
  assert.ok(target)
  fleet.update(start,0,0)
  const before=shape(fleet)
  fleet.update(start,0,0,true)
  const warm=shape(fleet)
  assert.ok(!warm.some(([n])=>n.startsWith('roma.parked.car.0.2.')))
  assert.ok(warm.some(([n])=>n.startsWith('roma.parked.car.1.2.')))
  fleet.update(start,0,0)
  assert.deepEqual(shape(fleet),before)
  assert.equal(fleet.active,target)
})
test('only the first scissored pass submits the near off-axis saloon and restores culling',t=>{
  const placements=romaParking(romaCurb).filter(p=>p.seed===6601)
  const fleet=createParked(placements),scene=new Scene(),camera=new PerspectiveCamera(59,951/585,.055,6200)
  t.after(()=>fleet.dispose())
  scene.add(fleet)
  camera.position.copy(start);camera.lookAt(focus);camera.updateMatrixWorld()
  fleet.update(start,0,0)
  const close=fleet.children.filter(o=>o.name.includes('car.0.2.'))
  const other=fleet.children.filter(o=>!close.includes(o)),saved=other.map(o=>o.frustumCulled)
  assert.equal(close.length,3)
  assert.ok(close.every(o=>o.frustumCulled))
  let passes=0
  const renderer={isWebGPURenderer:true,getScissor:v=>v,getScissorTest:()=>false,
    setScissorTest(){},setScissor(){},render(){
      if(!passes++)assert.ok(close.every(o=>o.visible&&!o.frustumCulled),'the off-axis finish is still cold')
      else assert.ok(close.every(o=>!o.visible&&o.frustumCulled))
      assert.deepEqual(other.map(o=>o.frustumCulled),saved)
    }}
  prepareArrivalView({renderer,camera,scene},focus,nearby=>fleet.update(camera.position,0,0,nearby))
  assert.equal(passes,3)
  assert.ok(close.every(o=>!o.visible&&o.frustumCulled))
})
