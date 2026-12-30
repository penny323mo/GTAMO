import test from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {strideBrakeExtent} from '../src/sim/stride-stop.ts'

const open={move:(_,d)=>({...d}),railAhead:()=>undefined,walkableTop:()=>undefined,isClear:()=>true}
const input={yaw:0,groundResponse:'capture',strideBrake:true,recordedStop:true,bodyGround:()=>0,bodyRoom:()=>true}
const sprint=(scene=open,dt=1/60)=>{const w=new Walker(scene,0,0);w.yaw=0;for(let i=0;i<1.5/dt;i++)w.step({...input,forward:1,run:true},dt);return w}

for(const hz of [30,60,120])test('a sprint stops over the recorded distance at '+hz+' Hz',()=>{
 const dt=1/hz,w=sprint(open,dt),from=w.z,entry=w.speed;let t=0,last=entry,hardest=0
 while(w.speed>.02&&t<2){w.step(input,dt);t+=dt;hardest=Math.max(hardest,(last-w.speed)/dt);last=w.speed}
 assert.ok(Math.abs(w.z-from-strideBrakeExtent*entry/5.381)<.06,'metres '+(w.z-from))
 assert.ok(t>.5&&t<.72,'seconds '+t)
 assert.ok(hardest<36,'no instant halt, m/s2 '+hardest)
 for(let i=0;i<30;i++)w.step(input,dt)
 assert.equal(w.speed,0);assert.equal(w.action,'idle')
})
test('the stick takes over at once in the middle of a stop',()=>{
 const w=sprint();for(let i=0;i<9;i++)w.step(input,1/60)
 assert.ok(w.travel.strideStop&&w.speed>2)
 for(let i=0;i<15;i++)w.step({...input,forward:-1,run:true},1/60)
 assert.equal(w.travel.strideStop,undefined)
 const z=w.z;for(let i=0;i<20;i++)w.step({...input,forward:-1,run:true},1/60)
 assert.ok(w.z<z-.6,'running the other way '+(w.z-z))
})
test('without room for the step the short stop remains',()=>{
 const w=sprint(),from=w.z;for(let i=0;i<60;i++)w.step({...input,bodyRoom:()=>false},1/60)
 assert.equal(w.speed,0);assert.ok(w.z-from<.7)
})
test('a wall that appears during the stop is never entered',()=>{
 let wall=Infinity;const scene={...open,move:(p,d)=>({...d,z:Math.min(d.z,wall-p.z)})}
 const w=sprint(scene);w.step(input,1/60);wall=w.z+.4
 for(let i=0;i<90;i++)w.step(input,1/60)
 assert.ok(w.z<=wall+1e-9);assert.equal(w.speed,0)
})
