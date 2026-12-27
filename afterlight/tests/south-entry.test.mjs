import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as starts from '../src/world/walks.ts'
import {Garage} from '../src/life/garage.ts'
import {updateService} from '../src/ui/service.ts'
import {southLayout} from '../src/roma/south-layout.ts'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
test('a fixed bus trial enters at the real public boarding point and does not replace saved walk stops',()=>{
 const b=starts.entryPoint('zone-b')
 assert.equal(b.zh,'新城B區');assert.equal(b.pt,'Zona B dos Novos Aterros Urbanos')
 const {bays}=southLayout(JSON.parse(gunzipSync(readFileSync('public/macao.json.gz'))).roads)
 const v=bays.find(b=>b.seed===220050)
 assert.ok(v.occupied&&v.kind==='bus'&&v.lot===1265047722)
 assert.ok(Math.abs(b.point[0]-v.x-1.84)<.01&&Math.abs(b.point[1]-v.z-3.74)<.01)
 for(const s of starts.walks)assert.equal(starts.entryPoint(s.id),s)
 assert.equal(starts.findWalk('zone-b'),undefined)
 for(const id of ['-468,390','__proto__','https://invalid.example','mgm&ride=bus',null])assert.equal(starts.entryPoint(id),undefined)
})
test('a city bus never points to a light-vehicle garage or a non-existent zero metre ramp',t=>{
 const elements=new Map()
 const el=(id)=>{
   if(!elements.has(id))elements.set(id,{hidden:false,textContent:'',style:{},toggleAttribute(k,v){this[k]=v}})
   return elements.get(id)
 }
 const previous=globalThis.document
 globalThis.document={getElementById:el}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 const garage=new Garage()
 const show=(kind,width,length)=>{
   const v={x:-478,y:0,z:396,yaw:0,kind,width,length,seated:true,speed:0,repairCost:0,damage:0}
   updateService({...garage.state(v),stop:'roma',save:'loaded'},v,0,false)
 }
 show('bus',2.42,9.25)
 assert.equal(el('service').hidden,true)
 assert.equal(el('repairHeading').hidden,true)
 assert.equal(el('serviceKey').hidden,true)
 assert.doesNotMatch(el('serviceDistance').textContent,/斜口|維修|0 m/)
 assert.match(el('serviceDistance').textContent,/巴士/)
 show('car',1.82,4.48)
 assert.equal(el('repairHeading').hidden,false)
 assert.match(el('serviceDistance').textContent,/流動維修/)
})
