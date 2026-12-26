import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {baseLook} from '../src/actors/appearance.ts'
import {tailor} from '../src/actors/body.ts'
import {createEncounterPose,THROW_DURATION,THROW_RELEASE} from '../src/actors/encounter-pose.ts'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'

await Physics.init()
test('the point returned at 0.4 s coincides with the true released rigid body at 30, 60 and 120 Hz and cannot cross a wall',()=>{
 const physics=new Physics(),props=createThrowables({physics}),a=actor(baseHeight).rig,o=createEncounterPose(a)
 try{
   for(const hz of [30,60,120])for(const kind of ['can','bin','crate'])for(const block of [false,true]){
     o.reset();props.reset()
     const item=props.items.find(i=>i.kind===kind&&i.position.z<0)
     const p={x:item.position.x-.31,y:.105,z:item.position.z,yaw:Math.PI/2,speed:0}
     const wall={x:p.x+.79,z:p.z,width:.035,depth:4,height:3,yaw:0,base:0}
     physics.replace(block?[wall]:[])
     a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=p.yaw
     assert.ok(props.pickup(p));assert.equal(props.held,item)
     const frames=hz*THROW_DURATION,release=frames*THROW_RELEASE
     let released
     for(let i=-hz/5;i<=frames;i++){
       const step=1/hz
       a.pose({time:(i+hz/5)/hz,speed:0,action:'idle'})
       const grip=o.apply(step,undefined,i<0?{kind}:{kind,phase:i/frames})
       props.step(step,p,[],grip)
       if(!block&&i<=release)assert.ok(grip.distanceTo(item.position)<1e-5,'grip separated')
       if(i===release){
         released=item.position.clone()
         assert.ok(props.throw(p.yaw))
         assert.equal(item.state,'air')
         assert.ok(released.distanceTo(item.position)<1e-6,'release displaced body')
         assert.ok(item.velocity.x>5)
       }
       if(i>release)assert.equal(grip,undefined)
       if(block)assert.ok(item.position.x<wall.x,'held or released item crossed wall')
     }
     if(!block)assert.ok(item.position.x>released.x+.5,'release did not travel')
   }
 }finally{a.dispose();props.dispose();physics.dispose()}
})
test('the dressed lead’s shoulder remains covered during overhead can release',()=>{
 const {root,rig:a}=actor(1.79),o=createEncounterPose(a)
 // Restore the same fitting as the default Lead on a private copy of the GLB vertices.
 root.traverse(node=>{if(node.geometry)node.geometry=node.geometry.clone()})
 tailor(root).fit(baseLook)
 const cloth=root.getObjectByName('Polo'),skin=root.getObjectByName('BodySkin')
 const c=new PerspectiveCamera(32,432/504,.027,16)
 c.position.set(0,1.211,4.063);c.lookAt(0,.92,.153);c.updateMatrixWorld(true)
 const ray=new Raycaster(),ndc=new Vector2()
 try{
  for(let i=-18;i<=24;i++){
   a.pose({time:(i+24)/60,action:'idle',speed:0})
   o.apply(1/60,undefined,i<0?{kind:'can'}:{kind:'can',phase:i/48})
  }
  root.updateMatrixWorld(true)
  // Front camera, points inside the observed patch below the collar.
  for(const [x,y] of [[202,193],[204,194],[206,195],[205,197],[208,193]]){
    ray.setFromCamera(ndc.set(x/216-1,1-(y-56)/252),c)
    const hit=ray.intersectObjects([skin,cloth],false)[0]
    assert.equal(hit?.object.name,'Polo','visible shoulder at '+x+', '+y)
  }
 }finally{a.dispose()}
})
