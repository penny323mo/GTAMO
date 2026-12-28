import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'

// A physical trunk below the lens is not enough. Independently pitch the
// eye through the low fork, without an active encounter or camera assist.
test('the movable eye cannot climb through a tilted primary fork at the lower Roma bend',t=>{
  const {zone,physics,player,close}=setup()
  t.after(close)
  const group=zone.roma.furnish,bark=group.children.filter(o=>o.name.startsWith('roma:bark:'))
  const collider=group.colliders.find(b=>b.x===27.75&&Math.abs(b.z+8.376)<.01)
  assert.ok(collider&&Math.abs(collider.height-2.2596)<1e-6&&Math.abs(collider.width-.38556)<1e-6)
  assert.ok(bark.some(o=>o.isInstancedMesh&&o.name==='roma:bark:2'))
  const yaw=Math.PI/2,ray=new Raycaster(),last=new Vector3(),focus=new Vector3(),target=new Vector3()
  let samples=0,hits=0,first,peak=0
  for(const [width,height] of [[669,867],[951,585]])for(const [x,z,stature] of
    [[31.65,-8.45,179],[31.47,-8.50,155],[31.65,-8.50,198]]){
    const {scale}=proportions({...baseLook,height:stature})
    const rig=new ChaseCamera(),cam=new PerspectiveCamera(width/height<.78?69:59,width/height,.055,6200)
    const y=walkFloor(x,z)??0
    player.place(x,z,y);player.yaw=yaw
    for(let i=0;i<=60;i++){
      const pitch=.08+i*.0065
      last.copy(cam.position)
      rig.update(cam,focus,player,{yaw,pitch},scale,zone.obstacles,1/60)
      assert.ok(rig.safe)
      if(i){
        const step=cam.position.distanceTo(last)
        peak=Math.max(peak,step)
        assert.ok(physics.sight(last,cam.position)+.001>=step)
      }
      group.update(cam.position,0,0);group.updateMatrixWorld(true)
      for(const side of [-.19,0,.19])for(const level of [.1,.45,.86,1.21,1.6,1.78]){
        target.set(x,y+stature/179*level,z+side).sub(cam.position)
        ray.near=cam.near;ray.far=target.length()
        ray.set(cam.position,target.normalize())
        const hit=ray.intersectObjects(bark,false)[0]
        samples++
        if(hit){
          hits++
          first??={x,z,stature,width,i,obstacle:hit.object.name,distance:hit.distance}
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({samples,hits,first,peak}))
  assert.equal(samples,2*3*61*18)
  assert.equal(hits,0)
  assert.ok(peak<.23)
})
