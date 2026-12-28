import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4} from 'three'
import {prepareArrivalView} from '../src/render/arrival-view.ts'

for(const aspect of [.49,1.42,2.18])for(const fail of [false,true]){
 test('warm street restores projection, parked LOD and clipping at '+aspect+(fail?' on error':''),()=>{
  const camera=new PerspectiveCamera(61,aspect,.055,6200),scene={},focus=new Vector3(-3,1,7)
  camera.position.set(-6,2.1,9)
  camera.lookAt(focus);camera.updateMatrixWorld()
  const before=camera.clone(),initial=new Vector4(13,5,601,303)
  const clip=initial.clone(),calls=[],views=[]
  let enabled=fail
  const renderer={
   getScissor:v=>v.copy(clip),getScissorTest:()=>enabled,
   setScissorTest:v=>{enabled=v},
   setScissor:(...a)=>{if(a.length===1)clip.copy(a[0]);else clip.set(...a)},
   render:(world,cam)=>{
    assert.equal(world,scene)
    assert.equal(cam,camera)
    assert.ok(views.at(-1).equals(cam.position))
    assert.ok(enabled&&clip.equals(new Vector4(0,0,1,1)))
    assert.ok(Math.tan(cam.fov*Math.PI/360)*cam.aspect>=1.95)
    calls.push(cam.position.clone())
    if(fail&&calls.length===2)throw Error('device lost')
   }
  }
  const run=()=>prepareArrivalView({camera,renderer,scene},focus,()=>views.push(camera.position.clone()))
  if(fail)assert.throws(run,/device lost/)
  else run()
  assert.equal(enabled,fail)
  assert.ok(clip.equals(initial))
  assert.deepEqual(camera.position.toArray(),before.position.toArray())
  assert.deepEqual(camera.quaternion.toArray(),before.quaternion.toArray())
  assert.deepEqual(camera.projectionMatrix.toArray(),before.projectionMatrix.toArray())
  assert.deepEqual(camera.matrixWorldInverse.toArray(),before.matrixWorldInverse.toArray())
  assert.equal(calls.length,fail?2:3)
  assert.equal(views.length,calls.length+1)
  assert.ok(views.at(-1).equals(before.position))
  for(const [j,eye] of calls.entries()){
   const expected=before.position.clone().sub(focus).applyAxisAngle(new Vector3(0,1,0),[Math.PI,Math.PI/2,-Math.PI/2][j]).add(focus)
   assert.ok(eye.distanceTo(expected)<1e-6)
  }
 })
}
