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
test('backed against a low wall the lens stays on the car side of it and looks along the car',()=>{
 // A wall the eye could pass over: from beyond it the coping hides the boot.
 for(const height of [3.2,30]){
  const wall={x:0,z:-9,width:40,depth:2,height,base:0,yaw:0}
  const camera=new PerspectiveCamera(59,844/390,.055,6200),focus=new Vector3(),boom=new MotorCamera();boom.closes=true
  let last,step=0,v
  for(let i=0;i<9*60;i++){
   const t=i/60,d=t<5?Math.min(5.6,t*1.4):Math.max(-14,5.6-(t-5)*(t-5)*2.4)
   v={x:0,y:.1,z:-d,yaw:0,speed:t<4?-1.4:t<5?0:(t-5)*4.8,width:1.8,length:4.72,kind:'car'}
   boom.follow(camera,focus,v,[wall],[],1/60,[])
   if(last&&i>60)step=Math.max(step,camera.position.distanceTo(last)-Math.abs(v.speed)/60)
   last=camera.position.clone()
   if(i===295){
    assert.ok(camera.position.z>-8,'the eye is over the wall at '+camera.position.z)
    const look=new Vector3();camera.getWorldDirection(look);assert.ok(look.y>-.62,'looks almost straight down '+look.y);assert.ok(look.z>.7)
   }
  }
  assert.ok(step<.3,'one frame moved '+step);assert.ok(v.z-camera.position.z>5.5,'back to the open road view')
 }
})
test('backed right up to a wall the driver still sees the car, not a strip of its roof',()=>{
 const camera=new PerspectiveCamera(59,844/390,.055,6200),focus=new Vector3(),boom=new MotorCamera();boom.closes=true
 const wall={x:0,z:-9,width:40,depth:2,height:30,base:0,yaw:0};let v
 for(let i=0;i<7*60;i++){const t=i/60,d=Math.min(5.6,t*1.4);v={x:0,y:.1,z:-d,yaw:0,speed:d<5.6?-1.4:0,width:1.8,length:4.72,kind:'car'};boom.follow(camera,focus,v,[wall],[],1/60,[])}
 // Middle of the cabin, and both ends of the bonnet's edge.
 for(const [x,y,z] of [[0,1.4,0],[0,.8,0],[-.8,.8,2.2],[.8,.8,2.2]]){
  const q=new Vector3(v.x+x,v.y+y,v.z+z).project(camera);assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<.98,[x,y,z]+' at '+q.x.toFixed(2)+','+q.y.toFixed(2))
 }
 const road=new Vector3(v.x,v.y,v.z+22).project(camera);assert.ok(road.y<1,'and the road ahead '+road.y)
})
test('a car wedged across the bumper does not send the lens overhead',()=>{
 const steepest=level=>{
  const camera=new PerspectiveCamera(59,844/390,.055,6200),focus=new Vector3(),boom=new MotorCamera();boom.chased=true;boom.level=level
  let most=0
  for(let i=0;i<240;i++){
   const z=i*.12,v={x:0,y:.1,z,yaw:0,speed:7.2,width:1.8,length:4.72,kind:'car'}
   boom.follow(camera,focus,v,[],[],1/60,[{x:-1.1,y:.1,z:z-4.3,yaw:.5,speed:7.2,kind:'car'}])
   if(i>60)most=Math.max(most,Math.atan2(camera.position.y-focus.y,Math.hypot(camera.position.x-focus.x,camera.position.z-focus.z)))
  }
  return most*180/Math.PI
 }
 const before=steepest(false),now=steepest(true)
 assert.ok(before>38,'the case still bites: '+before);assert.ok(now<24,now+' degrees')
})
