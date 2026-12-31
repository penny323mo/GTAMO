import test from 'node:test'
import assert from 'node:assert/strict'
import {StridePace,paceStep,paces} from '../src/sim/stride-pace.ts'
import {FigureGait} from '../src/actors/figure-gait.ts'
import {Walker} from '../src/sim/walk.ts'
const dt=1/60,open={move:(_,m)=>({...m}),railAhead(){},walkableTop(){},isClear:()=>true}
const run=(s,n,push,tap=false,down=false)=>{let v=0;for(let i=0;i<n;i++)v=s.update(push,tap&&!i,down,dt);return v}
test('a full push jogs, a light one walks, and neither mixes two recorded gaits',()=>{
 const s=new StridePace();assert.equal(run(s,5,1),paces.jog);assert.ok(run(new StridePace(),5,.4)<=paces.walk)
 for(let p=.1;p<=1;p+=.02){const w=FigureGait.shares(new StridePace().update(p,false,false,dt));assert.ok(Math.max(...w)>.82,`${p} ${w}`)}
 // No flicker from thumb tremor at the step between walking and jogging.
 let changes=0,last=0;for(let i=0;i<200;i++){const v=s.update(.66+.04*Math.sin(i),false,false,dt);if(last&&Math.abs(v-last)>1)changes++;last=v}assert.equal(changes,0)
})
test('a tap keeps sprinting until the stick is let go, a second tap or a long hold ends it',()=>{
 let s=new StridePace();run(s,3,1,true,true);assert.equal(run(s,60,1),paces.sprint);assert.equal(run(s,30,0),0);assert.equal(run(s,5,1),paces.jog)
 s=new StridePace();run(s,3,1,true,true);run(s,20,1);run(s,3,1,true,true);assert.equal(run(s,5,1),paces.jog)
 s=new StridePace();run(s,60,1,true,true);assert.equal(run(s,2,1),paces.jog)
})
test('the body gathers speed, takes room to stop and swings wide only at a sprint',()=>{
 const go=(goal,n,from=[0,0],aim=[0,1])=>{let s={vx:from[0],vz:from[1],yaw:Math.atan2(from[0],from[1])},x=0,z=0;for(let i=0;i<n;i++){s=paceStep(s.vx,s.vz,s.yaw,...aim,goal,dt);x+=s.vx*dt;z+=s.vz*dt}return {...s,v:Math.hypot(s.vx,s.vz),x,z}}
 assert.ok(go(paces.jog,12).v<paces.jog&&go(paces.jog,24).v>3.3);assert.ok(go(paces.sprint,30).v<5&&go(paces.sprint,70).v>5.9)
 const stop=go(0,60,[0,6]);assert.equal(stop.v,0);assert.ok(stop.z>1.3&&stop.z<2.4,String(stop.z));assert.ok(go(0,60,[0,3.4]).z<.8)
 const corner=v=>go(v,70,[0,v],[1,0]);assert.ok(corner(6).z>corner(3.4).z&&corner(6).z<1.7,String(corner(6).z));assert.ok(corner(3.4).x>2.6);assert.ok(Math.abs(corner(6).yaw-Math.PI/2)<.02)
 const back=go(3.4,50,[0,3.4],[0,-1]);assert.ok(back.vz<-3.2&&back.z<.6,JSON.stringify(back))
})
test('the walker uses the pace, faces its way and stays out of a wall',()=>{
 const w=new Walker(open,0,0);w.yaw=0;for(let i=0;i<60;i++)w.step({yaw:0,forward:1,right:0,groundResponse:'capture',pace:3.4},dt)
 assert.ok(Math.abs(w.speed-3.4)<.05,String(w.speed));assert.equal(w.action,'run');for(let i=0;i<60;i++)w.step({yaw:0,groundResponse:'capture',pace:0},dt);assert.equal(w.speed,0);assert.equal(w.action,'idle')
 const wall=new Walker({...open,move:(p,m)=>({...m,z:Math.min(m.z,1-p.z)})},0,0);wall.yaw=0;for(let i=0;i<90;i++)wall.step({yaw:0,forward:1,groundResponse:'capture',pace:6},dt);assert.ok(wall.z<=1.0001&&wall.speed<.1)
})
test('a sprint is driven from a lower chest than a jog, with the head still up',async()=>{
 const {readFile}=await import('node:fs/promises'),{readMotions}=await import('../src/actors/figure-gait.ts'),{Quaternion,Vector3}=await import('three')
 const b=await readFile('public/assets/people-motion.bin'),set=readMotions(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
 const chest=speed=>{const g=new FigureGait(set,'m');let sum=0,head=0;for(let i=0;i<240;i++){g.update({time:i/60,speed,yaw:0});if(i<120)continue
  const q=new Quaternion();for(const n of ['Hips','Spine','Spine1','Spine2'])q.multiply(g.rotation[set.bones.indexOf(n)]);const v=new Vector3(0,1,0).applyQuaternion(q);sum+=Math.atan2(v.z,v.y)
  for(const n of ['Neck','Head'])q.multiply(g.rotation[set.bones.indexOf(n)]);const h=new Vector3(0,1,0).applyQuaternion(q);head+=Math.atan2(h.z,h.y)}return [sum/120,head/120]}
 const jog=chest(paces.jog),sprint=chest(paces.sprint)
 assert.ok(sprint[0]-jog[0]>.2,`chest ${jog[0].toFixed(2)} to ${sprint[0].toFixed(2)}`)
 assert.ok(sprint[1]-jog[1]<(sprint[0]-jog[0])*.8,`head ${jog[1].toFixed(2)} to ${sprint[1].toFixed(2)}`)
})
