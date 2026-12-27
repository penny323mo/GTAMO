import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Group,Raycaster,Vector3} from 'three'
import {freeGroup} from '../src/render/geometry.ts'
import {Physics} from '../src/sim/physics.ts'
import {createSunIsland} from '../src/roma/sun-island.ts'
import {contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const grass=city.parks.find(p=>p.id===1300555545)
const near=city.roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x+481,z-253)<95))
const segments=near.flatMap(r=>r.points.slice(1).map((p,i)=>[r.points[i],p,r.width/2,r.id]))
const m=(x,y,z)=>new Vector3(x,y,z)
const towards=m(1,0,-.2627).normalize(),right=m(towards.z,0,-towards.x)
const world=(u,y,v)=>m(-475.41,y,251.28).addScaledVector(towards,v).addScaledVector(right,u)
const clearance=({x,z})=>{
 let min=Infinity
 for(const [a,b,w] of segments)min=Math.min(min,projectToSegment(x,z,a,b).distance-w)
 return min
}
function build(t){
 const island=createSunIsland(city.parks)
 assert.ok(island)
 island.root.updateMatrixWorld(true)
 t.after(()=>freeGroup(island.root))
 return island
}

test('only the mapped western median nose gets the detail, including after a streamed view change',()=>{
 assert.equal(createSunIsland([]),undefined)
 assert.equal(createSunIsland([{...grass,id:1300555544}]),undefined)
 assert.equal(createSunIsland([{...grass,points:grass.points.slice(0,-1)}]),undefined)
 const changed=structuredClone(grass)
 changed.points[7][0]+=.1
 assert.equal(createSunIsland([changed]),undefined)
 assert.equal(createSunIsland([{...grass,points:grass.points.map(([x,z])=>[x-1,z])}]),undefined)
})

test('the raised, non-mirrored white arrow faces approaching traffic, with a metal back and a low top',t=>{
 const {root}=build(t)
 // The marker is read from the NE inbound carriageway of Avenida Dr. Sun Yat-Sen.
 const ray=(u,y,side=1)=>new Raycaster(world(u,y,side*.7),towards.clone().multiplyScalar(-side),0,1.25)
   .intersectObject(root,true)[0]
 function colour(hit){
   assert.ok(hit?.face)
   const rgb=hit.object.geometry.attributes.color
   return new Color().fromBufferAttribute(rgb,hit.face.a)
 }
 const white=hit=>{const c=colour(hit);return c.r>.65&&c.g>.65&&c.b>.65}
 const blue=hit=>{const c=colour(hit);return c.b>.19&&c.b>c.r*4&&c.b>c.g*2}
 const center=ray(0,.68),face=ray(.137,.55)
 assert.ok(white(center)&&white(ray(-.14,.55))&&white(ray(.121,.801)))
 assert.ok(white(ray(-.14,.704))&&white(ray(.023,.54)),'lower-left arrowhead')
 assert.ok(blue(face)&&blue(ray(-.13,.81))&&blue(ray(.14,.66))&&blue(ray(-.014,.90)))
 assert.ok(center.distance<face.distance-.002,'the arrow must stand proud of the enamel')
 const rear=ray(.142,.55,-1),metal=colour(rear)
 assert.ok(metal.r>.10&&Math.abs(metal.b-metal.r)<.24)
 assert.ok(face.point.distanceTo(rear.point)>.03,'a sign needs a back, not a flat sprite')
 assert.ok(face.face.normal.clone().transformDirection(face.object.matrixWorld).dot(towards)>.995)
 assert.ok(ray(.286,.68)&&ray(-.286,.68))
 assert.equal(ray(.315,.68),undefined)
 assert.ok(ray(0,.971))
 assert.equal(ray(0,1.001),undefined)
})

test('all geometry and oriented solids stay inside the grass and away from road edges and existing kerbs',t=>{
 const {root,obstacles}=build(t)
 assert.ok(segments.some(s=>s[3]===562893033)&&segments.some(s=>s[3]===562893034)&&segments.some(s=>s[3]===138279929))
 let gap=Infinity,draws=0,triangles=0,leaves=0
 const p=new Vector3()
 function check(p){
   assert.ok(contains(p.x,p.z,grass.points),'off the mapped median '+p.toArray())
   gap=Math.min(gap,clearance(p))
 }
 root.traverse(o=>{
   if(!o.isMesh)return
   draws++
   assert.ok(o.castShadow&&o.receiveShadow&&o.material.isMeshStandardMaterial)
   const g=o.geometry,a=g.attributes
   assert.ok(a.position.count===a.normal.count&&a.normal.count===a.color.count)
   triangles+=g.index.count/3
   for(let i=0;i<a.position.count;i++){
     const normal=p.fromBufferAttribute(a.normal,i).length()
     assert.ok(normal>.995&&normal<1.005,'invalid normal at '+o.name+' '+i)
     check(p.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld))
     if(a.color.getY(i)>a.color.getX(i)*1.12&&a.color.getY(i)>a.color.getZ(i)*1.55)leaves++
   }
 })
 assert.ok(draws<=3&&triangles<12000&&leaves>1500)
 for(const o of obstacles){
   assert.ok(o.width>0&&o.depth>0&&o.height>0)
   for(const a of [-.5,.5])for(const b of [-.5,.5]){
     const s=Math.sin(o.yaw),c=Math.cos(o.yaw)
     check(m(o.x+a*o.width*c+b*o.depth*s,0,o.z-a*o.width*s+b*o.depth*c))
   }
 }
 assert.ok(gap>.23,'insufficient room beside the existing 14 cm curb '+gap)
 t.diagnostic(JSON.stringify({draws,triangles,leaves,obstacles:obstacles.length,gap}))
})

test('clipped lower hedge, distinct dark crowns and hard kerb have a stepped silhouette',t=>{
 const {root}=build(t)
 const fromAbove=(a,d)=>new Raycaster(world(a,2,-d),m(0,-1,0),0,3).intersectObject(root,true)[0]
 const samples=Array.from({length:119},(_,i)=>fromAbove(0,.6+i*.1))
 const tops=samples.map(h=>h.point.y)
 assert.ok(tops.filter(y=>y>.68).length>24)
 assert.ok(tops.filter(y=>y>.31&&y<.55).length>12)
 assert.ok(tops.filter((y,i)=>y>.67&&(tops[i-1]??0)<=.67).length>=4)
 const light=[],dark=[]
 for(const hit of samples){
   const a=hit.object.geometry.attributes.color
   const c=new Color().fromBufferAttribute(a,hit.face.a)
   assert.ok(c.g>c.b)
   if(hit.point.y>.7)dark.push(c.g)
   if(hit.point.y<.55)light.push(c.g)
 }
 const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length
 assert.ok(mean(light)>mean(dark)*1.35)
 const edge=fromAbove(.685,3.7)
 assert.ok(edge.point.y>.09&&edge.point.y<.19)
 assert.equal(fromAbove(.78,3.7),undefined)
})

test('Rapier stops a crossing walker and an approaching coach but leaves both mapped carriageways clear',async t=>{
 await Physics.init()
 const {obstacles}=build(t),physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(obstacles)
 assert.ok(!physics.isClear(-475.41,0,251.28))
 const walk=physics.move(world(-2,0,-4),right.clone().multiplyScalar(4))
 assert.ok(Math.hypot(walk.x,walk.z)<1.2)
 const vehicle={width:2.42,length:9.25,roof:3.09}
 const impact=physics.move(world(0,0,12),towards.clone().multiplyScalar(-24),undefined,
   {...vehicle,yaw:Math.atan2(-towards.x,-towards.z)})
 assert.ok(Math.hypot(impact.x,impact.z)<8&&impact.normalLoss>20)
 for(const [id,at] of [[138279929,-1],[562893034,1]]){
   const road=near.find(r=>r.id===id)
   const [a,b]=at===-1?road.points.slice(-2):road.points.slice(0,2)
   const v=m(b[0]-a[0],0,b[1]-a[1]),distance=v.length()
   const travel=physics.move(m(a[0],0,a[1]),v,undefined,{...vehicle,yaw:Math.atan2(v.x,v.z)})
   assert.ok(Math.hypot(travel.x,travel.z)>distance-.001&&travel.normalLoss===0)
 }
})

test('two concurrent street windows never share a disposable island resource',()=>{
 const a=createSunIsland(city.parks),b=createSunIsland(city.parks)
 const host=new Group(),events=[]
 host.add(a.root,b.root)
 for(const island of [a,b])island.root.traverse(o=>{
   if(o.isMesh)for(const resource of [o.geometry,o.material])resource.addEventListener('dispose',()=>events.push(resource))
 })
 const count=a.root.children.length*2
 freeGroup(a.root)
 assert.equal(a.root.children.length,0)
 assert.equal(host.children.length,1)
 assert.equal(events.length,count)
 freeGroup(b.root)
 assert.equal(events.length,2*count)
 assert.equal(new Set(events).size,events.length)
})
