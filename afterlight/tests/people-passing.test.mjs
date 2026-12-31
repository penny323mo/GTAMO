import test from 'node:test'
import assert from 'node:assert/strict'
import {Resident} from '../src/life/traffic.ts'
import {residentFigure,unlike} from '../src/actors/cast.ts'

const line=(id,flip=false)=>({id,kind:'walk',x:flip?20:0,z:0,ux:flip?-1:1,uz:0,length:20,min:0,max:0,score:0})
const player={x:500,y:0,z:500,yaw:0,speed:0,driving:false}
/** Two people meeting on a footway drawn as a line without any width. */
function meet(open,flip){
 const find=(plan,way)=>{for(let id=1;;id++){const r=new Resident(plan,id,.3);if(Math.sin(r.yaw)*way>.9)return id}}
 const pa=line(1),pb=line(flip?2:1,flip),a=new Resident(pa,find(pa,1),.3),b=new Resident(pb,find(pb,-1),flip?.3:.7),all=[a,b]
 for(const r of all){r.onward=()=>undefined;if(open)r.open=open}
 let gap=Infinity,still=0,passed=0
 for(let t=0;t<9;t+=1/60){
  for(const r of all){r.advance(1/60,t,player,[],all,[]);if(r.speed<.06&&r.activity==='avoid')still++}
  gap=Math.min(gap,Math.hypot(a.x-b.x,a.z-b.z));if(a.x>b.x+1&&!passed)passed=t
 }
 return {gap,still:still/60,passed}
}
for(const flip of [false,true])test('two people meeting on a narrow pavement pass each other'+(flip?', whichever way their lines are drawn':''),()=>{
 const m=meet((x,z)=>Math.abs(z)<.4,flip)
 assert.ok(m.passed>0&&m.passed<7,JSON.stringify(m));assert.ok(m.still<.6,JSON.stringify(m));assert.ok(m.gap>.42,'shoulders '+m.gap)
})
test('that meeting was a standstill before',()=>{const m=meet();assert.equal(m.passed,0);assert.ok(m.still>1,JSON.stringify(m))})
test('nobody arrives beside somebody with the same body and clothes while another is free',()=>{
 const others=[]
 for(let id=1;id<=7;id++){const variant=unlike(id,2,id*.5,0,others);const who=residentFigure(variant,id);assert.ok(!others.some(o=>residentFigure(o.variant,o.id)===who),who);others.push({id,variant,x:id*.5,z:0})}
 assert.equal(unlike(9,2,400,0,others),2)
})
