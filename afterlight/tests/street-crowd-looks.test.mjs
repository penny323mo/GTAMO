import test from 'node:test'
import assert from 'node:assert/strict'
import * as dye from '../src/actors/dye.ts'
import {residentFigure} from '../src/actors/cast.ts'
import {lawnBeds} from '../src/city/lawn-beds.ts'
const people=Array.from({length:4000},(_,i)=>({v:i%8,id:i*7919+13}))
test('hardly two people in a street wear the same thing',()=>{
 const seen=new Map()
 for(const {v,id} of people.slice(0,150)){const who=residentFigure(v,id),d=dye.dyeFor(who,dye.wideLookOf(id))??{},k=[who,d.top,d.bottom,dye.weaveFor(who,id)[0]].join();seen.set(k,(seen.get(k)??0)+1)}
 assert.ok(seen.size>112,'only '+seen.size+' of 150')
})
test('few wear a suit, and a print is never put on one',()=>{
 const who=people.map(p=>residentFigure(p.v,p.id)),suits=who.filter(w=>w==='suit'||w==='office').length/who.length
 assert.ok(suits>.03&&suits<.1,String(suits))
 for(const {id} of people)for(const w of ['suit','office','grandpa','pink-jacket','male-10'])assert.deepEqual(dye.weaveFor(w,id),[0,0,0,0])
 const kinds=new Set(people.map(p=>dye.weaveFor('polo',p.id)[0]));assert.equal(kinds.size,5)
 assert.deepEqual(dye.weaveFor('polo',42),dye.weaveFor('polo',42))
})
test('people differ in height and girth, within what a door allows',()=>{
 const b=people.map(p=>dye.buildOf(p.id)),t=b.map(x=>x.tall),w=b.map(x=>x.wide)
 assert.ok(Math.min(...t)>=.95&&Math.max(...t)<=1.05&&Math.max(...t)-Math.min(...t)>.08);assert.ok(Math.min(...w)>=.93&&Math.max(...w)<=1.1)
 const mean=t.reduce((a,c)=>a+c)/t.length;assert.ok(Math.abs(mean-1)<.01)
})
test('lawn planting stays on the grass, off the paths and leaves ways through',()=>{
 const run={a:[0,0],b:[80,0],nx:0,nz:-1},grass=(x,z)=>z>0&&z<20&&x>0&&x<80,paths=[{points:[[40,-5],[40,25]]}]
 const {hedges,clumps}=lawnBeds([run],grass,paths,[{x:10,z:1}])
 assert.ok(hedges.length>=5&&clumps.length>=4,hedges.length+' '+clumps.length)
 for(const h of hedges){assert.ok(h.x-1.15>0&&h.x+1.15<80&&h.z>.6);assert.ok(Math.abs(h.x-40)>2);assert.ok(Math.hypot(h.x-10,h.z-1)>2)}
 const xs=hedges.map(h=>h.x).sort((a,b)=>a-b);assert.ok(xs.some((x,i)=>i&&x-xs[i-1]>8),'a gap to walk through')
 assert.equal(lawnBeds([run],()=>false,paths,[]).hedges.length,0)
})
test('grass keeps off whatever is laid over a lawn, rounded corners included',async()=>{
 const {laidOver}=await import('../src/render/laid-over.ts')
 const disc={at:[0,0,0],index:[]};for(let i=0;i<20;i++){disc.at.push(5*Math.cos(i*Math.PI/10),0,5*Math.sin(i*Math.PI/10));disc.index.push(0,1+i,1+(i+1)%20)}
 const lawn=[[-10,-10],[10,-10],[10,10],[-10,10]],over=laidOver([disc],[lawn])
 for(let x=-9;x<=9;x+=.5)for(let z=-9;z<=9;z+=.5){const d=Math.hypot(x,z);if(d<4.8)assert.ok(over(x,z),x+','+z);if(d>5.1)assert.ok(!over(x,z),x+','+z)}
 const low={at:disc.at.map((v,i)=>i%3===1?-.1:v),index:disc.index};assert.ok(!laidOver([low],[lawn])(0,1),'ground under the turf does not count')
})
