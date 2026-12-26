import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {baseLook,limits,proportions} from '../src/actors/appearance.ts'
import {createFurnishings,furnishingPlan,romaCurb} from '../src/roma/furnish.ts'
import {createSchool} from '../src/roma/school.ts'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {groundHeight} from '../src/roma/road-profile.ts'
import {createThrowables} from '../src/life/throwable-street.ts'

const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
await Physics.init()
const bins=furnishingPlan(buildings).filter(o=>o.kind==='bin')
function street(t){
 const stop=createFurnishings(buildings),school=createSchool(buildings),north=createHangKei(buildings)
 const parking=createParked(romaParking(romaCurb)),physics=new Physics()
 const fixed=stop.colliders.filter(c=>!bins.some(b=>Math.hypot(b.x-c.x,b.z-c.z)<.001))
 const solids=[...school.colliders,...north.colliders,...fixed,...parking.colliders]
 physics.replace(solids)
 const props=createThrowables({physics,ground:groundHeight})
 t.after(()=>{props.dispose();stop.dispose();parking.dispose();school.dispose();north.dispose();physics.dispose()})
 return {physics,props,solids,parking}
}
test('actual Roma school, podium, parking, tree pits and both capsule sizes retain the full pedestrian corridors',t=>{
 const {physics,props,solids,parking}=street(t)
 const home=props.items.map(i=>i.position.clone())
 let minClear=Infinity,frames=0,worst=0,routes=0
 for(const item of props.items){
   const {x,y,z}=item.position
   const b=new Box3().setFromObject(props.getObjectByName(item.id))
   assert.ok(physics.isClear(x,.105,z,.17))
   const probe={x,y:.105,z:z+(z<0?-1:1)*.61,yaw:z<0?0:Math.PI,speed:0}
   assert.equal(props.nearest(probe)?.id,item.id)
   for(const c of solids){
     const dx=x-c.x,dz=z-c.z,h=c.height??32,a=c.base??0
     if(a>b.max.y||a+h<b.min.y)continue
     const du=Math.abs(dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw))-c.width*.5
     const dv=Math.abs(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))-c.depth*.5
     const r=Math.hypot(item.half.x,item.half.z)
     const gap=Math.hypot(Math.max(0,du),Math.max(0,dv))-r
     assert.ok(gap>.028,'item overlap '+JSON.stringify({id:item.id,gap,c}))
     if(parking.colliders.includes(c))minClear=Math.min(minClear,gap)
   }
   assert.ok(Math.abs(b.min.y-(groundHeight(x,z)??0))<.009)
   if(z>0)assert.ok(b.min.x>16.78&&b.max.x<19.34)
   else assert.ok(b.min.z> -9.5)
 }
 assert.ok(minClear>.34,'clearance to parked vehicles '+minClear)
 for(const i of [0,1]){
   const {height,radius}=proportions({...baseLook,...Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,v[i]]))})
   physics.sizePerson(height,radius)
   const w=new Walker(physics,0,0)
   for(const path of [[11,-10.56,126,-10.56],[11,6.003,126,6.282]])for(const reverse of [false,true]){
     const [a,b,x,z]=reverse?[...path.slice(2),...path.slice(0,2)]:path
     const yaw=Math.atan2(x-a,z-b)
     w.place(a,b,.105);w.yaw=yaw
     let n=0
     while((x-w.x)*Math.sign(x-a)>0&&n<1600){
       w.step({forward:1,run:true,yaw},1/60)
       w.followGround(groundHeight(w.x,w.z)??0)
       props.step(1/60,w)
       worst=Math.max(worst,Math.abs(w.z-(b+(w.x-a)*(z-b)/(x-a))))
       frames++;n++
     }
     assert.ok(n<1600&&worst<.005,'obstructed '+JSON.stringify({x:w.x,z:w.z,n,worst}))
     routes++
   }
 }
 assert.ok(props.items.every((item,i)=>item.position.distanceTo(home[i])<.003))
 console.log(JSON.stringify({routes,frames,worst,minClear,solids:solids.length,parking:parking.colliders.length}))
})

test('a runner brushing a loose prop can knock it aside without altering the character motor',t=>{
 const {physics,props}=street(t),w=new Walker(physics,23,-9.2)
 const can=props.items.find(i=>i.kind==='can'),home=can.position.clone()
 w.place(23,-9.2,.105);w.yaw=Math.PI/2
 for(let i=0;i<32;i++){
   w.step({forward:1,run:true,yaw:Math.PI/2},1/60)
   props.step(1/60,w)
 }
 assert.ok(w.x>25&&Math.abs(w.z+9.2)<.004)
 assert.ok(home.distanceTo(can.position)>.31,'runner passed through the can')
})

test('release over the real empty motorcycle bay drops to asphalt, then a throw at the closed frontage stays outside',t=>{
 const {props:s,physics}=street(t)
 const p={x:24,y:.105,z:-10.56,yaw:0,speed:0}
 const can=s.nearest(p)
 assert.equal(can.kind,'can')
 assert.ok(s.pickup(p))
 // A8 is a real empty slot in romaBays. Hand may extend just beyond the kerb.
 p.x=23.72;p.z=-7.89
 assert.ok(physics.isClear(p.x,p.y,p.z))
 for(let k=0;k<18;k++)s.step(1/60,p,[],{x:23.72,y:1.1,z:-7.35})
 assert.ok(can.position.z> -7.65)
 assert.ok(s.drop())
 for(let k=0;k<360;k++)s.step(1/60,p)
 assert.equal(groundHeight(can.position.x,can.position.z),0)
 const box=new Box3().setFromObject(s.getObjectByName(can.id))
 const vertices=new Box3().setFromObject(s.getObjectByName(can.id),true)
 console.log(JSON.stringify({asphalt:{centre:can.position,bounds:box.min.y,actual:vertices.min.y}}))
 assert.ok(Math.abs(vertices.min.y)<.004,'actual can surface does not meet asphalt')
 assert.ok(Math.abs(box.min.y)<.011,'can base '+box.min.y)
 assert.ok(s.pickup(p));p.yaw=Math.PI
 p.z=-10.36
 for(let k=0;k<16;k++)s.step(1/60,p)
 assert.ok(s.throw(Math.PI))
 let back=false
 for(let k=0;k<200;k++){
   s.step(1/60,p)
   assert.ok(can.position.z> -13.31,'penetrated north storefront at '+can.position.z)
   if(can.velocity.z>1)back=true
 }
 assert.ok(back)
})
test('throw on the meter approach, roll to rest and recover the same bin from the real pavement',t=>{
 const {props:s}=street(t)
 const p={x:25.39,y:.105,z:-9.12,yaw:Math.PI/2,speed:0}
 const bin=s.nearest(p)
 assert.equal(bin.id,'N-bin-25.54');assert.ok(s.pickup(p));assert.ok(s.throw(p.yaw))
 const at=[]
 for(let i=0;i<420;i++){
   s.step(1/60,p)
   if(i===20||i===90||i===419)at.push(bin.position.clone())
 }
 console.log(JSON.stringify({meterApproach:at,velocity:bin.velocity,state:bin.state}))
 assert.ok(at[0].y>1&&at[1].x>at[0].x&&at[2].x>29&&at[2].x<33)
 assert.equal(bin.state,'rest')
 const box=new Box3().setFromObject(s.getObjectByName(bin.id))
 assert.ok(Math.abs(box.min.y-groundHeight(bin.position.x,bin.position.z))<.025,'mismatch '+box.min.y)
 const mesh=s.getObjectByName(bin.id),verts=mesh.geometry.getAttribute('position'),v=new Vector3()
 let lowest=Infinity
 for(let i=0;i<verts.count;i++){
   v.fromBufferAttribute(verts,i).applyMatrix4(mesh.matrixWorld)
   lowest=Math.min(lowest,v.y-(groundHeight(v.x,v.z)??0))
 }
 console.log(JSON.stringify({meterGroundContact:lowest}))
 assert.ok(Math.abs(lowest)<.018,'a resting rim or wheel must meet the real kerb '+lowest)
 assert.ok(lowest>=-.003&&lowest<=.004,'no visible space below the supporting cast part, got '+lowest)
 p.x=bin.position.x;p.z=bin.position.z-.79;p.yaw=0
 assert.ok(s.pickup(p));assert.equal(s.held.id,bin.id)
})
