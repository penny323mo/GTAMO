import test from 'node:test'
import assert from 'node:assert/strict'
import {Resident} from '../src/life/traffic.ts'
import {partCompany,shoulder} from '../src/life/shoulders.ts'
const plan={id:1,kind:'walk',x:0,z:0,ux:1,uz:0,length:40,min:-1,max:1,score:0}
const player={x:500,y:0,z:500,yaw:0,speed:0,driving:false}
/** Two friends and somebody coming the other way; how long any two share a place. */
function stroll(part,open=(x,z)=>Math.abs(z)<1.6){
 const a=new Resident(plan,11,.2),b=new Resident(plan,12,.2);assert.ok(b.join(a))
 const all=[a,b,...[21,22,23,24].map((id,i)=>new Resident(plan,id,.35+i*.12))];let shared=0
 for(const r of all){r.open=open;r.onward=()=>undefined}
 for(let t=0;t<40;t+=1/30){
  for(const r of all)r.advance(1/30,t,player,[],all,[])
  if(part)partCompany(all,1/30)
  for(let i=0;i<all.length;i++){assert.ok(open(all[i].x,all[i].z)||Math.abs(all[i].z)<1.65,'pushed off the pavement');for(let j=0;j<i;j++)if(Math.hypot(all[i].x-all[j].x,all[i].z-all[j].z)<.4)shared++}
 }
 return shared/30
}
test('people on one pavement do not share a place for long',()=>{
 const before=stroll(false),after=stroll(true)
 assert.ok(before>1,'nothing to put right: '+before);assert.ok(after<before*.25,before+' -> '+after)
})
test('two people on the very same spot come apart, held ones stay',()=>{
 const two=()=>[new Resident(plan,31,.5),new Resident(plan,32,.5)].map(r=>{r.open=()=>true;r.x=20;r.z=0;return r})
 const q=two();q[1].shove(q[0].x-q[1].x,q[0].z-q[1].z);for(let k=0;k<60;k++)partCompany(q,1/30)
 assert.ok(Math.hypot(q[0].x-q[1].x,q[0].z-q[1].z)>shoulder*.85)
 const h=two(),x=h[0].x;partCompany(h,1/30,()=>true);assert.equal(h[0].x,x)
})
