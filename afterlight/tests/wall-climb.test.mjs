import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker as Player} from '../src/sim/walk.ts'
import {WallClimb,highest,lowest} from '../src/sim/wall-climb.ts'
import {blocks,terraces} from '../src/city/barra-hill.ts'
await Physics.init()
const world=boxes=>{const p=new Physics();p.everywhere=true;p.replace(boxes);return p}
const up=(physics,p,yaw)=>{const top=physics.ledgeAhead(p,yaw,lowest,highest);if(!top)return false
  const c=new WallClimb();c.start(p,yaw,top);let last=p.y
  for(let i=0;i<200;i++){const at={x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:0},done=c.step(at,1/60);assert.ok(at.y>=last-.001&&at.y-last<.14,'no leap');last=at.y;if(done){p.mount(at.x,at.y,at.z);break}p.x=at.x;p.y=at.y;p.z=at.z}
  for(let i=0;i<20;i++)p.step({yaw,forward:0,right:0,groundResponse:'direct'},1/60);return true}
test('a wall within reach is climbed and stood on, a taller one is not',()=>{
  for(const [height,ok] of [[1.2,true],[1.8,true],[2.4,true],[2.9,false],[.3,false]]){
    const physics=world([{x:0,z:3,width:4,depth:3,height,base:0,yaw:0}]),p=new Player(physics,0,1);p.yaw=0
    assert.equal(up(physics,p,0),ok,`${height}`);if(ok){assert.ok(Math.abs(p.y-height)<.05,`${p.y}`);assert.notEqual(p.action,'jump')}
  }
})
test('nobody is pushed through a ceiling or into a second wall',()=>{
  const wall={x:0,z:3,width:4,depth:3,height:1.6,base:0,yaw:0}
  for(const over of [{x:0,z:3,width:4,depth:3,height:1,base:2.8,yaw:0},{x:0,z:3.2,width:4,depth:3,height:3,base:1.6,yaw:0}]){
    const physics=world([wall,over]);assert.equal(physics.ledgeAhead(new Player(physics,0,1),0,lowest,highest),undefined)}
})
test('Barra hill can be climbed from the street to the top',()=>{
  const physics=world(blocks),p=new Player(physics,-2145,-440),yaw=Math.atan2(-2113+2145,-480+440);p.yaw=yaw;let climbs=0
  for(let i=0;i<3600&&p.y<terraces.at(-1).height-.1;i++){p.step({yaw,forward:1,right:0,run:true,groundResponse:'direct'},1/60);if(up(physics,p,yaw))climbs++}
  assert.equal(climbs,terraces.length);assert.ok(Math.abs(p.y-terraces.at(-1).height)<.1,`${p.y}`)
})
