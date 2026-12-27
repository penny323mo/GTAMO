import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Vector3,Raycaster} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'

const city=new CityIndex(JSON.parse(gunzipSync(readFileSync('public/macao.json.gz'))))
const sites=[
 {lot:12,x:-293.2,z:115.515,bounds:[-354.21,-232.18,85.15,145.88],levels:[12,21],roads:[820474485,183819437,711712866,491134536]},
 {lot:25,x:71.21,z:189.86,bounds:[13.66,128.76,161.36,218.36],levels:[12,17],roads:[347053234,708080518,1029642988,41896782]}
]
async function make(){
 const {createNapeOffices}=await import('../src/roma/nape-offices.ts')
 const root=createNapeOffices()
 root.updateMatrixWorld(true)
 return root
}
test('the gap between the two tower plates remains open above the site perimeter',async()=>{
 const root=await make()
 try{
  assert.equal(root.children.length,2)
  for(const s of sites){
   const group=root.children.find(g=>g.userData.lot===s.lot)
   assert.ok(group)
   const towers=group.children.filter(o=>o.userData.levels)
   assert.deepEqual(towers.map(t=>t.userData.levels),s.levels)
   const boxes=towers.map(t=>new Box3().setFromObject(t))
   assert.ok(boxes[0].max.x+9<boxes[1].min.x)
   assert.ok(boxes[0].max.y>=46&&boxes[0].max.y<=64)
   assert.ok(boxes[1].max.y>=s.levels[1]*3.75&&boxes[1].max.y<=s.levels[1]*5.1)
   const [left,right,front,back]=s.bounds
   for(const b of boxes){
    assert.ok(b.min.x>left&&b.max.x<right&&b.min.z>front&&b.max.z<back)
    assert.ok(b.max.x-b.min.x<50&&b.max.z-b.min.z<54)
   }
   // No private site roof or unbroken curtain stretching across the street.
   const probe=new Raycaster(new Vector3(s.x,110,s.z),new Vector3(0,-1,0),0,85)
   assert.equal(probe.intersectObject(group).length,0)
   for(const b of boxes){
    const centre=b.getCenter(new Vector3())
    probe.ray.origin.set(centre.x,110,centre.z)
    assert.ok(probe.intersectObject(group).length>0)
   }
  }
 }finally{root.dispose()}
})

test('Rapier protects each construction site while leaving all eight adjacent street axes and footways clear',async()=>{
 await Physics.init()
 const root=await make(),physics=new Physics()
 try{
  physics.replace(root.colliders)
  for(const s of sites){
   const [l,r,n,b]=s.bounds
   const d=city.select(s.x,s.z,85,58)
   const local=root.colliders.filter(c=>Math.abs(c.x-s.x)<61)
   assert.ok(local.length>=6)
   for(const c of local){
    const a=Math.abs(Math.cos(c.yaw)),t=Math.abs(Math.sin(c.yaw))
    const w=.5*(c.width*a+c.depth*t),v=.5*(c.depth*a+c.width*t)
    assert.ok(c.x-w>l&&c.x+w<r&&c.z-v>n&&c.z+v<b)
    for(const id of s.roads){
     const road=d.roads.find(o=>o.id===id)
     assert.ok(road)
     for(const x of [c.x-w,c.x+w])for(const z of [c.z-v,c.z+v])
      for(let k=1;k<road.points.length;k++)
       assert.ok(projectToSegment(x,z,road.points[k-1],road.points[k]).distance>=road.width/2+2.15,String(id))
    }
   }
   for(const [x,z] of [[l-1,s.z],[r+1,s.z],[s.x,n-.8],[s.x,b+1]])assert.ok(physics.isClear(x,0,z))
   for(const id of s.roads){
    const road=d.roads.find(o=>o.id===id)
    for(let k=1;k<road.points.length;k++){
     const [x,z]=road.points[k-1],[xx,zz]=road.points[k],dx=xx-x,dz=zz-z
     for(let j=0;j<6;j++){
      const p={x:x+dx*j/6,y:0,z:z+dz*j/6},d={x:dx/6,y:0,z:dz/6}
      const actual=physics.move(p,d,undefined,{width:2.45,length:10,yaw:Math.atan2(dx,dz)})
      assert.ok(Math.hypot(actual.x-d.x,actual.z-d.z)<.002,String(id))
     }
    }
   }
   for(const y of [1.1,1.78]){
    const hit=physics.sight({x:l-4,y,z:s.z},{x:r+4,y,z:s.z})
    assert.ok(hit>3&&hit<13)
   }
   const p={x:s.x,y:0,z:n-2}
   assert.ok(physics.move(p,{x:0,y:0,z:18}).z<9)
   assert.ok(physics.sight({x:s.x,y:27,z:n-2},{x:s.x,y:27,z:b+2})>55)
  }
 }finally{root.dispose();physics.dispose()}
})

test('the street views see a guard wall, separate ribbed glazing and scaffolded floor plates, with bounded draw cost',async()=>{
 const root=await make()
 try{
  const meshes=[],mats=new Set(),geo=new Set()
  let triangles=0,sloped=0
  root.traverse(o=>{
   if(!o.isMesh)return
   meshes.push(o);geo.add(o.geometry);mats.add(o.material)
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal
   assert.ok(g.index&&n&&g.boundingSphere.radius>0)
   triangles+=g.index.count/3
   for(let i=0;i<p.count;i++){
    assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+n.getX(i)+n.getY(i)+n.getZ(i)))
    if(Math.abs(n.getX(i)*n.getZ(i))>.04)sloped++
   }
  })
  assert.ok(sloped>300)
  assert.ok(triangles>9000&&triangles<80000,String(triangles))
  assert.ok(meshes.length<=26,String(meshes.length))
  const lamp=[...mats].find(m=>m.name.includes('lamps'))
  const glass=[...mats].find(m=>m.name.includes('glass'))
  const net=[...mats].find(m=>m.name.includes('mesh'))
  assert.ok(lamp&&glass&&net&&net.transparent&&net.opacity<.9)
  root.update(new Vector3(128,1.7,160),0,0)
  const dry=glass.roughness,day=lamp.emissiveIntensity
  const calls=()=>{let c=0;root.traverseVisible(o=>{if(o.isMesh)c++});return c}
  const near=calls()
  root.update(new Vector3(128,1.7,160),1,1)
  assert.ok(glass.roughness<dry&&lamp.emissiveIntensity>day)
  root.update(new Vector3(900,2,600),0,0)
  assert.ok(calls()<near&&calls()>0)
  for(const s of sites){
   root.update(new Vector3(s.x,1.6,s.z-40),0,0)
   const ray=new Raycaster(new Vector3(s.x,1.62,s.z-40),new Vector3(0,0,1),0,24)
   assert.ok(ray.intersectObject(root).length)
  }
  let disposed=0
  for(const item of [...geo,...mats])item.addEventListener('dispose',()=>disposed++)
  root.dispose();root.dispose()
  assert.equal(disposed,geo.size+mats.size)
  assert.equal(root.children.length,0)
  console.log({triangles,meshes:meshes.length,near,materials:mats.size})
 }finally{root.dispose()}
})

test('each fenced site shares one locally drawn safety sheet across its four approaches and releases it on dispose',async()=>{
 const previous=globalThis.document,labels=[]
 const g={
  fillText(t){labels.push(t)},fillRect(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},fill(){},stroke(){},arc(){}
 }
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>g})}
 try{
  const root=await make(),maps=new Set(),art=[]
  root.traverse(o=>{
   if(!o.isMesh||!o.material.map)return
   maps.add(o.material.map);art.push(o)
   assert.ok(o.geometry.attributes.uv&&o.geometry.index.count===4*3*6)
  })
  assert.equal(maps.size,1);assert.equal(art.length,2)
  const [sheet]=maps
  assert.ok(sheet.image.width*sheet.image.height<=524288)
  assert.ok(labels.includes('LOTE 12')&&labels.includes('LOTE 25')&&labels.includes('小心車輛'))
  let released=0
  sheet.addEventListener('dispose',()=>released++)
  root.dispose();root.dispose()
  assert.equal(released,1)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})

// © OpenStreetMap contributors, ODbL 1.0. 192180026 and 328757017 are
// construction areas, not tower plates. Check the actual quadrilaterals.
test('all physical work, including the gate headers and lamps, fits the mapped construction sites',async()=>{
 const lots={
  12:[[-354.05,145.71],[-354.21,85.15],[-232.33,85.32],[-232.18,145.88]],
  25:[[13.66,161.85],[128.27,161.36],[128.76,217.86],[33.5,218.28],[14.13,218.36]]
 }
 const root=await make(),v=new Vector3()
 try{
  for(const site of root.children)site.traverse(o=>{
   if(!o.isMesh)return
   const p=o.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
    if(!contains(v.x,v.z,lots[site.userData.lot]))assert.fail(o.name+' at '+v.x+','+v.z)
   }
  })
 }finally{root.dispose()}
})
