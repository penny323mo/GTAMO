import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {groundUnder,hillShare,settled,standOnHills} from '../src/world/ground-height.ts'
import {ridgeHouses} from '../src/world/ridge-houses.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const load=()=>JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const median=a=>a.sort((p,q)=>p-q)[a.length>>1]
test('houses on the hills are as tall as their storeys, not as high above the sea',()=>{
  const c=load(),old=new Map(c.buildings.map(b=>[b.id,b.height]));standOnHills(c)
  const known=c.buildings.filter(b=>b.heightSource==='height'&&b.levels>1&&b.levels<20&&groundUnder(...b.points[0])>13)
  assert.ok(known.length>25)
  const over=f=>median(known.map(b=>f(b)-b.levels*3.05-1.5))
  assert.ok(over(b=>old.get(b.id))>12);assert.ok(Math.abs(over(b=>b.height))<3.5)
  const up=new Set(ridgeHouses.map(r=>r[0]));for(const [id,base,own] of ridgeHouses){const b=c.buildings.find(b=>b.id===id);assert.equal(b.base,base);assert.ok(Math.abs(b.height-base-own)<.01)}
  // Two houses whose photographs show three storeys and two.
  const h=id=>c.buildings.find(b=>b.id===id).height
  assert.ok(Math.abs(h(761767148)-12.6)<1.5);assert.ok(Math.abs(h(659329411)-8.5)<1.5);assert.ok(h(546745854)<13)
  for(const b of c.buildings)if(b.height!==old.get(b.id)&&!up.has(b.id))assert.ok(b.height<old.get(b.id)&&b.height>=Math.min(old.get(b.id),6.7)-.1,b.id+' '+b.height)
})
test('the flat new districts keep their heights',()=>{
  for(const [x,z] of [[0,0],[-345,158],[-226,60],[-500,4800],[300,200]])assert.equal(hillShare(x,z),0,x+','+z)
  assert.ok(hillShare(-1480,-700)>10)
})
test('no house modelled by hand is changed behind its maker’s back',()=>{
  const c=load(),old=new Map(c.buildings.map(b=>[b.id,b.height]));standOnHills(c)
  const now=new Map(c.buildings.map(b=>[b.id,b.height])),walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name])
  for(const f of walk('src/roma').filter(f=>f.endsWith('.ts')))for(const q of readFileSync(f,'utf8').matchAll(/\b\d{7,10}\b/g))assert.equal(now.get(+q[0]),old.get(+q[0]),f+' '+q[0])
  assert.ok(settled.has(427432605))
})
test('the public buildings of the old town stand as tall as their drawn walls',()=>{
  const c=load();standOnHills(c);raiseHalls(c)
  assert.equal(c.buildings.find(b=>b.id===192187335).height,9.9);assert.equal(c.buildings.find(b=>b.id===265433529).height,12.1)
})
