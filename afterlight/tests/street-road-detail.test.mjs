import test from 'node:test'
import assert from 'node:assert/strict'
import {atKerb,roadMarks} from '../src/render/road-wear.ts'
const road={id:77,kind:'primary',name:'',width:10.5,lanes:3,layer:0,oneway:true,bridge:false,tunnel:false,nodes:[1,2],points:[[0,0],[0,160]]}
const marks=roadMarks(road,()=>[6,154])
test('a wide road has drains along both gutters and lanes laid again',()=>{
 const grates=marks.filter(m=>m.cell==='grate'),sides=s=>grates.filter(m=>m.x*s>0).length
 assert.ok(sides(1)>=5&&sides(-1)>=5,'drains '+sides(1)+'/'+sides(-1));assert.ok(grates.every(m=>Math.abs(Math.abs(m.x)-road.width/2)<.4))
 const fresh=marks.filter(m=>m.cell.startsWith('patch')&&m.along>6);assert.ok(fresh.length>=2);for(const m of fresh)assert.ok(Math.abs(m.x)+m.across/2<=road.width/2,'over the kerb')
 assert.deepEqual(marks,roadMarks(road,()=>[6,154]))
})
test('no drain or relaid lane lies out in another carriageway',()=>{
 const other=x=>x>3,kept=marks.filter(m=>atKerb(m,other)),right=marks.filter(m=>m.cell==='grate'&&m.x>3)
 assert.ok(right.length);assert.ok(right.every(m=>!kept.includes(m)));assert.ok(kept.some(m=>m.cell==='grate'&&m.x<0));assert.ok(marks.filter(m=>m.cell==='round').every(m=>kept.includes(m)))
})
