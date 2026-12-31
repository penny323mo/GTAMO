import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
const camera=()=>new PerspectiveCamera(60,16/9,.055,6200)
const hero={x:0,y:0,z:0,ground:0,yaw:0,speed:0},look={yaw:0,pitch:.12}
test('shaking the picture never moves the boom',()=>{
 const a=camera(),b=camera(),one=new ChaseCamera(),two=new ChaseCamera(),f=new Vector3(),g=new Vector3()
 for(let i=0;i<200;i++){
  one.update(a,f,hero,look,1,[],1/60);two.update(b,g,hero,look,1,[],1/60)
  assert.ok(a.position.distanceTo(b.position)<1e-9,'drift at '+i);one.nudge(a,.04*Math.sin(i),.03)
 }
})
test('a camera placed by somebody else is taken from where it was put',()=>{
 const a=camera(),b=camera(),one=new ChaseCamera(),two=new ChaseCamera(),f=new Vector3()
 for(const [c,v] of [[one,a],[two,b]]){c.update(v,f,hero,look,1,[],1/60);if(c===one)c.nudge(v,.04,0);v.position.set(.3,2,-3);c.update(v,f,hero,look,1,[],1/60)}
 assert.ok(a.position.distanceTo(b.position)<1e-9)
})
