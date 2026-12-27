import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Raycaster,Texture,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {projectToSegment} from '../src/world/types.ts'
import {CityIndex} from '../src/world/index.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(map)
const city=new CityIndex(map),alt=gradedRoads(map.roads),{scenery}=napePreload(city,alt)
const view=selectView(city,alt,{id:1,x:-479,z:-262})
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const tex=new Texture()
tex.userData.sharedSurface=true
const finish={color:tex,normal:tex,arm:tex}
const mats={road:finish,slab:finish,walk:finish}
const street=new Avenue(view,kernel,mats),art=createPublicWalks(scenery)
street.updateMatrixWorld(true);art.updateMatrixWorld(true)
after(()=>{street.dispose();art.dispose();tex.dispose()})
const asphalt=street.children.find(t=>t.material?.name==='Basalt aggregate')
const close=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' ≠ '+b)
const down=(x,z)=>new Raycaster(new Vector3(x,.1,z),new Vector3(0,-1,0),0,.17)
function crossing(id,x,z,dx,dz,width,roadWidth){
 const len=Math.hypot(dx,dz),u=dx/len,v=dz/len
 const project=([a,b])=>[(a-x)*u+(b-z)*v,(b-z)*u-(a-x)*v]
 return {id,width,roadWidth,project,at:(t,d)=>[x+t*u-d*v,z+t*v+d*u]}
}
// The published 12 m and 6 m are local crossing widths. Check perpendicular
// to each foot movement, independently of the render-side clipping code.
const north=crossing(2917006405,-479.09,-296.05,0,1,12,13.25)
const south=crossing(518471408,-480.36,-245.48,11.76,19.18,6,6.95)
function instances(root){
 const items=[]
 for(const o of root.children)if(o.name==='furniture-box'||o.name==='furniture-stripe'){
   const m=new Matrix4(),c=new Color()
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,m);o.getColorAt(i,c)
     if(o.name==='furniture-box'&&c.getHex()!==0xb0ada5)continue
     const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,z])=>{
       const p=new Vector3(x,0,z).applyMatrix4(m)
       return [p.x,p.z]
     })
     items.push({color:c.getHex(),corners})
   }
 }
 return items
}
const furniture=instances(street)
test('both signal crossings span the published widths with paired LC-15W lines on asphalt',()=>{
 const paint=art.getObjectByName('藝園 · crossings').geometry.attributes.position
 for(const c of [north,south]){
   const half=c.width/2
   const positions=Array.from({length:paint.count},(_,i)=>[paint.getX(i),paint.getZ(i)])
    .filter(p=>Math.abs(c.project(p)[0])<10)
   for(const side of [-1,1]){
     const band=positions.filter(p=>side*c.project(p)[1]>0)
     assert.ok(band.length>=4,'missing boundary '+c.id)
     const offsets=band.map(p=>side*c.project(p)[1])
     close(Math.max(...offsets),half)
     close(Math.min(...offsets),half-.15)
     const along=band.map(p=>c.project(p)[0])
     assert.ok(Math.max(...along)-Math.min(...along)>c.roadWidth-1)
     for(const p of band)assert.ok(down(...p).intersectObject(asphalt,false).length,'unsupported line '+p)
   }
   for(const t of furniture)if(t.color===0xebece2){
     assert.ok(!t.corners.some(p=>Math.abs(c.project(p)[0])<c.roadWidth/2&&Math.abs(c.project(p)[1])<half),'double paint '+c.id)
   }
 }
})

// Intersect the complete footprint, including a long kerb whose midpoint
// and both ends lie outside the crossing rectangle.
function clip(points,distance){
 const result=[]
 for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],u=distance(a),v=distance(b)
   if(u>=0)result.push(a)
   if((u<0)!==(v<0))result.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)))
 }
 return result
}
function corridor(points,c,half,reach){
 let p=points.map(c.project)
 for(const sign of [-1,1]){
   p=clip(p,([t])=>reach-sign*t)
   p=clip(p,([,d])=>half-sign*d)
 }
 return p
}
test('both kerbs and lane markings stop at the crossing, including the short bend before Sintra',()=>{
 const issues=[]
 for(const c of [north,south]){
   const half=c.width/2,reach=c.roadWidth/2+1
   const adjacent=new Set()
   for(const {color,corners} of furniture){
     const inside=corridor(corners,c,half,reach)
     if(inside.length)issues.push([c.id,color.toString(16),inside[0].map(x=>+x.toFixed(2))])
     if(color===0xb0ada5)for(const [t,d] of corridor(corners,c,half+2.8,reach)){
       if(Math.abs(t)>c.roadWidth/2-.7)adjacent.add(Math.sign(t)+','+Math.sign(d))
     }
   }
   assert.equal(adjacent.size,4,'missing return kerbs at '+c.id)
 }
 console.log('intrusions',issues)
 assert.deepEqual(issues,[])
})

function ribbon(id,r=view.district.roads.find(r=>r.id===id)){
 const strip=ribbonData(kernel,r,view.altitude,-r.width/2,r.width/2)
 const cells=[]
 for(let i=7;i<strip.length;i+=7){
   const ring=[i-7,i-4,i+3,i].map(j=>[strip[j],strip[j+2]])
   const cut=ring.map(([x,z],i)=>{
     const [a,b]=ring[(i+1)%4]
     return ([u,v])=>(u-x)*(b-z)-(v-z)*(a-x)
   })
   cells.push(cut)
 }
 return cells
}
function area(p){
 let result=0
 for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[a,b]=p[(i+1)%p.length]
   result+=x*b-a*z
 }
 return Math.abs(result)/2
}
function intrusion(mesh,cells){
 const {index,attributes:{position:q}}=mesh.geometry
 let sum=0
 for(let i=0;i<index.count;i+=3){
   const tri=[0,1,2].map(j=>[q.getX(index.getX(i+j)),q.getZ(index.getX(i+j))])
   if(!tri.some(([x,z])=>x> -535&&x< -425&&z> -316&&z< -218))continue
   for(const edges of cells){
     let p=tri
     for(const edge of edges)if(p.length)p=clip(p,edge)
     if(p.length>2)sum+=area(p)
   }
 }
 return sum
}
const red=art.getObjectByName('藝園 · red pavers'),stone=art.getObjectByName('NAPE · limestone wave')
test('the garden paving stops at Sintra asphalt and meets the full tilted crossing landing',()=>{
 const cells=ribbon(206824223)
 const redArea=intrusion(red,cells),stoneArea=intrusion(stone,cells)
 console.log('Sintra pavement on asphalt (m², triangle sums)',{redArea,stoneArea})
 assert.ok(redArea<.0001&&stoneArea<.0001,'paving crosses the road edge')
 const covered=(x,z)=>down(x,z).intersectObjects([red,stone],false).length
 for(let i=-29;i<=29;i++){
   const d=i/10
   for(const t of [-3.84,-4.4,-5.4,-6.4]){
     const p=south.at(t,d)
     assert.ok(covered(...p),'gap in landing '+p)
   }
   for(const [x,z] of [[-479.14,-287],[-479.2,-271],[-479.24,-261.2],[-480.7,-256]]){
     assert.ok(covered(x+d,z),'gap in garden '+[x+d,z])
   }
 }
})

test('the lateral paving meets the garden paths without covering the west entrance or the east turn',()=>{
 const cuts=[]
 for(const id of [819061603,1476224885,192182414,1031306886]){
   const cells=ribbon(id)
   const area=intrusion(red,cells)+intrusion(stone,cells)
   if(area>.0001)cuts.push([id,+area.toFixed(4)])
 }
 assert.deepEqual(cuts,[])
 for(const q of [[-528.1,-271.03],[-507,-271],[-458,-270.91],[-450,-274.7],[-460,-266.82]]){
   assert.ok(down(...q).intersectObject(stone,false).length,'missing east-west path '+q)
 }
})

test('the northern crossing paint stops before the covered hotel driveway',()=>{
 const paint=art.getObjectByName('藝園 · crossings')
 const overlap=intrusion(paint,ribbon(754941113))
 assert.ok(overlap<.0001,'paint encroaches on the covered road by '+overlap+' m²')
})

const route=[[-479.09,-303],[-479.09,-289],[-479.19,-271],[-479.24,-261.2],
   [-480.7,-256],[-483.65,-250.79],[-480.36,-245.48],[-475.85,-238.13]]
test('the two openings and the turn to the island have a continuous clear walking axis',()=>{
 for(const o of [...street.obstacles,...art.colliders]){
   if(Math.hypot(o.x+479,o.z+265)>70)continue
   for(let i=1;i<route.length;i++){
     const delta=projectToSegment(o.x,o.z,route[i-1],route[i]).distance
     assert.ok(delta>.44+Math.hypot(o.width,o.depth)/2,'blocked by '+[o.x,o.z])
   }
 }
})

test('a changed street width restores generic street markings and drops only the affected custom pair',()=>{
 const revised=roads=>roads.map(r=>r.id===206824223?{...r,width:7.15}:r)
 const garden=createPublicWalks({...scenery,roads:revised(scenery.roads)})
 const road=new Avenue({...view,district:{...view.district,roads:revised(view.district.roads)}},kernel,mats)
 try{
   const paint=garden.getObjectByName('藝園 · crossings').geometry.attributes.position
   assert.ok(paint.count>=8)
   for(let i=0;i<paint.count;i++)assert.ok(paint.getZ(i)<-289)
   assert.ok(instances(road).some(t=>t.color===0xebece2&&corridor(t.corners,south,3,3.5).length))
 }finally{garden.dispose();road.dispose()}
})

test('widened junctions keep pavement and decorative bands off the full carriageway, in the street and in offline tooling',()=>{
 for(const [id,width] of [[206824223,7.15],[206824223,7.35],[819061603,13.65],[819061603,15.25]]){
  const r={...view.district.roads.find(w=>w.id===id),width}
  const roads=scenery.roads.map(w=>w.id===id?r:w)
  const cells=ribbon(id,r)
  for(const engine of [undefined,kernel]){
   const garden=createPublicWalks({...scenery,roads},engine)
   try{
    const surfaces=['藝園 · red pavers','NAPE · limestone wave'].map(n=>garden.getObjectByName(n))
    const overlap=surfaces.map(m=>intrusion(m,cells))
    console.log('widened street',id,width,engine?'WASM':'offline',overlap)
    assert.ok(overlap.every(a=>a<.0001),'overlap on '+id+' / '+width+' '+overlap)
    // Preserve the central east-west path and the other, unchanged landing.
    for(const q of [[-479.19,-270.94],[-467.3,-270.95],
        id===206824223?[-479.09,-289.15]:[-480.7,-255.6]]){
      assert.ok(down(...q).intersectObjects(surfaces,false).length,'lost paving at '+q)
    }
    if(engine){
      const q=id===206824223?[-480.46,-250.19]:[-479.09,-296.05+width/2+.16]
      assert.ok(down(...q).intersectObjects(surfaces,false).length,'short of revised road '+q)
    }
   }finally{garden.dispose()}
  }
 }
})

test('a tall runner crosses both ways through the street and garden colliders without jumping',async()=>{
 await Physics.init()
 const physics=new Physics()
 try{
   physics.sizePerson(1.98,.37)
   physics.replace([...street.obstacles,...art.colliders])
   for(const points of [route,route.toReversed()]){
     const p=new Walker(physics,...points[0])
     p.place(...points[0])
     for(const [x,z] of points.slice(1)){
       const distance=()=>Math.hypot(x-p.x,z-p.z)
       const limit=Math.ceil(distance()*60/5.4)+40
       for(let i=0;i<limit&&distance()>.14;i++){
         p.step({yaw:Math.atan2(x-p.x,z-p.z),forward:1,run:true},1/60)
         const h=surface(view.district,view.altitude,p.x,p.z,p.ground)
         assert.notEqual(h.kind,'sea')
         p.followGround(h.y)
         assert.ok(Math.abs(p.y-h.y)<.003&&p.action!=='jump')
       }
       assert.ok(distance()<=.14,'stopped at '+[p.x,p.z]+' before '+[x,z])
     }
   }
 }finally{physics.dispose()}
})
