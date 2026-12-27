import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {createGrandLisboa} from '../src/roma/grand-lisboa.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const hotel=(t,grand=false)=>{
 const g=grand?createGrandLisboa(scenery):createLisboaHotel(scenery)
 t.after(()=>g.dispose())
 g.update(new Vector3(-836,1.7,grand?-437:-308),0,0)
 g.updateMatrixWorld(true)
 return g
}
function visible(g){
 const out=[]
 g.traverseVisible(o=>{if(o.isMesh)out.push(o)})
 return out
}
const length=Math.hypot(8.21,11.05),c=8.21/length,s=11.05/length
const arrival=(u,d)=>[-815.57+(u+3.33)*c-d*s,-322.5+(u+3.33)*s+d*c]
const height=(m,x,z,h=3)=>new Raycaster(new Vector3(x,h,z),new Vector3(0,-1,0),0,h+.1).intersectObjects(m,false)[0]?.point.y
const angle=Math.atan2(24.55,57.85),cos=Math.cos(angle),sin=Math.sin(angle)
const local=(u,y,v)=>new Vector3(-806.33+u*cos-v*sin,y,-526.44+u*sin+v*cos)

test('Seven distinct mapped solids maintain their relative bearings on the bridge and west of Amaral',t=>{
 const old=hotel(t),grand=hotel(t,true)
 assert.equal(new Set([...old.claimed,...grand.claimed]).size,7)
 const rim=[-787.44,-332.09],back=[-746.83,-387.26],fan=[-806.33,-526.44],bank=[-891.505,-415.07]
 assert.ok(Math.abs(Math.hypot(fan[0]-rim[0],fan[1]-rim[1])-195.266)<.02)
 for(const eye of [[-986,19,223],[-937,3.41,-39.26],[-922.21,1.67,-119],[-988.85,65.2,-194],[-970.77,1.68,-309.4]]){
   const [x,y,z]=eye,p=new Vector3(...eye)
   const bearing=([u,v])=>Math.atan2(u-x,z-v)
   assert.ok(bearing(bank)<bearing(fan)&&bearing(fan)<bearing(rim))
   assert.ok(Math.abs(bearing(back)-bearing(rim))>.004)
   for(const [g,[u,v],h]of [[grand,fan,154],[old,rim,30],[old,back,61]]){
     g.update(p,0,0)
     const hit=new Raycaster(p,new Vector3(u-x,h-y,v-z).normalize()).intersectObjects(visible(g),false)[0]
     // At the bridge fork the near drum partially occludes the rear tower.
     // Verify both the first visible stone and the target behind that edge.
     if(x===-922.21&&u===back[0]){
       assert.ok(Math.hypot(hit.point.x-rim[0],hit.point.z-rim[1])<8&&Math.abs(hit.point.y-47.28)<.22)
       const behind=new Raycaster(p,new Vector3(u-x,h-y,v-z).normalize(),hit.distance+35).intersectObjects(visible(g),false)[0]
       assert.ok(behind&&Math.abs(behind.point.y-h)<3)
     }else assert.ok(hit&&Math.abs(hit.point.y-h)<13)
   }
 }
})

test('At the Lisboa arrival the real treads climb between two planters and return to the existing road level',async t=>{
 const g=hotel(t),m=visible(g)
 const steps=Array.from({length:9},(_,i)=>height(m,...arrival(0,10.875-i*.45)))
 assert.ok(steps.every((v,i)=>Number.isFinite(v)&&v>.05&&(!i||v>steps[i-1]+.11)),JSON.stringify(steps))
 assert.ok(steps.at(-1)>1.1&&steps.at(-1)<1.49)
 const {lisboaApron}=await import('../src/roma/lisboa-arrival-profile.ts')
 for(const u of [-2.7,0,2.7])for(let i=0;i<129;i++){
   const d=.71+i*.083,[x,z]=arrival(u,d)
   const y=lisboaApron(x,z)??0
   assert.ok(Math.abs(height(m,x,z)-y)<.106,`support error at ${x},${z}`)
   for(const b of g.colliders){
     const dx=x-b.x,dz=z-b.z,co=Math.cos(b.yaw),si=Math.sin(b.yaw)
     assert.ok(Math.abs(dx*co-dz*si)>b.width*.5+.32||Math.abs(dx*si+dz*co)>b.depth*.5+.32,'door blocked')
   }
 }
 for(const u of [-3.62,3.62])assert.ok(height(m,...arrival(u,6),5)>1.46)
 let count=0
 for(const road of city.roads)for(let j=1;j<road.points.length;j++){
   const a=road.points[j-1],b=road.points[j]
   if(projectToSegment(-814,-315,a,b).distance>45)continue
   const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)
   if(!n)continue
   for(let k=0;k<=Math.ceil(n*4);k++)for(const edge of [-1,0,1]){
     const r=road.width*.5*edge/n,f=k/Math.ceil(n*4)
     assert.equal(lisboaApron(a[0]+dx*f+dz*r,a[1]+dz*f-dx*r),undefined)
     count++
   }
 }
 assert.ok(count>800)
})

test('West tower has a projecting enamel fan above the low rotunda, with a separate sign at the drive',t=>{
 const g=hotel(t),panels=visible(g).filter(o=>o.material.map&&o.geometry.attributes.uv)
 assert.ok(panels.length>0)
 let high=0,low=0
 for(const m of panels){
   const {uv,position}=m.geometry.attributes
   for(let i=0;i<uv.count;i++)if(uv.getX(i)>.035&&uv.getY(i)>.06){
     if(position.getY(i)>37&&position.getX(i)<-768)high++
     if(position.getY(i)>6&&position.getY(i)<12&&position.getX(i)<-804)low++
   }
 }
 assert.ok(high>=8&&low>=8,`high ${high}, low ${low}`)
 const atlas=panels[0].material.map
 let disposed=0
 atlas.addEventListener('dispose',()=>disposed++)
 g.dispose();g.dispose()
 assert.equal(disposed,1)
})

test('Grand Lisboa keeps panel reflections separate from signage and adds stone paving below the branching arches',t=>{
 const g=hotel(t,true),m=visible(g)
 const skin=m.find(o=>o.material.emissiveMap)
 const {position,uv,uv1}=skin.geometry.attributes
 let facets=0
 for(let i=0;i<position.count;i++)if(position.getY(i)>60&&position.getY(i)<190&&uv.getX(i)>.26&&uv.getX(i)<.62&&uv.getY(i)>.009&&uv.getY(i)<.097){
   assert.ok(uv1.getX(i)>.63&&uv1.getX(i)<.77)
   facets++
 }
 assert.ok(facets>2500,`upright window mullions ${facets}`)
 for(const x of [-12,-6,0,6,12]){
   const p=local(x,1,59),y=height(m,p.x,p.z,.5)
   assert.ok(y>.006&&y<.06,`forecourt ${x}, ${y}`)
 }
 const arch=m.find(o=>o.name==='拱架、銅腳、門廊').geometry.attributes.position
 let inner=0
 for(let i=0;i<arch.count;i++){
   const x=arch.getX(i),z=arch.getZ(i),y=arch.getY(i)
   if(Math.abs(x)<32&&y>4&&y<10&&z>50){
     const r=Math.hypot((x-.4)/52.9,(z-18)/42.1)
     if(r>.8&&r<.897)inner++
   }
 }
 assert.ok(inner>300,`missing inner arch returns ${inner}`)
})
