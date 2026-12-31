import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Quaternion,Vector3} from 'three'
import {Brace,brace} from '../src/actors/brace.ts'
import {paceStep,paces} from '../src/sim/stride-pace.ts'
function body(){
 const root=new Group(),all=[],bone=(name,parent,x,y,z)=>{const b=new Bone();b.name=name;b.position.set(x,y,z);parent.add(b);all.push(b);return b}
 const hips=bone('Hips',root,0,.95,0);bone('Spine1',hips,0,.25,0)
 for(const [s,x,step] of [['Left',.1,-.35],['Right',-.1,.3]]){const t=bone(s+'UpLeg',hips,x,0,0),k=bone(s+'Leg',t,0,-.44,.02);bone(s+'Foot',k,0,-.43,0);t.rotation.x=step;k.rotation.x=.3}
 return {root,all,get:n=>all.find(b=>b.name===n)}
}
/** Run at a pace, then ask for something else; the deepest give on the way. */
function run(from,goal,aim=[0,1]){
 const b=new Brace(body().all);let s={vx:0,vz:from,yaw:0},t=0,deep=0
 for(let i=0;i<20;i++)b.feel(t+=1/60,from,0)
 for(let i=0;i<90;i++){s=paceStep(s.vx,s.vz,s.yaw,...aim,goal,1/60);b.feel(t+=1/60,Math.hypot(s.vx,s.vz),s.yaw);deep=Math.max(deep,b.give)}
 return {deep,end:b.give}
}
test('a hard stop and a turn about bend the knees; a steady pace and a stroll do not',()=>{
 const sprint=run(paces.sprint,0),jog=run(paces.jog,0),about=run(paces.jog,paces.jog,[0,-1])
 for(const [n,r] of Object.entries({sprint,jog,about})){assert.ok(r.deep>.35,n+' '+r.deep);assert.ok(Math.abs(r.end)<.03,n+' ends '+r.end)}
 assert.ok(run(paces.jog,paces.jog).deep<.02);assert.ok(run(paces.jog,paces.sprint).deep<.02);assert.ok(run(paces.walk,0).deep<.45)
})
test('the hips sink while both feet stay exactly where the stride put them',()=>{
 const f=body(),b=new Brace(f.all);f.root.rotation.y=.7;let t=0
 for(let i=0;i<10;i++)b.feel(t+=1/60,6,.7);for(let v=6;v>3;v-=.2)b.feel(t+=1/60,v,.7)
 f.root.updateMatrixWorld(true);const at=n=>f.get(n).getWorldPosition(new Vector3()),q=n=>f.get(n).getWorldQuaternion(new Quaternion())
 const was=['LeftFoot','RightFoot'].map(n=>[at(n),q(n)]),hips=at('Hips').y;assert.ok(b.give>.4);b.apply(f.root)
 assert.ok(hips-at('Hips').y>brace.sink*.35)
 ;['LeftFoot','RightFoot'].forEach((n,i)=>{assert.ok(at(n).distanceTo(was[i][0])<.012,n+' moved '+at(n).distanceTo(was[i][0]));assert.ok(q(n).angleTo(was[i][1])<.02)})
})
