import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Raycaster,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {makeKernel,gradedRoads} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const {resident}=napePreload(index,alt)
function make(t,source=resident){
 const tex=new Texture();tex.userData.sharedSurface=true
 const p={color:tex,arm:tex,normal:tex}
 const street=new Avenue(source,kernel,{road:p,walk:p,slab:p,grass:tex})
 t.after(()=>{street.dispose();tex.dispose()})
 street.updateMatrixWorld(true)
 return street
}
const uid='科學館前地 · 迴旋處'
const centre=[300.42,446.42]
const down=new Vector3(0,-1,0)
const point=(angle,r)=>[centre[0]+Math.cos(angle)*r,centre[1]+Math.sin(angle)*r]
const peek=(g,x,z)=>new Raycaster(new Vector3(x,2,z),down,0,2.13).intersectObject(g,true)[0]
test('the central kerb covers the two joins and leaves a clear ring on all sides',t=>{
 const street=make(t),round=street.getObjectByName(uid)
 assert.ok(round)
 const edge=round.getObjectByName('花崗岩路緣及標線')
 for(let j=0;j<720;j++){
   const a=j*Math.PI/360
   const y=peek(edge,...point(a,15.12))?.point.y
   assert.ok(y>.071&&y<.119,[j,y].join(','))
   const stripe=peek(edge,...point(a,15.5))
   assert.ok(stripe&&stripe.point.y>.001&&stripe.point.y<.009,'missing yellow line '+j)
   assert.equal(peek(edge,...point(a,16.15)),undefined)
 }
})
test('pedestal faces the approach, street is continuous at both edges of the resident selection',t=>{
 for(const source of [resident,selectView(index,alt,{x:300,z:387,id:2}),selectView(index,alt,{x:300.73,z:465.13,id:3})]){
   const street=make(t,source),group=street.getObjectByName(uid)
   assert.ok(group)
   const sign=peek(group,300.4,439.25)
   assert.ok(sign&&sign.point.y>1.05&&sign.point.y<1.58)
   const bases=street.obstacles.filter(o=>Math.hypot(o.x-300.4,o.z-439.25)<.8)
   assert.equal(bases.length,1)
   const [base]=bases
   for(const road of source.district.roads)for(const [x,z] of road.points){
     assert.ok(Math.hypot(x-base.x,z-base.z)>(road.width+Math.hypot(base.width,base.depth))*.5,road.id)
   }
   for(const id of [183322989,819061620,1212555300,1212555302]){
     const r=source.district.roads.find(o=>o.id===id)
     for(let j=1;j<r.points.length;j++){
       const [x,z]=r.points[j-1],[u,v]=r.points[j]
       for(let k=0;k<=10;k++){
         const hit=peek(group,x+(u-x)*k/10,z+(v-z)*k/10)
         assert.ok(!hit||hit.point.y<.01,'raised obstruction '+id)
       }
     }
   }
   let draws=0,n=0
   group.traverse(m=>{if(m.isMesh){draws++;n+=m.geometry.index.count/3*(m.count??1)}})
   assert.ok(draws<=3&&n>2200&&n<24000,JSON.stringify({draws,n}))
 }
})
test('no geometry on a moved survey or when the north arc is absent',t=>{
 const copy=structuredClone(resident)
 const park=copy.district.parks.find(p=>p.id===289064412)
 park.points[2][1]+=2
 assert.equal(make(t,copy).getObjectByName(uid),undefined)
 const partial=structuredClone(resident)
 partial.district.roads=partial.district.roads.filter(r=>r.id!==819061620)
 assert.equal(make(t,partial).getObjectByName(uid),undefined)
})

test('no raised kerb traverses either circulating lane at the two entry splays',t=>{
 const street=make(t),boxes=street.getObjectByName('furniture-box')
 assert.ok(boxes)
 const samples=[]
 // Include the generic instanced kerbs as well as the dedicated stone.
 const square=street.getObjectByName(uid)
 for(const r of [16.25,17.5,18.76,20.3,21.22]){
   for(let i=0;i<=100;i++){
     const a=-2.29+1.39*i/100,[x,z]=point(a,r)
     const ray=new Raycaster(new Vector3(x,.31,z),down,0,.26)
     if(ray.intersectObjects([boxes,square],true).length)samples.push([x,z])
   }
 }
 assert.equal(samples.length,0,JSON.stringify(samples.slice(0,3)))
})
test('both outgoing shoulders continue from the circulating carriageway to the pedestrian crossing',t=>{
 const g=make(t).getObjectByName(uid)
 const kerb=g.getObjectByName('花崗岩路緣及標線')
 for(const [x,z] of [[288.53,427.09],[290.73,423.99],[309.22,423.27],[311.24,426.23]]){
   const h=peek(kerb,x,z)?.point.y
   assert.ok(h>.05&&h<.12,[x,z,h].join())
 }
})

test('an illuminated paved apron fits between the stone lettering and the inside kerb',t=>{
 const street=make(t),round=street.getObjectByName(uid)
 const edge=round.getObjectByName('花崗岩路緣及標線')
 const points=[]
 for(let x=296.25;x<305;x+=.28)for(let z=433.6;z<438.35;z+=.43){
   const y=peek(edge,x,z)?.point.y
   if(y>.035&&y<.119)points.push([x,z])
 }
 console.log('apron',points.length)
 assert.ok(points.length>=330)
 const mat=edge.material
 street.weather(0,0)
 const noon=mat.emissiveIntensity
 street.weather(.2,1)
 assert.ok(mat.emissiveMap&&mat.emissiveIntensity>noon+.12)
 const tex=mat.emissiveMap
 street.weather(1,.1)
 assert.equal(mat.emissiveMap,tex)
 const lamps=street.lamps.filter(l=>Math.abs(l.z-473.81)<.12&&l.y>4.23&&l.y<4.55&&l.x>=295.2&&l.x<306.6)
 assert.equal(lamps.length,2)
})
