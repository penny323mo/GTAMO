import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {StreetRadar} from '../src/ui/street-radar.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(city)
const index=new CityIndex(city)
class Recorder{
 points=[]
 closed=false
 beginPath(){this.points=[];this.closed=false}
 moveTo(x,z){this.points.push([x,z])}
 lineTo(x,z){this.points.push([x,z])}
 closePath(){this.closed=true}
}
test('land paths survive boarding and matching worker copies while a changed coastline invalidates immediately',()=>{
 const prior=globalThis.Path2D
 try{
   globalThis.Path2D=Recorder
   const land=[],edges=[]
   const doc={defaultView:{devicePixelRatio:3},createElement(){
     const g=Object.assign(new Recorder(),{
       fill(path=this){if(this.fillStyle==='#29394a'){assert.ok(path!==this,'reusable land path');land.push(path)}},
       stroke(path=this){if(this.strokeStyle==='#72b3c5')edges.push(path)},
       createRadialGradient(){return {addColorStop(){}}},resetTransform(){},translate(){},rotate(){},scale(){},
       save(){},restore(){},arc(){},fillRect(){},clearRect(){},drawImage(){},clip(){},fillText(){}
     })
     return {ownerDocument:doc,clientWidth:144,clientHeight:144,getContext(){return g}}
   }}
   const radar=new StreetRadar(doc.createElement())
   function draw(d,x,z,drive){
     land.length=edges.length=0
     radar.draw(d,{x,z},0,0,drive,0)
     assert.equal(land.length,d.land.length)
     for(let i=0;i<land.length;i++){
       assert.ok(land[i].closed)
       assert.equal(edges[i],land[i])
       assert.deepEqual(land[i].points,d.land[i].points)
     }
     return [...land]
   }
   const west=structuredClone(index.select(-445.5,255,220))
   const [first]=draw(west,-445.5,255,false)
   assert.equal(draw(west,-445.5,255,true)[0],first)
   const handoff=structuredClone(index.select(-526,279,220))
   assert.equal(draw(handoff,-526,279,true)[0],first)
   const changed=structuredClone(handoff)
   changed.land[0].points.at(-2)[1]+=.01
   assert.notEqual(draw(changed,-526,279,true)[0],first)
   const island=structuredClone(index.select(-1300.29,3925.92,220))
   const both=draw(island,-1300.29,3925.92,true)
   assert.equal(both.length,2)
   assert.notEqual(both[0],first,'no stale charts retained from previous districts')
   assert.equal(draw(island,-1300.29,3925.92,false)[1],both[1])
   radar.dispose()
 }finally{
   if(prior===undefined)delete globalThis.Path2D
   else globalThis.Path2D=prior
 }
})
