import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import * as marine from '../src/world/marine-roads.ts'
import {leftLane,drivable} from '../src/world/network.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'
import {Props} from '../src/render/geometry.ts'
import {distance,projectToSegment} from '../src/world/types.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const roads=marine.refineMarineRoads(city.roads)
const by=id=>roads.find(r=>r.id===id)
const landing=1463993665,west=173871927,east=183958886,bridge=22988070
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
function emitted(lanes,x,z){
 const strips=[],edges=[],box=Props.prototype.box,stripe=Props.prototype.stripe
 const mat=new Texture()
 mat.userData.sharedSurface=true
 const m={color:mat,normal:mat,arm:mat},altitude=gradedRoads(lanes)
 const view={event:'view',id:1,x,z,district:{...city,roads:lanes,paths:[],buildings:[],lights:[],stops:[],crossings:[],parks:[],land:[],water:[],coast:[]},altitude}
 try{
   Props.prototype.box=function(x,y,z,w,h,d,c,yaw){
     if(c===0xb0ada5)edges.push({x,z,w,yaw})
     return box.apply(this,arguments)
   }
   Props.prototype.stripe=function(x,y,z,w,d,c,yaw){
     strips.push({x,z,w,d,c,yaw})
     return stripe.apply(this,arguments)
   }
   const street=new Avenue(view,kernel,{road:m,walk:m,slab:m})
   street.dispose()
 }finally{
   Props.prototype.box=box;Props.prototype.stripe=stripe
   mat.dispose()
 }
 return {strips,edges}
}

test('two-way bridge landing continues both lanes without granting access on either arm',()=>{
 const refine=marine.refineAmaralApproach
 assert.equal(typeof refine,'function')
 const before=structuredClone(by(landing)),res=refine(roads)
 assert.equal(res.length,roads.length)
 assert.equal(res.filter((r,i)=>r!==roads[i]).length,1)
 assert.deepEqual(by(landing),before)
 assert.deepEqual(res.find(r=>r.id===landing),{...before,lanes:2,width:6.8})
 assert.ok(!drivable(by(west))&&!drivable(by(east)))
 assert.equal(refine(res),res)
 const edited=roads.map(r=>r.id===landing?{...r,points:[[-930.64,-72.62],[-921.2,-121]]}:r)
 assert.equal(refine(edited),edited)
 for(const omit of [east,west,bridge]){
   const subset=roads.filter(r=>r.id!==omit)
   assert.equal(refine(subset),subset)
 }
})
test('no kerb or yellow edge cuts through the running surface of the opposite fork arm',()=>{
 const arms=[by(east),by(west)]
 const {strips,edges}=emitted([...arms,by(landing)],-922,-121)
 for(const spans of [edges,strips.filter(p=>p.c===0xf7c555)]){
   assert.ok(spans.length>6)
   for(const {x,z,w,yaw} of spans)for(let i=0;i<=20;i++){
     const t=(i/20-.5)*w,px=x+t*Math.cos(yaw),pz=z-t*Math.sin(yaw)
     if(pz< -141||pz> -124)continue
     for(const r of arms)for(let j=1;j<r.points.length;j++){
       const {distance:d}=projectToSegment(px,pz,r.points[j-1],r.points[j])
       assert.ok(d>r.width/2-.32,`edge crosses carriageway ${r.id} at ${px}, ${pz}`)
     }
   }
 }
})
const main=roads.filter(r=>r.oneway&&r.lanes>=3&&r.layer===0&&['亞馬喇前地','宋玉生廣場'].includes(r.zh))
test('the left tyre path follows the centre of the leftmost lane on every surveyed arc',()=>{
 assert.ok(main.length>=20)
 for(const road of main)for(let i=1;i<road.points.length;i++){
   const [a,b]=road.points.slice(i-1,i+1),length=distance(a,b)
   const [x,z]=leftLane({road,a,b,length},.5)
   const left=((x-a[0])*(b[1]-a[1])-(z-a[1])*(b[0]-a[0]))/length
   assert.ok(Math.abs(road.width/2-left-road.width/(2*road.lanes))<.00001,road.id+' at '+i)
 }
})
test('short arc segments and long boulevards carry every running-lane divider',()=>{
 for(const r of main){
   const {strips}=emitted([r],...r.points[0])
   const white=strips.filter(p=>p.c===0xeeeae1)
   const offsets=new Set()
   for(const {x,z,yaw,w} of white)for(let i=1;i<r.points.length;i++){
     const [a,b]=r.points.slice(i-1,i+1),len=distance(a,b)
     const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
     const along=(x-a[0])*u+(z-a[1])*v
     if(Math.abs(Math.cos(yaw)-u)>.0001||Math.abs(Math.sin(yaw)+v)>.0001||along<0||along>len)continue
     const k=((z-a[1])*u-(x-a[0])*v)/r.width*r.lanes+r.lanes/2
     assert.ok(Math.abs(Math.round(k)-k)<.0001&&w<=2.251&&w>0)
     offsets.add(Math.round(k))
   }
   assert.equal(offsets.size,r.lanes-1,'missing dividers on '+r.id)
 }
})
