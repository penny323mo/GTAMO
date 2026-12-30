import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'

function drive({chased=false,blocks=[],seconds,at}){
 const camera=new PerspectiveCamera(59,844/390,.055,6200),focus=new Vector3(),boom=new MotorCamera()
 boom.chased=chased
 let ext=0,way=0,turns=0,step=0,last,climb=0
 for(let i=0;i<seconds*60;i++){
  const {v,cars=[]}=at(i/60)
  boom.follow(camera,focus,{y:.1,yaw:0,width:1.8,length:4.72,kind:'car',...v},blocks,[],1/60,cars)
  const y=camera.position.y
  if(last!==undefined&&i>60){
   step=Math.max(step,Math.abs(y-last));climb+=Math.abs(y-last)
   if(way>=0?y<ext-.35:y>ext+.35){if(way)turns++;way=way>=0?-1:1;ext=y}else ext=way>=0?Math.max(ext,y):Math.min(ext,y)
  }else ext=y
  last=y
 }
 return {turns,step,climb}
}

test('a police car closing and dropping back does not make the lens nod',()=>{
 // The gap swings between touching distance and well clear every three seconds.
 const at=t=>({v:{x:0,z:12*t,speed:12},cars:[{x:.3,y:.1,z:12*t-8.2-3.4*Math.sin(t*2.1),yaw:0,speed:12-7.1*Math.cos(t*2.1),kind:'car'}]})
 const loose=drive({seconds:30,at}),calm=drive({chased:true,seconds:30,at})
 assert.ok(loose.turns>=8);assert.ok(calm.turns<=2,calm.turns+' reversals');assert.ok(calm.climb<loose.climb*.4)
})
test('backing up to a wall raises the lens without hopping between fixed angles',()=>{
 for(const yaw of [0,.35,.7]){
  const blocks=[{x:0,z:-9,width:40,depth:2,height:30,base:0,yaw:0}]
  const at=t=>{const d=Math.min(4.6,t*1.3);return {v:{x:-Math.sin(yaw)*d,z:-Math.cos(yaw)*d,yaw,speed:d<4.6?-1.3:0}}}
  const r=drive({blocks,seconds:8,at})
  assert.ok(r.step<.35,'one frame moved '+r.step);assert.ok(r.turns<=2,r.turns+' reversals')
 }
})
