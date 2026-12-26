import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {createFurnishings,furnishingEvidence,furnishingPlan} from '../src/roma/furnish.ts'

const root=process.env.GTAMO_SOURCE_ROOT??resolve('.')
const data=JSON.parse(gunzipSync(readFileSync(resolve(root,'public/macao.json.gz')))).buildings
const atlas=process.env.FURNISH_BUILDINGS??resolve(root,'src/roma')
test('neither the tree nor the three bins overlap the measured model opening at the west corner',()=>{
 const obstacles=createFurnishings(data)
 try{
  for(const b of obstacles.colliders){
    if(b.z>0)assert.ok(b.x+b.width/2<13.39||b.x-b.width/2>16.78,'obstruction at '+b.x)
  }
 }finally{obstacles.dispose()}
})
test('checks against the saved study preserve dates, scope and ownership of the two adjacent references',()=>{
 const survey=JSON.parse(readFileSync(resolve(root,'design/roma/delivery/observations.json')))
 for(const [name,id] of [['east','school_side'],['junction','south_side']]){
  const p=furnishingEvidence[name],record=survey.sources[id]
  for(const k of ['uploaded','captured','published'])assert.equal(p[k],record[k])
  assert.equal(p.updated,record.revised)
  assert.equal(p.scope,'form-only')
  assert.ok(p.url.includes(String(record.page_id)))
 }
 assert.ok(!furnishingPlan(data).some(p=>p.source==='junction'))
 assert.equal(furnishingEvidence.avenue.httpModified,survey.sources.hkphoto.http_modified)
})
test('actual Rapier walk and run along both footpaths with the largest and smallest player capsules',async()=>{
 const {createSchool}=await import(resolve(atlas,'school.ts'))
 const {createHangKei}=await import(resolve(atlas,'hang-kei.ts'))
 const {baseLook,proportions,limits}=await import(resolve(root,'src/actors/appearance.ts'))
 await Physics.init()
 const building=createSchool(data),podium=createHangKei(data),street=createFurnishings(data)
 const physics=new Physics()
 const paths=[[11,-10.56,126,-10.56],[11,6.003,126,6.282]]
 const trials=[]
 try{
   physics.replace([...building.colliders,...podium.colliders,...street.colliders])
   for(const i of [0,1]){
     const {height,radius}=proportions({...baseLook,...Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,v[i]]))})
     physics.sizePerson(height,radius)
     const walker=new Walker(physics,0,0)
     for(const [x1,z1,x2,z2] of paths)for(const reverse of [false,true])for(const run of [false,true]){
       const [a,b,x,z]=reverse?[x2,z2,x1,z1]:[x1,z1,x2,z2]
       const yaw=Math.atan2(x-a,z-b),direction=Math.sign(x-a)
       walker.place(a,b,.105)
       let frames=0,drift=0
       while((x-walker.x)*direction>0&&frames<3450){
         walker.step({forward:1,run,yaw},1/60)
         const expected=b+(walker.x-a)*(z-b)/(x-a)
         drift=Math.max(drift,Math.abs(expected-walker.z))
         frames++
       }
       assert.ok(frames<3450&&drift<.005,'blocked route '+JSON.stringify({a,b,x,z,run,i,frames,drift,actual:[walker.x,walker.z]}))
       trials.push({frames,drift})
     }
   }
   console.log({routes:trials.length,frames:trials.reduce((n,t)=>n+t.frames,0),maxDeviation:Math.max(...trials.map(t=>t.drift))})
   assert.equal(trials.length,16)
 }finally{physics.dispose();building.dispose();podium.dispose();street.dispose()}
})
