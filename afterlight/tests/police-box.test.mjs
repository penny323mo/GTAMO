import test from 'node:test'
import assert from 'node:assert/strict'
import {Police} from '../src/life/police.ts'
import {Patrol} from '../src/life/patrol.ts'
const orders=me=>({at:me,seen:true,stars:1,plan:()=>undefined,open:()=>true,clear:()=>true,ram(){},damage:()=>0})
const make=(me,x,z)=>{const line=[0,5,10].map(s=>({x,z:z+s,y:0,yaw:0,s,bend:0})),c=new Patrol(9e10,{id:1,metres:10,samples:line,points:line,stops:[],place:s=>({x,z:z+s,y:0,yaw:0,s,bend:0,edge:{road:{}}}),road:{}},orders(me));c.x=x;c.z=z;c.yaw=0;c.speed=8;return c}
test('a patrol car passes a limping suspect and stops across the front',()=>{
 const me={x:0,y:0,z:0,yaw:0,speed:8,driving:true,width:1.8,length:4.7,kind:'car'},c=make(me,0,-12);c.heads=true
 let t=0,hit=0;for(;t<20&&me.speed>.2;t+=1/60){
  c.advance(1/60,me,[],[c],[])
  const ahead=c.z-me.z,gap=ahead-4.7
  // The suspect brakes only when there is a bumper in the way.
  me.speed=ahead>0&&Math.abs(c.x-me.x)<1.9&&gap<1.2?Math.min(me.speed,Math.max(0,c.speed)):8;me.z+=me.speed/60
  if(Math.abs(c.x-me.x)<1.6&&Math.abs(c.z-me.z)<3.8)hit++
 }
 assert.ok(t<16,'still rolling after '+t.toFixed(1)+' s, car at '+(c.z-me.z).toFixed(1)+' '+(c.x-me.x).toFixed(1));assert.equal(hit,0,'drove through')
})
const world={traffic:{corners:()=>[],cars:[],actors:[],plan(){},enter(){},leave(){},take(){}},open:()=>true,clear:()=>true,damage:()=>0,ram(){},floor:()=>0}
test('only a suspect who stays slow gets cut off, by one car, later with mercy',()=>{
 const p=new Police(world),me={x:0,y:0,z:0,yaw:0,speed:16,driving:true};p.want(2,me)
 const a=make(me,0,-10),b=make(me,3,-18);p.cars.push(a,b)
 const go=s=>{for(let t=0;t<s;t+=1/30){for(const o of [me,a,b])o.z+=me.speed/30;p.step(1/30,me,0)}}
 go(3);assert.ok(!a.heads&&!b.heads);me.speed=6;go(1.5);assert.ok(!a.heads,'a corner is not a limp');go(2);assert.ok(a.heads&&!b.heads)
 me.speed=18;go(3);assert.ok(!a.heads);p.mercy=2;me.speed=6;go(4);assert.ok(!a.heads);go(3);assert.ok(a.heads)
})
test('two strangers struck and floored make a star; knocks during a pursuit add none',()=>{
 const p=new Police(world),me={x:0,y:0,z:0,yaw:0,speed:0,driving:false}
 p.report('blow',me);p.report('assault',me);assert.equal(p.stars,0);p.report('blow',me);p.report('assault',me);assert.equal(p.stars,1)
 for(let i=0;i<12;i++)p.report('crash',me);assert.equal(p.stars,1)
 const q=new Police(world);q.report('crash',me);q.report('crash',me);assert.equal(q.stars,0);q.report('crash',me);assert.equal(q.stars,1)
})
test('one driver dragged out of a car brings the police; a car taken quietly does not',()=>{
 const me={x:0,y:0,z:0,yaw:0,speed:0,driving:false},a=new Police(world),b=new Police(world)
 a.report('jack',me);assert.equal(a.stars,1);b.report('theft',me);assert.equal(b.stars,0)
})
test('a unit left far behind hands over instead of trailing along, a near one stays',()=>{
 const run=(gap,mercy=0)=>{
  const p=new Police(world),me={x:0,y:0,z:0,yaw:0,speed:16,driving:true};p.mercy=mercy;p.want(2,me);const c=make(me,0,-gap);p.cars.push(c)
  let t=0;for(;t<14&&p.cars.includes(c)&&!c.gone;t+=1/30){me.z+=16/30;c.z=me.z-gap;p.hidden=0;p.step(1/30,me,0)}
  return t
 }
 const far=run(130);assert.ok(far>6&&far<9,'far '+far);assert.ok(run(50)>13.9);assert.ok(run(130,1)>12)
})
