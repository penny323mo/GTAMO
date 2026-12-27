import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {gradedRoads} from '../src/world/street.ts'
import {contains} from '../src/world/index.ts'
import {createYoho} from '../src/roma/yoho.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const altitude=gradedRoads(city.roads),ids=[1249374778,1249374782,1205115421]
const roads=ids.map(id=>city.roads.find(r=>r.id===id))
const buildings=city.buildings.filter(b=>[1249374776,544119837,544119838].includes(b.id))
const scene={buildings,roads:city.roads,altitude,ground:{paths:city.paths}}
const evaluate=t=>{
 const g=createYoho(scene);t.after(()=>g.dispose())
 g.update(new Vector3(-1000,6,-225),1,0);g.updateMatrixWorld(true)
 return g
}
function gap(x,z,b){
 const dx=x-b.x,dz=z-b.z,u=Math.cos(b.yaw),v=Math.sin(b.yaw)
 return Math.hypot(Math.max(0,Math.abs(u*dx-v*dz)-b.width/2),Math.max(0,Math.abs(v*dx+u*dz)-b.depth/2))
}
test('the three linked hotel ramps have a continuous deck below the street, never a second riding plane',t=>{
 const g=evaluate(t)
 assert.ok(g.approachColliders?.length>=12)
 const ray=new Raycaster(),meshes=[]
 g.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 let sampled=0
 for(const r of roads)for(let j=1;j<r.nodes.length;j++){
  const [x,z]=r.points[j-1],[u,v]=r.points[j],y=altitude.get(r.nodes[j-1]),h=altitude.get(r.nodes[j])
  for(const f of [.1,.3,.5,.7,.9]){
   const p=new Vector3(x+(u-x)*f,y+(h-y)*f,z+(v-z)*f)
   if(p.y<.58)continue
   ray.set(p,new Vector3(0,-1,0));ray.far=.67
   const d=ray.intersectObjects(meshes,false)[0]?.distance
   assert.ok(d>.012&&d<.65,'missing / clipping deck '+[r.id,j,f,d])
   sampled++
  }
 }
 assert.ok(sampled>128);console.log('YOHO ramp underlay',sampled)
})
test('approach piers and rails respect traffic elevations, both fork mouths, stairs and the EP6 plots',t=>{
 const g=evaluate(t),access=g.approachColliders
 assert.ok(access.some(b=>!b.base&&b.height>3.5))
 assert.ok(access.some(b=>b.base>4))
 let checks=0
 for(const b of access){
  for(const p of buildings)if(p.id!==1249374776)assert.ok(!contains(b.x,b.z,p.points))
  for(const r of [...city.roads,...city.paths]){
   if(r.tunnel||r.layer<0)continue
   for(let j=1;j<r.nodes.length;j++){
    const [ax,az]=r.points[j-1],[bx,bz]=r.points[j]
    const len=Math.hypot(bx-ax,bz-az)
    if(Math.hypot(b.x-ax,b.z-az)>len+18)continue
    const n=Math.ceil(len/.18)
    const h0=altitude.get(r.nodes[j-1])??0,h1=altitude.get(r.nodes[j])??0
    for(let i=0;i<=n;i++){
     const u=i/n,y=h0+(h1-h0)*u,lo=b.base??0
     if(b.height+lo<y-.04||lo>y+(r.kind==='footway'?2.4:4.5))continue
     const x=ax+(bx-ax)*u,z=az+(bz-az)*u
     const margin=gap(x,z,b)-r.width/2
     assert.ok(margin>.11,'approach intrusion '+[r.id,x,y,z,margin]+' '+JSON.stringify(b))
     checks++
    }
   }
  }
 }
 console.log('YOHO approach clearance probes',checks)
 assert.ok(checks>900);g.dispose();assert.equal(access.length,0)
})
test('stale or missing ramp surveys cannot leave support fragments at the hotel',()=>{
 for(const r of roads){
  const changed=structuredClone(r);changed.points[1][1]+=.51
  for(const input of [roads.filter(s=>s!==r),roads.map(s=>s===r?changed:s),[...roads,changed]]){
   const g=createYoho({...scene,roads:input})
   assert.equal(g.approachColliders.length,0);assert.ok(g.claimed.has(1249374776));g.dispose()
  }
 }
})
test('the intact building soffit clears both branches in the assembled scene; the deck covers the old ground probe',t=>{
 const g=evaluate(t),meshes=[]
 g.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 const c=.27,s=Math.sqrt(1-c*c)
 const p=new Vector3(-982.65-c*47-s*3,.2,-162-s*47+c*3)
 const ray=new Raycaster(p,new Vector3(0,1,0),0,16)
 const hits=ray.intersectObjects(meshes,false)
 const deck=hits.find(h=>h.point.y>2&&h.point.y<2.54)
 const soffit=hits.find(h=>h.point.y>2.62)
 assert.ok(deck&&soffit&&soffit.point.y>9.8&&soffit.point.y<16)
 assert.ok(soffit.point.y-deck.point.y>7)
 let probes=0
 for(const r of roads)for(let j=1;j<r.points.length;j++){
   const [ax,az]=r.points[j-1],[bx,bz]=r.points[j],len=Math.hypot(bx-ax,bz-az)
   const y0=altitude.get(r.nodes[j-1]),y1=altitude.get(r.nodes[j]),n=Math.ceil(len/.75)
   for(let i=0;i<=n;i++)for(const d of [-.49,0,.49]){
     const f=i/n,p=new Vector3(ax+(bx-ax)*f+d*r.width*(bz-az)/len,y0+(y1-y0)*f+.026,az+(bz-az)*f-d*r.width*(bx-ax)/len)
     ray.set(p,new Vector3(0,1,0));ray.far=4.5-.026
     const hit=ray.intersectObjects(meshes,false)[0]
     assert.ok(!hit,'obstruction at '+[r.id,j,i,d,hit?.object.name,hit?.point.y]);probes++
   }
 }
 console.log('YOHO original soffit',soffit.point.y,'structural deck',deck.point.y,'extra lane rays',probes)
 assert.ok(probes>650)
})
test('real Rapier sweeps carry a private car through both arms and the elevated return without touching a support',async t=>{
 const {Physics}=await import('../src/sim/physics.ts')
 await Physics.init()
 const g=evaluate(t),world=new Physics()
 t.after(()=>world.dispose())
 world.replace([...g.colliders,...g.approachColliders])
 let count=0
 for(const r of roads)for(let j=1;j<r.points.length;j++){
   const [ax,az]=r.points[j-1],[bx,bz]=r.points[j],dx=bx-ax,dz=bz-az
   const len=Math.hypot(dx,dz),n=Math.ceil(len/.24)
   const lo=altitude.get(r.nodes[j-1]),dy=altitude.get(r.nodes[j])-lo
   const car={yaw:Math.atan2(dx,dz),width:1.94,length:4.82,roof:1.78,grade:dy/len}
   for(let k=0;k<n;k++){
     const f=k/n,from={x:ax+dx*f,y:lo+dy*f,z:az+dz*f}
     const d={x:dx/n,y:dy/n,z:dz/n}
     const v=world.move(from,d,undefined,car)
     const loss=Math.hypot(v.x-d.x,v.y-d.y,v.z-d.z)
     assert.ok(loss<.002,'sweep loss '+[r.id,j,k,loss,from.x,from.z]);count++
     const end={x:from.x+d.x,y:from.y+d.y,z:from.z+d.z}
     const back=world.move(end,{x:-d.x,y:-d.y,z:-d.z},undefined,car)
     const retreat=Math.hypot(back.x+d.x,back.y+d.y,back.z+d.z)
     assert.ok(retreat<.002,'reverse loss '+[r.id,j,k,retreat,from.x,from.z]);count++
   }
 }
 console.log('YOHO Rapier car sweeps',count);assert.ok(count>670)
})
