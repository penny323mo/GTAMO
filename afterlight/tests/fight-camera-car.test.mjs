import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
// The player has a parked car right behind and an opponent in front.
function look(overCars){
 const items=[{x:0,z:-1.75,yaw:Math.PI/2,width:1.82,depth:4.48,height:1.5}],rig=new ChaseCamera(),camera=new PerspectiveCamera(59,844/390,.055,6200),focus=new Vector3()
 const p={x:0,y:0,z:0,ground:0,yaw:0,speed:0},opponent={x:0,y:0,z:1.2};let top=0
 for(let i=0;i<120;i++){rig.update(camera,focus,p,{yaw:0,pitch:.08,opponent,overCars},1,items,1/60);if(i>60)top=Math.max(top,rig.pitch)}
 return {top,rig,camera}
}
test('a car behind the player does not send the fight camera overhead',()=>{
 const before=look(false),now=look(true)
 assert.ok(now.rig.safe);assert.ok(now.top<before.top-.08||now.rig.arm>before.rig.arm+.5,JSON.stringify([before.top,now.top,before.rig.arm,now.rig.arm]))
 assert.ok(now.top<.75,String(now.top));assert.ok(now.camera.position.y>1.5)
})
