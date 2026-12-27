import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Box3,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {napePreload} from '../src/world/district.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
import {walks} from '../src/world/walks.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),height=gradedRoads(city.roads)
const {scenery}=napePreload(index,height)
const lake=city.water.find(w=>w.id===192180036),sign=city.buildings.find(w=>w.id===422413328)
const edge=new Vector3(-712.22,1.68,-222.51),start=new Vector3(-715.360325,.932338,-273.439794)
const render=(g,p=edge,n=0,w=0,t=0)=>{
  g.update(p,n,w,t);g.updateMatrixWorld(true)
  return g.getObjectByName('永利澳門 · 表演湖')
}
const fixture=t=>{
 const g=createPublicWalks(scenery)
 t.after(()=>g.dispose())
 const root=render(g)
 assert.ok(root,'missing Performance Lake')
 return {g,root}
}
test('the 17 point lake faces the original guide stop and the hotel terrace, distinct from both garden pools',t=>{
 const {g,root}=fixture(t)
 assert.deepEqual([...g.claimed],[sign.id])
 assert.ok(!g.claimed.has(192179929))
 const jet=root.getObjectByName('水簾 · columns')
 const water=root.getObjectByName('表演湖 · water')
 const tower=root.getObjectByName('湖西 · bronze fans')
 assert.ok(jet?.isMesh&&water?.isMesh&&tower?.isMesh)
 assert.ok(water.material.normalMap&&water.material.metalness>0)
 const bounds=new Box3().setFromObject(tower)
 assert.ok(bounds.max.y>26&&bounds.max.y<50&&bounds.max.z-bounds.min.z>14.2)
 assert.equal(surface(index.select(-710,-190,220),height,-710,-190,0).kind,'sea')
 const w=walks.find(s=>s.id==='wynn')
 const shot=new Vector3(start.x+Math.sin(w.yaw)*80,start.y-80*Math.tan(w.pitch),start.z+Math.cos(w.yaw)*80)
 for(const [eye,focus,fov,aspect] of [[start,shot,59,594/368],[edge,new Vector3(-694,7,-169),59,594/368],
   [edge,new Vector3(-709,6,-186),69,390/844],[new Vector3(-739.67,1.68,-220.3),new Vector3(-698,6.7,-179),56,844/390]]){
   render(g,eye,.5,.2,3)
   const camera=new PerspectiveCamera(fov,aspect,.055,6200)
   camera.position.copy(eye);camera.lookAt(focus);camera.updateMatrixWorld(true)
   const p=jet.geometry.attributes.position
   let visible=0
   for(let i=0;i<p.count;i+=3){
     const v=new Vector3().fromBufferAttribute(p,i)
     if(v.y<4)continue
     v.project(camera)
     if(Math.abs(v.x)<.9&&Math.abs(v.y)<.93&&v.z<1&&v.z>0)visible++
   }
   assert.ok(visible>240,'spray outside field '+visible)
   console.log('Wynn projection', {fov,aspect,visible})
 }
 let samples=0
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3)
 for(let x=-741;x<-676;x+=1.72)for(let z=-221;z<-153;z+=1.73){
   ray.ray.origin.set(x,2,z)
   assert.equal(!!ray.intersectObject(water,false).length,contains(x,z,lake.points))
   samples++
 }
 assert.ok(samples>1300)
 const from=new Vector3(-676.4,1.68,-205.14),plates=root.getObjectByName('湖西 · marquee')
 const raySign=new Raycaster(from,new Vector3(-745.25,20.5,-209.49).sub(from).normalize(),0,87)
 const hits=raySign.intersectObjects([plates,tower])
 assert.equal(hits[0]?.object,plates,'folded crown obscures the display')
 assert.equal(g.getObjectByName('文化廣場 · spray').visible,false)
})
test('reject absent or conflicting surveys without displacing a neighbour',()=>{
 const make=changes=>{
   const data={...scenery,ground:{...scenery.ground,water:[...scenery.ground.water]},buildings:[...scenery.buildings]}
   changes(data)
   return createPublicWalks(data)
 }
 for(const action of [
   d=>{d.ground.water=d.ground.water.filter(o=>o.id!==192180036)},
   d=>{const copy=structuredClone(lake);copy.points[9][0]+=.01;d.ground.water.push(copy)}
 ]){
   const g=make(action)
   try{assert.equal(render(g),undefined);assert.equal(g.claimed.size,0)}finally{g.dispose()}
 }
 for(const change of [{heightSource:'height'},{zh:'大廈'},{pt:'Hotel'},{height:7},{kind:'office'},{base:5},{levels:3},{points:sign.points.slice().reverse()}]){
   const g=make(d=>d.buildings.push({...sign,...change}))
   try{
     assert.ok(render(g))
     assert.equal(g.claimed.size,0)
     assert.equal(g.getObjectByName('湖西 · bronze fans'),undefined)
   }finally{g.dispose()}
 }
})
test('every shoreline solid clears both drop-off lanes and the pedestrian routes at their narrowest point',t=>{
 const {g}=fixture(t)
 const pins=g.colliders.filter(o=>o.x>=-749&&o.x<=-674&&o.z>=-222&&o.z<=-153)
 assert.equal(pins.length,23)
 const roads=city.roads.filter(o=>[46510096,372591215,563530307,709213457,378721682,503068601].includes(o.id))
 const paths=city.paths.filter(o=>[709213450,709213451,709213452,709213453].includes(o.id))
 assert.equal(roads.length+paths.length,10)
 let min=Infinity,steps=0
 for(const w of [...paths,...roads])for(let i=1;i<w.points.length;i++){
   const [a,b]=w.points[i-1],[u,v]=w.points[i],n=Math.ceil(Math.hypot(u-a,v-b)/.08)
   for(let j=0;j<=n;j++){
     const x=a+(u-a)*j/n,z=b+(v-b)*j/n
     for(const o of pins){
       const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z
       const d=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-o.width/2),Math.max(0,Math.abs(dx*s+dz*c)-o.depth/2))
       min=Math.min(min,d)
       assert.ok(d>(paths.includes(w)?.84:w.width*.5+.33),'blocked '+[w.id,x,z,d])
     }
     steps++
   }
 }
 assert.ok(steps>4500)
 console.log('Wynn streets and walks', {steps,min})
})
test('manifolds stay distinct below the high and low spray outlets',t=>{
 const {root}=fixture(t)
 const p=root.getObjectByName('湖岸 · coping').geometry.attributes.position
 const outlets=[]
 for(let i=0;i<p.count;i++){
   if(Math.abs(p.getY(i)+.013)>1e-6)continue
   const n=Math.abs(p.getY(i+1)-.211)<1e-6?6:4
   let x=0,z=0
   for(let j=0;j<n;j++){
     x+=p.getX(i+2*j)/n
     z+=p.getZ(i+2*j)/n
   }
   assert.ok(contains(x,z,lake.points))
   assert.ok(outlets.every(o=>Math.hypot(o.x-x,o.z-z)>.245),'overlapping fittings at '+[x,z])
   outlets.push({x,z});i+=n*2-1
 }
 assert.ok(outlets.length>200)
 console.log('Wynn fittings',outlets.length)
})
test('sweeping upward arcs, mist, wet paving and night caustics stay inside the original ring, with no buffer churn',t=>{
 const {g,root}=fixture(t)
 const shapes=['水簾 · columns','水簾 · mist','池底 · glints'].map(k=>root.getObjectByName(k))
 assert.ok(shapes.every(o=>o?.isMesh&&o.material.fog&&o.material.depthTest&&!o.material.depthWrite))
 const [jet,mist,glow]=shapes
 const haze=mist.geometry.attributes.color
 assert.equal(haze.itemSize,4)
 assert.ok(haze.count>jet.geometry.attributes.position.count)
 let plume=0,fringe=0
 for(let i=0;i<haze.count;i++){
   const alpha=haze.getW(i)
   if(alpha>0&&alpha<.6)plume++
   if(alpha===0)fringe++
 }
 assert.ok(fringe>plume&&plume>500,'volumetric spray needs density and a soft fringe')
 const stone=root.getObjectByName('湖岸 · coping'),water=root.getObjectByName('表演湖 · water')
 const attr=jet.geometry.attributes.position,first=attr.array.slice(),startWet=stone.material.roughness,initial=glow.material.opacity
 const uv=water.material.normalMap.offset.clone()
 let moves=0,hi=0,low=Infinity
 for(let f=1;f<=70;f++){
   render(g,edge,1,1,f/7)
   assert.equal(attr,jet.geometry.attributes.position)
   assert.ok(jet.visible&&mist.visible)
   let peak=0
   for(const m of shapes){
     const p=m.geometry.attributes.position
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
       assert.ok(Number.isFinite(y+x+z)&&contains(x,z,lake.points)&&y>=-.025&&y<23, [m.name,x,y,z].join())
       if(m===jet){
         peak=Math.max(peak,y)
         if(Math.abs(y-first[3*i+1])>.2)moves++
       }
     }
   }
   hi=Math.max(hi,peak);low=Math.min(low,peak)
 }
 assert.ok(hi>11&&hi-low>1.1&&moves>attr.count*2,JSON.stringify({hi,low,moves}))
 assert.ok(glow.material.opacity>initial+.24)
 assert.ok(stone.material.roughness<startWet-.2)
 assert.ok(uv.distanceTo(water.material.normalMap.offset)>.001)
 const saved=attr.array.slice(),t0=attr.version
 render(g,new Vector3(200,3,0),0,0,22)
 assert.equal(attr.version,t0)
 assert.ok(!jet.visible&&!mist.visible)
 render(g,edge,1,1,10)
 assert.deepEqual(attr.array,saved,'same time must give the same water')
 const lights=jet.geometry.attributes.color,nightColors=lights.array.slice()
 render(g,edge,0,1,10)
 assert.notDeepEqual(lights.array,nightColors)
 const fog=mist.geometry.attributes.position,nightDrops=fog.array.slice()
 render(g,new Vector3(-505,2,-150),0,1,11)
 assert.ok(!mist.visible)
 render(g,edge,0,1,11)
 assert.notDeepEqual(fog.array,nightDrops)
 const v=fog.version
 render(g,edge,0,1,11)
 assert.equal(fog.version,v)
 console.log('Wynn animation', {hi,low,moves})
})
test('stable bounded batches near, behind the boulevard and over the lake, release once',t=>{
 const {g,root}=fixture(t),resources=new Map()
 const watch=o=>{
   if(!o||resources.has(o))return
   resources.set(o,0)
   o.addEventListener('dispose',()=>resources.set(o,resources.get(o)+1))
 }
 root.traverse(m=>{
   if(!m.isMesh)return
   for(const o of [m.geometry,m.material,m.material.map,m.material.normalMap,m.material.emissiveMap])watch(o)
 })
 for(const [view,max,budget] of [[edge,9,30000],[new Vector3(-507,2,-151),7,20500],[new Vector3(0,3,0),3,3000],[edge,9,30000]]){
   render(g,view,1,.43,4.1)
   let calls=0,tri=0
   root.traverseVisible(o=>{
     if(!o.isMesh)return
     calls++;tri+=o.geometry.index.count/3
     assert.ok(resources.has(o.geometry)&&resources.has(o.material))
     assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
     const a=new Vector3(),b=new Vector3(),c=new Vector3()
     const {attributes:{position:p},index}=o.geometry
     for(let i=0;i<index.count;i+=3){
       a.fromBufferAttribute(p,index.getX(i))
       b.fromBufferAttribute(p,index.getX(i+1))
       c.fromBufferAttribute(p,index.getX(i+2))
       const area2=b.sub(a).cross(c.sub(a)).length()
       if(!(area2>1e-8))assert.fail('degenerate face in '+o.name+' at '+i)
     }
   })
   console.log('Wynn budget', {calls,tri})
   assert.ok(calls<=max&&tri<=budget&&calls>=1)
 }
 g.dispose();g.dispose()
 assert.ok([...resources.values()].every(n=>n===1))
})
