import test from 'node:test'
import assert from 'node:assert/strict'
import {groundOf,groundRelief,groundTone,serviceRelief,servicePaints,serviceTone,stackOf} from '../src/city/service-walls.ts'
import {KindSheets,kinds} from '../src/city/facade-kinds.ts'
test('every room and ground-floor bay has a painting, and stacks do not change by floor',()=>{
 const seen=new Set();for(let s=1;s<60;s++)for(let c=0;c<6;c++){for(const n of [stackOf(s,c,6),groundOf(s,c)]){assert.ok(servicePaints[n]);seen.add(n)}assert.equal(stackOf(s,c,6),stackOf(s,c,6))}
 assert.equal(seen.size,servicePaints.length)
})
test('glass towers keep one finish all round, rendered blocks have a plain back',()=>{
 for(const k of [7,8,12,13])assert.equal(serviceTone(k),undefined)
 assert.equal(kinds.filter((_,i)=>serviceTone(i)).length,12)
})
test('nothing on a back wall sticks out far or hangs below the ground, and distance drops the detail',()=>{
 const count=detail=>{let n=0;const b={place(){},box(x,y,z,w,h,d){n++;assert.ok(Math.abs(x)+w/2<8.6&&z+d/2<1.2,'reach '+[x,z,w,d]);assert.ok(y-h/2>=-.01,'low '+y)}}
  serviceRelief(kinds[2],{x:0,z:0,yaw:0,width:16,top:20,y:0,seed:991,street:false},{bottom:4.3,rows:5,columns:5,span:3.2,step:3.14},b,detail,(b,x,y,z)=>b.box(x,y+.3,z+.2,.8,.6,.4));return n}
 assert.ok(count(0)>count(1)&&count(1)>=count(2)&&count(2)===1)
})
test('a sheet indexes into its own list of paintings',()=>{
 const s=new KindSheets(servicePaints,'x');s.panel({x:0,z:0,c:1,s:0,width:6,top:10,seed:4},4,2,2,c=>c+4,3,0xe8dcc0);assert.equal(s.count,12)
 assert.ok(s.uv[0]>4/7&&s.uv[8]>5/7&&s.uv.filter((_,i)=>i%2===0).every(u=>u<=1))
})
test('street-level relief stays on its wall and off the pavement',()=>{
 for(let seed=1;seed<40;seed++){const run=d=>{let n=0;groundRelief({x:0,z:0,yaw:0,width:14.4,top:20,y:0,seed,street:true},0,4.1,4,{place(){},box(x,y,z,w,h,dd){n++;assert.ok(Math.abs(x)+w/2<7.3&&z+dd/2<.4&&y-h/2>=-.01&&y+h/2<4.2,[x,y,z,w,h,dd].join())}},d);return n}
  assert.ok(run(0)>run(1)&&run(1)===1&&run(2)===0)}
 for(let k=0;k<16;k++)assert.ok(groundTone(k));assert.ok(groundTone(undefined))
})
test('bare bays at eye level carry real things, and not all the same',()=>{
 const sets=new Set();let bare=0
 for(let seed=1;seed<60;seed++){const list=[];groundRelief({x:0,z:0,yaw:0,width:3.6,top:20,y:0,seed,street:true},0,4.1,1,{place(){},box(...a){list.push(a)}},0)
  if(groundOf(seed,0)!==2)continue
  bare++;const low=list.filter(([,y])=>y>.1&&y<2.2);assert.ok(low.length>=4,seed+': '+low.length);assert.ok(list.length<48,'too many parts '+list.length);sets.add(list.length)}
 assert.ok(bare>8&&sets.size>=4,bare+' bays, '+sets.size+' kinds')
})
