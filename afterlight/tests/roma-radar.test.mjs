import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {StreetRadar} from '../src/ui/street-radar.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {parkPaths} from '../src/roma/plaza-green.ts'
import {romaBays} from '../src/roma/parked-layout.ts'
import {markingLayout} from '../src/roma/marking-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {westBays} from '../src/roma/roma-west-layout.ts'
import {westCrossings,westEdge} from '../src/roma/roma-west-profile.ts'
import {beds,westAxis} from '../src/roma/roma-west-refuge.ts'
import {crossings} from '../src/roma/plaza-profile.ts'
import {bridgeAxis,eastEnd,westEnd,xianDeck} from '../src/roma/xian-waterfront-profile.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city)
const ink={lane:'#c0ccd1',walk:'#65828b',car:'#718fa9',bike:'#508798',kerb:'#233e50',green:'#60ae7c',
 ground:'#39735d',crossing:'#c3ecd7',path:'#84c6ae',bridge:'#ffe1a1',water:'#166e91'}

// Observe the world-space commands accepted by the actual cached canvas.
// The general radar suite independently tests the affine transform and crop.
function render(x,z,drive=false,mutate=d=>d){
 const layers=[],canvases=[]
 const doc={defaultView:{devicePixelRatio:2},createElement(){
  let points=[],paths=[]
  const record=(fill,ink,width)=>{if(el===canvases[0])return;for(const line of paths)layers.push({fill,ink,width,line})}
  const g={
   beginPath(){paths=[];points=[]},moveTo(x,z){points=[[x,z]];paths.push(points)},lineTo(x,z){points.push([x,z])},
   arc(x,z,r){this.moveTo(x+r,z);for(let j=1;j<=24;j++)this.lineTo(x+r*Math.cos(j*Math.PI/12),z+r*Math.sin(j*Math.PI/12))},
   fill(){record(true,this.fillStyle,0)},stroke(){record(false,this.strokeStyle,this.lineWidth)},
   createRadialGradient(){return {addColorStop(){}}},fillRect(){el.builds++},drawImage(){el.crops++},
   resetTransform(){},save(){},restore(){},closePath(){},clearRect(){},clip(){},fillText(){},translate(){},rotate(){},scale(){}
  }
  const el={ownerDocument:doc,width:0,height:0,clientWidth:96,clientHeight:96,builds:0,crops:0,getContext(){return g}}
  canvases.push(el)
  return el
 }}
 const front=doc.createElement('canvas'),radar=new StreetRadar(front),d=mutate(index.select(x,z,220))
 radar.draw(d,{x,z},0,0,drive,0)
 function at(x,z){
   for(let i=layers.length-1;i>=0;i--){
     const r=layers[i]
     if(r.fill){
       if(contains(x,z,r.line))return r.ink
     }else for(let j=1;j<r.line.length;j++)if(projectToSegment(x,z,r.line[j-1],r.line[j]).distance<=r.width/2)return r.ink
   }
 }
 return {layers,at,front,base:canvases[1],radar,d}
}

test('west side roads, both parking ranks and the garage recesses match the physical kerbs',()=>{
 const {at,radar}=render(-80,-3)
 for(const b of westBays())assert.equal(at(b.x,b.z),b.kind==='scooter'?ink.bike:ink.car,b.id)
 for(const [x,z] of [[-76.8,-9],[-76.8,4],[-111,-14],[-111,7],[-35,7.32]])
   assert.equal(at(x,z),ink.walk,'walk '+[x,z])
 for(const x of [-110,-76.8,-55]){
   for(const s of ['north','south']){
     const z=westEdge(x,s)*(s==='north'?-1:1)
     assert.equal(at(x,z),ink.kerb,'kerb '+[x,z])
   }
 }
 for(const [x,z] of [[-76.8,0],[-92,-2.6],[-139,0],[-146.5,0],[-12,0],[-5,0],[3,0],[130,0]])
   assert.equal(at(x,z),ink.lane,'broken route '+[x,z])
 for(const x of westCrossings)assert.equal(at(x,-1.8),ink.crossing)
 radar.dispose()
})

test('the four planted dividers are broken at both pedestrian crossings and the Roma carriageway',()=>{
 const {at,layers,radar}=render(-8,10)
 for(const [a,b] of beds){
   const z=(a+b)*.5
   assert.equal(at(westAxis(z),z),ink.green)
   assert.ok(layers.some(o=>o.ink===ink.green&&o.width===2.66&&o.line[0][0]===westAxis(a)&&o.line[0][1]===a&&o.line[1][0]===westAxis(b)&&o.line[1][1]===b))
   for(const dx of [-5,5])assert.equal(at(westAxis(z)+dx,z),ink.lane)
 }
 for(const z of [-13.8,11.185])assert.equal(at(westAxis(z),z),ink.crossing)
 assert.equal(at(westAxis(0),0),ink.lane)
 radar.dispose()
})

test('the two lawns, avenue, forked bridge decks and basin are individually legible at the plaza',()=>{
 const {at,layers,radar}=render(-183,80,true)
 for(const p of [[-200,-18],[-175,7],[-173,190]])assert.equal(at(...p),ink.ground,p.join())
 assert.equal(at(-185.9,2),ink.path)
 for(const route of parkPaths)assert.ok(layers.some(o=>o.ink===ink.path&&o.width===route.width&&
    o.line.length===route.points.length&&o.line.every(([x,z],i)=>x===route.points[i][0]&&z===route.points[i][1])),String(route.id))
 for(const p of [[-150.21,-55.13],[-149.79,36.37]])assert.equal(at(...p),ink.crossing)
 for(const s of crossings){
   const [x,z]=s.at(.5)
   assert.equal(at(x,z),ink.bridge,'deck '+s.id)
   assert.ok(layers.some(o=>!o.fill&&o.ink===ink.bridge&&o.width===s.width&&
     o.line.some(([x,z])=>Math.hypot(s.p[0]-x,s.p[1]-z)<.01)))
 }
 assert.equal(at(-180.4,113),ink.water)
 assert.equal(at(-149.96,0),ink.lane)
 radar.dispose()
})

test('the museum has two distinct crossings and a continuous east bank, with water beside 417921689',()=>{
 const {radar,at}=render(147,51)
 for(const x of [westEnd+.1,154,155.6,157,eastEnd-.1]){
   const z=bridgeAxis(x)
   assert.ok(xianDeck(x,z)>0)
   assert.equal(at(x,z),ink.bridge)
 }
 for(const z of [-16,16,71,75.9])assert.equal(at(155.6,z),ink.water)
 assert.equal(at(155.6,-1.46),ink.bridge)
 for(const [x,z] of [[147,14],[160,29],[147,55]])assert.equal(at(x,z),ink.walk)
 assert.equal(at(137.95,65.79),ink.crossing)
 assert.equal(at(137.99,73.63),ink.lane)
 assert.notEqual(at(147,93.4),ink.walk)
 radar.dispose()
})

test('synthetic or stale roads get no bespoke geometry and the live overlay stays on the existing cached canvas',()=>{
 const stale=render(-75,0,false,d=>({...d,roads:d.roads.map(r=>r.id===1030068512?{...r,oneway:false}:r)}))
 assert.ok(!stale.layers.some(o=>o.ink===ink.green||o.ink===ink.bike&&o.line.some(([x])=>x<0)))
 stale.radar.dispose()
 const {d,base,radar,front}=render(-76,-3,true)
 for(let i=1;i<=600;i++)radar.draw(d,{x:-76+i*.035,z:-3},i*.003,i*.005,true,i*10)
 assert.equal(base.builds,1);assert.ok(front.crops<=121)
 radar.dispose();assert.equal(base.width*base.height,1)
})

test('the east block keeps all marked bays, two crossings and the same one-way joins to the museum',()=>{
 const {at,radar}=render(70,1,true)
 for(const b of romaBays(romaCurb))assert.equal(at(b.x,b.z),b.kind==='scooter'?ink.bike:ink.car,b.id)
 for(const x of [9.17,123.41])assert.equal(at(x,0),ink.crossing)
 for(const x of [0,3.1,6,15,55,70,98,121,128,135.5,137.68])assert.equal(at(x,0),ink.lane,String(x))
 radar.dispose()
})

test('a missing or displaced pedestrian span is not painted as a verified bridge',()=>{
 for(const [x,z,id] of [[155.5,bridgeAxis(155.5),417921689],[...crossings[0].at(.5),crossings[0].id]]){
  for(const change of [()=>null,r=>({...r,points:r.points.map(([a,b])=>[a+20,b])})]){
   const {radar,at}=render(x,z,false,d=>({...d,paths:d.paths.map(r=>r.id===id?change(r):r).filter(Boolean)}))
   assert.notEqual(at(x,z),ink.bridge,String(id))
   radar.dispose()
  }
 }
})

test('crossing bands start and end at the painted stripes, including the setback at a curved kerb',()=>{
 const {layers,radar}=render(0,0,true)
 const {paint}=markingLayout(true)
 for(const x of [...westCrossings,9.17,123.41]){
  const points=paint.filter(p=>p.kind==='zebra'&&Math.abs(p.points[0][0]-x)<1.5).flatMap(p=>p.points)
  const left=Math.min(...points.map(p=>p[0])),right=Math.max(...points.map(p=>p[0]))
  const n=Math.min(...points.map(p=>p[1])),s=Math.max(...points.map(p=>p[1]))
  const shape=layers.find(o=>o.ink===ink.crossing&&o.line[0][0]===x)
  assert.ok(shape&&Math.abs(shape.width-(right-left))<.001&&Math.abs(shape.line[0][1]-n)<.001&&Math.abs(shape.line[1][1]-s)<.001,String(x))
 }
 radar.dispose()
})
