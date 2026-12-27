import {createHash} from 'node:crypto'
import {Physics} from '../src/sim/physics.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3,Box3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const ids=[807699986,807699987,807699988,823044818,823044821]
const target=new Vector3(-787.44,1.7,-332.09)
const eye=new Vector3(-846.08,1.68,-319.62)
const get=t=>{
 const g=createLisboaHotel(scenery)
 t.after(()=>g.dispose())
 return g
}
function meshes(g,cam=eye,night=1,wet=.6){
 g.update(cam,night,wet);g.updateMatrixWorld(true)
 const all=[]
 g.traverseVisible(o=>{if(o.isMesh)all.push(o)})
 return all
}
const down=(draw,x,z)=>new Raycaster(new Vector3(x,88,z),new Vector3(0,-1,0),0,89).intersectObjects(draw,false)[0]?.point.y

test('five named elements around the 1–5 hotel podium are inseparable, other sites are untouched',t=>{
 const before=JSON.stringify(scenery.buildings)
 const g=get(t)
 assert.deepEqual([...g.claimed].sort(),ids)
 assert.equal(JSON.stringify(scenery.buildings),before)
 const plan=scenery.buildings.filter(b=>ids.includes(b.id))
 const reject=data=>{
   const q=createLisboaHotel(data)
   assert.equal(q.claimed.size+q.colliders.length+q.children.length,0)
   q.update(eye,1,1);q.dispose()
 }
 for(const b of plan){
   reject({...scenery,buildings:plan.filter(other=>other!==b)})
   const wrong=structuredClone(b)
   wrong.points.at(-1)[1]+=.05
   reject({...scenery,buildings:[...plan,wrong]})
   reject({...scenery,buildings:[...plan,{...b,height:201}]})
 }
 for(const id of [823044820,823044822,751584968]){
   reject({...scenery,roads:scenery.roads.filter(r=>r.id!==id)})
   const moved=structuredClone(scenery.roads.find(r=>r.id===id))
   moved.points[1][0]+=.5
   reject({...scenery,roads:[...scenery.roads,moved]})
 }
 reject({...scenery,ground:{...scenery.ground,paths:scenery.ground.paths.filter(r=>r.id!==751610344)}})
})

test('the round entrance tower, low hall, stepped back tower and angled wing keep distinct silhouettes',t=>{
 const g=get(t)
 for(const d of [1080,350,121,640,90]){
   const visible=meshes(g,new Vector3(-750-d,1.75,-360))
   const tip=down(visible,-787.44,-332.09),hall=down(visible,-788.32,-378.57)
   const back=down(visible,-749,-393),wing=down(visible,-729,-333)
   assert.ok(tip>50&&tip<61&&hall>35&&hall<47,'two round roofs '+[tip,hall])
   assert.ok(back>68&&back<=76.8+.02&&Math.abs(wing-37.3)<.1,'wings '+[back,wing])
   assert.ok(Math.abs(new Box3().setFromObject(g).max.y-76.8)<.04)
   for(let k=0;k<12;k++){
     const u=Math.cos(k*Math.PI/6),v=Math.sin(k*Math.PI/6)
     const p=new Vector3(target.x+u*26,33,target.z+v*26)
     const hit=new Raycaster(p,new Vector3(-u,0,-v),0,24).intersectObjects(visible,false)[0]
     assert.ok(hit&&hit.distance>4&&hit.distance<9,'no round gallery '+k)
   }
 }
 const all=meshes(g)
 const radial=[]
 for(let k=0;k<128;k++){
   const a=Math.PI*.5+k*Math.PI/256,c=Math.cos(a),s=Math.sin(a)
   const origin=new Vector3(target.x+c*25,30,target.z+s*25)
   radial.push(new Raycaster(origin,new Vector3(-c,0,-s),0,10).intersectObjects(all,false)[0].distance)
 }
 assert.ok(Math.max(...radial)-Math.min(...radial)>.86,'projecting cage ribs')
 assert.ok(radial.filter((x,i)=>i&&Math.abs(x-radial[i-1])>.65).length>=10)
})

test('arrival arcade, paths, two covered drives and the road to Grand Lisboa are clear at full width',t=>{
 const g=get(t),draw=meshes(g),found=new Set(),covered=new Set()
 const clearance=(x,z,b)=>{
   const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
   return Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-b.width/2),Math.max(0,Math.abs(s*dx+c*dz)-b.depth/2))
 }
 let checked=0,probes=0
 const routes=[...city.roads,...city.paths.filter(r=>r.layer===0)]
 const up=new Vector3(0,1,0)
 for(const r of routes)for(let i=1;i<r.points.length;i++){
   const [x,z]=r.points[i-1],[px,pz]=r.points[i]
   const dx=px-x,dz=pz-z,d=Math.hypot(dx,dz)
   if(!d||x< -870-d||z< -460-d||x> -635+d||z> -270+d)continue
   const n=Math.ceil(d/.33),half=r.width/2
   for(let j=0;j<=n;j++){
     const u=x+dx*j/n,v=z+dz*j/n
     if(u< -845||u> -670||v< -444||v> -285)continue
     found.add(r.id);checked++
     for(const box of g.colliders){
       if(box.base>=5.1)continue
       assert.ok(clearance(u,v,box)>half+.18,'collision '+[r.id,u,v,JSON.stringify(box)])
     }
     if(j%6&&j!==n)continue
     if(![823044820,823044819,823044822,751584968,751610344,490741602,305387569].includes(r.id))continue
     for(const w of [-half,0,half]){
       const pos=new Vector3(u+w*dz/d,.07,v-w*dx/d)
       const top=new Raycaster(pos,up,0,8.5).intersectObjects(draw,false)[0]
       assert.ok(!top||top.distance>5.03,'soffit '+[r.id,u,v,w,top?.distance])
       if(top&&w===0)covered.add(r.id)
       probes++
     }
   }
 }
 for(const id of [206824341,206824343,751610344,751584968,490741602,823044819,823044820,823044822])assert.ok(found.has(id))
 for(const id of [751610344,823044820,823044822])assert.ok(covered.has(id))
 assert.ok(checked>1600&&probes>230&&g.colliders.length>32)
 console.log('Hotel Lisboa clearance',checked,probes,[...covered])
})

test('closed typed PBR geometry, primary illumination and streaming hysteresis stay bounded',t=>{
 const g=get(t),all=meshes(g),owned=new Set()
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const m of all){
   assert.ok(m.material.fog&&m.material.depthTest&&m.material.depthWrite)
   const geo=m.geometry,ix=geo.index
   for(const r of [m.material,geo])owned.add(r)
   assert.ok(geo.attributes.normal.array.every(Number.isFinite))
   for(let k=0;k<ix.count;k+=3){
     a.fromBufferAttribute(geo.attributes.position,ix.getX(k))
     b.fromBufferAttribute(geo.attributes.position,ix.getX(k+1))
     c.fromBufferAttribute(geo.attributes.position,ix.getX(k+2))
     assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12,'zero surface '+m.name+' '+k)
   }
 }
 const active=meshes(g,eye,0,0),glass=active.find(m=>m.material.roughness<.4)
 assert.ok(glass&&active.length<all.length)
 const dry=glass.material.roughness
 let count=0
 for(const r of owned)r.addEventListener('dispose',()=>count++)
 for(const [d,maxDraw,maxTri] of [[1490,3,14000],[360,5,44000],[110,7,76000],[1300,3,14000]]){
   const visible=meshes(g,new Vector3(-750-d,2,-360),1,1)
   const tris=visible.reduce((s,m)=>s+m.geometry.index.count/3,0)
   console.log('Hotel Lisboa',d,visible.length,tris)
   assert.ok(tris<=maxTri&&tris>2800&&visible.length<=maxDraw)
   assert.ok(visible.every(m=>all.includes(m)))
 }
 assert.ok(glass.material.roughness<dry)
 g.dispose();g.dispose()
 assert.equal(count,owned.size);assert.equal(g.children.length+g.colliders.length,0)
})

test('the actual soffit reproduces the 62 joined vertices offered with the map',t=>{
 const g=get(t),geo=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
 const hotel=geo.relations[13857747],ring=[]
 assert.equal(hotel.tags.height,'27.8')
 assert.equal(hotel.tags.building,'hotel')
 assert.deepEqual(hotel.members,[[192182406,'outer'],[1035510714,'outer'],[1035510715,'outer']])
 for(const [id] of hotel.members){
   const way=geo.ways[id].points
   if(ring.length)assert.deepEqual(ring.pop(),way[0])
   ring.push(...way)
 }
 assert.deepEqual(ring.pop(),ring[0]);assert.equal(ring.length,62)
 assert.equal(createHash('sha256').update(JSON.stringify(ring)).digest('hex'),
   '4599695de2a84d6c6c68ede60d0bbd6c620c45f0ceaaa251f92884acdde9aa20')
 const element=meshes(g).find(o=>o.name==='雙圓頂與酒店樓翼'),v=element.geometry.attributes.position
 for(const [x,z] of ring){
   let found=false
   for(let i=0;i<v.count;i++)if(Math.hypot(v.getX(i)-x,v.getY(i)-6.51,v.getZ(i)-z)<.001){found=true;break}
   assert.ok(found,'missing hotel soffit corner '+[x,z])
 }
})

test('Rapier lets a sedan drive through both loops but stops a pedestrian at the glazed doors',async t=>{
 const g=get(t)
 await Physics.init()
 const simulation=new Physics()
 t.after(()=>simulation.dispose())
 simulation.replace(g.colliders)
 let samples=0
 for(const id of [823044820,823044822]){
   const {points}=city.roads.find(r=>r.id===id)
   for(let j=1;j<points.length;j++){
     const [x,z]=points[j-1],[u,v]=points[j]
     const dx=u-x,dz=v-z,n=Math.ceil(Math.hypot(dx,dz)/.43)
     const sedan={width:1.92,length:4.56,yaw:Math.atan2(dx,dz),roof:1.7}
     for(let i=0;i<n;i++){
       const motion=simulation.move({x:x+dx*i/n,y:0,z:z+dz*i/n},{x:dx/n,y:0,z:dz/n},undefined,sedan)
       assert.ok(Math.hypot(motion.x-dx/n,motion.z-dz/n)<.001,'stopped on '+id)
       samples++
     }
   }
 }
 assert.ok(samples>230)
 const stop=simulation.move({x:-808,y:0,z:-328.5},{x:5,y:0,z:0})
 assert.ok(stop.x>2&&stop.x<3.2,'walked into the door '+stop.x)
 console.log('Hotel Lisboa vehicle sweeps',samples)
})
