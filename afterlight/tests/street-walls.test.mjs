import test from 'node:test'
import assert from 'node:assert/strict'
import {kinds,kindOf,kindRelief,KindSheets,oldKind} from '../src/city/facade-kinds.ts'
import {Batch} from '../src/city/architecture.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
test('neighbouring houses never share a finish and all sixteen are in use',()=>{
 const used=new Set()
 for(let id=1;id<400;id++)for(const h of [12,30,60])for(const office of [false,true])for(let n=-6;n<6;n++){
  const k=kindOf(id,h,office,n);assert.ok(kinds[k]);used.add(k);assert.notEqual(k,kindOf(id,h,office,n+1),`${id} ${h} ${n}`);assert.equal(k,kindOf(id,h,office,n))}
 assert.equal(used.size,16);assert.equal(kinds.length,22)
 for(let id=1;id<400;id++)used.add(oldKind(id))
 assert.equal(used.size,kinds.length)
})
test('modelled relief stays finite and thins out with distance',()=>{
 const parts={condenser:(b,x,y,z)=>b.box(x,y,z,.8,.6,.3,0xffffff),balcony:(b,x,y,z,w)=>b.box(x,y,z,w,.1,1,0xffffff),sample:(a,b,c)=>Math.abs(Math.imul(a+b*31+c*977,0x45d9f3b))}
 for(const k of kinds){const count=d=>{const b=new Batch();kindRelief(k,{width:17,top:20,y:0,seed:9,street:true,x:3,z:4,yaw:.6},{bottom:4.25,rows:5,columns:5,span:3.4,step:3.15},b,d,parts)
   return b.pack().reduce((n,q)=>{assert.ok(q.matrices.every(Number.isFinite));return n+q.colors.length/3},0)}
  const near=count(0),mid=count(1),far=count(2);assert.ok(near>=mid&&mid>=far&&far<=5,`${near} ${mid} ${far}`);assert.ok(near<700,String(near))}
})
test('painted panels keep to their own column of the sheet',()=>{
 const s=new KindSheets();s.panel({x:0,z:0,c:1,s:0,width:10,top:20,seed:4},4,3,5,7,2);assert.equal(s.count,18)
})
test('a varied block builds, moves between distances and is released without a page',()=>{
 const ring=[[0,0],[0,18],[90,18],[90,0]],b=createFootprintBlock([{id:77,kind:'commercial',height:24,points:[...ring,ring[0]]}],[{id:1,kind:'residential',width:8,points:[[-20,26],[120,26]],nodes:[1,2],layer:0}],{x:40,y:2,z:24},undefined,true)
 for(const z of [24,60,140,400])b.update({x:40,y:2,z},.5);b.dispose()
})
