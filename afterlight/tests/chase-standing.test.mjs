import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera,indexSolids,intersects} from '../src/render/chase.ts'
import {StandingCars} from '../src/render/standing-cars.ts'

const size={half:2.25,side:.935},player={x:0,y:0,z:0,ground:0,yaw:0,speed:0}
const car=(x,z,speed=0,yaw=0)=>({x,y:0,z,yaw,speed,kind:'car'})
function view(cars){
 const rig=new ChaseCamera(),cam=new PerspectiveCamera(56,844/390,.055,6200),focus=new Vector3(),near=new StandingCars(),fixed=[]
 for(let i=0;i<150;i++){rig.standing=near.update(player,cars.map(at=>({at,size})));rig.update(cam,focus,player,{yaw:0,pitch:.1},1,fixed,1/60)}
 return cam.position
}
test('a stopped car between the camera and the player is looked round',()=>{
 const blocked=car(-.3,-2.9,0,Math.PI/2),[box]=indexSolids([{x:-.3,z:-2.9,yaw:Math.PI/2,width:1.87,depth:4.5,base:0,height:1.46}])
 const shut=eye=>intersects(box,eye,player,.3,1.8,.05)
 assert.ok(shut(view([])),'the car would hide the player')
 assert.ok(!shut(view([blocked])),'the player is still hidden')
})
test('passing traffic never moves the camera, and a crawl does not flick a car in and out',()=>{
 const still=view([]).clone(),passing=view([car(-.3,-2.9,8,Math.PI/2)])
 assert.ok(still.distanceTo(passing)<1e-9)
 const near=new StandingCars(),at=car(0,-3),list=()=>near.update(player,[{at,size}]).length
 at.speed=.8;assert.equal(list(),0);at.speed=0;assert.equal(list(),1);at.speed=.8;assert.equal(list(),1);at.speed=2;assert.equal(list(),0)
})
test('a moving bus counts once the lens is inside it, and until the lens is clear',()=>{
 const near=new StandingCars(),bus={x:0,y:0,z:-4,yaw:0,speed:5,kind:'bus'},shape={half:5.3,side:1.45},list=eye=>near.update(player,[{at:bus,size:shape}],eye).length
 assert.equal(list({x:4,y:2,z:-4}),0,'driving past');assert.equal(list({x:.5,y:2.4,z:-6}),1);assert.equal(list({x:2.2,y:2.4,z:-6}),1,'not dropped at the edge')
 assert.equal(list({x:3.4,y:2.4,z:-6}),0);assert.equal(list({x:.5,y:5,z:-6}),0,'over the roof')
 assert.ok(near.update(player,[{at:{...bus,speed:0},size:shape}])[0].height>=3.24,'as tall as the bus is drawn')
})
