import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {BufferGeometry,Mesh,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {createSeaview} from '../src/roma/seaview.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const ids=[334133654,334133648],pair=ids.map(id=>city.buildings.find(b=>b.id===id))
const [base,homes]=pair
const eye=new Vector3(-445.5,2,255)
function visible(root){
 const meshes=[]
 root.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
 return meshes
}
function frame(root,camera=eye,night=0,wet=0){
 root.update(camera,night,wet)
 root.updateMatrixWorld()
 const meshes=visible(root)
 return {draws:meshes.length,triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)}
}
function depth(root,x,y,z,dx,dy,dz){
 return new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz)).intersectObjects(visible(root),false)[0]?.distance
}
// A horizontal ray can only hit triangles spanning its height. Keep every
// original position and index for those triangles, with no change to the scene.
function scanline(root,y){
 const row=visible(root).map(m=>{
   const p=m.geometry.attributes.position,indices=m.geometry.index.array,selected=[]
   for(let i=0;i<indices.length;i+=3){
     const a=indices[i],b=indices[i+1],c=indices[i+2],u=p.getY(a),v=p.getY(b),w=p.getY(c)
     if(Math.min(u,v,w)<=y&&Math.max(u,v,w)>=y)selected.push(a,b,c)
   }
   const g=new BufferGeometry().setAttribute('position',p).setIndex(selected)
   const mesh=new Mesh(g,m.material)
   mesh.matrixWorld.copy(m.matrixWorld)
   return mesh
 })
 return (x,z,dx,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,0,dz)).intersectObjects(row,false)[0]?.distance
}
function contains(b,x,z){
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw),u=x-b.x,v=z-b.z
 return Math.abs(c*u-s*v)<=b.width/2&&Math.abs(s*u+c*v)<=b.depth/2
}
test('Seaview claims both real parcels together, keeps missing or stale geometry on the ordinary path',()=>{
 const originals=JSON.stringify(pair)
 const {scenery}=napePreload(new CityIndex(city),new Map())
 const building=createSeaview([...scenery.buildings,...pair])
 assert.deepEqual([...building.claimed].sort(),[...ids].sort())
 assert.equal(JSON.stringify(pair),originals)
 building.dispose()
 for(const input of [[],[base],[homes],[base,{...homes,height:null}],[base,{...homes,points:homes.points.slice(1)}],
    [base,{...homes,points:[...homes.points.slice(1),homes.points[0]]}],
    [homes,{...base,points:base.points.map(([x,z])=>[x+6,z])}]]){
   const out=createSeaview(input)
   assert.equal([...out.claimed].length,0)
   assert.equal(out.colliders.length,0)
   assert.equal(frame(out).draws,0)
   out.dispose()
 }
})
test('Seaview preserves the U-shaped residential roof over the lower deck, including at the skyline LOD',()=>{
 const root=createSeaview(pair)
 for(const cam of [eye,new Vector3(-400,2,406),new Vector3(-400,3,890)]){
   frame(root,cam)
   for(const [x,z,h] of [[-404,181,13.8],[-426,178,55.4],[-383,178,55.4],[-405,215,55.4]]){
     const y=100-depth(root,x,100,z,0,-1,0)
     assert.ok(Math.abs(y-h)<.01,JSON.stringify({x,z,y,h}))
   }
 }
 root.dispose()
})
test('Seaview southwest corner has real open reveals on both streets and a clear pavement',()=>{
 const root=createSeaview(pair)
 frame(root)
 const ground=root.colliders.filter(b=>(b.base??0)<1)
 assert.ok(ground.length>0&&ground.length<=16)
 for(const [i,j] of [[2,3],[4,5]]){
   const [x,z]=base.points[i],[xx,zz]=base.points[j],len=Math.hypot(xx-x,zz-z)
   const u=(xx-x)/len,v=(zz-z)/len,nx=v,nz=-u
   for(const [y,minimum] of [[2,.56],[6.6,.56],[11,.56],[15.3,.14],[30.9,.14]]){
     const hit=scanline(root,y)
     let inset=0,wall=0,openings=0,previous=false
     for(let t=.45;t<len-.45;t+=.12){
       const a=x+u*t,b=z+v*t,d=hit(a+nx*3,b+nz*3,-nx,-nz)-3
       assert.ok(Number.isFinite(d)&&d<1.8,'hole through building '+JSON.stringify({a,b,y,d}))
       if(d>minimum){inset++;if(!previous)openings++}
       if(d<.075)wall++
       previous=d>minimum
       if(y===2){
         assert.ok(ground.some(c=>contains(c,a-nx*.14,b-nz*.14)),'unprotected wall')
         assert.ok(!ground.some(c=>contains(c,a+nx*.4,b+nz*.4)),'blocked pavement')
       }
     }
     assert.ok(inset>len/.12*.20&&wall>len/.12*.07&&openings>=4,JSON.stringify({i,y,inset,wall,openings}))
   }
 }
 root.dispose()
})
test('Seaview uses finite indexed PBR geometry with bounded draw, buffer, weather and disposal costs',()=>{
 const root=createSeaview(pair),resources=new Set()
 const near=frame(root),mid=frame(root,new Vector3(-400,2,406)),far=frame(root,new Vector3(-400,2,890))
 assert.ok(far.draws>=1&&far.draws<=2&&far.triangles<1800,JSON.stringify(far))
 assert.ok(mid.triangles>far.triangles&&mid.triangles<near.triangles&&mid.draws<=3,JSON.stringify(mid))
 assert.ok(near.draws<=5&&near.triangles<44000,JSON.stringify(near))
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
 let bytes=0
 root.traverse(m=>{
   if(!(m instanceof Mesh))return
   const g=m.geometry
   assert.ok(g.index&&m.material.isMeshStandardMaterial&&m.material.depthWrite&&m.material.depthTest)
   for(const v of [g,m.material,...Object.values(m.material).filter(t=>t?.isTexture)]){
     if(resources.has(v))continue
     resources.add(v)
     if(v.isTexture)bytes+=v.image.data.byteLength
     if(v.isBufferGeometry)bytes+=v.index.array.byteLength+Object.values(v.attributes).reduce((s,x)=>s+x.array.byteLength,0)
   }
   const {position:p,normal,uv}=g.attributes,idx=g.index.array
   for(let i=0;i<p.count;i++){
     assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)))
     assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.0005)
   }
   for(let i=0;i<idx.length;i+=3){
     a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
     assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,m.name+' collapsed '+i/3)
   }
 })
 console.log({near,mid,far,bytes})
 assert.ok(bytes<3.5*1024**2,bytes)
 frame(root)
 const finishes=visible(root).map(m=>m.material)
 const baseline=finishes.map(m=>[m.roughness,m.emissiveIntensity]),before=visible(root).map(m=>m.geometry)
 frame(root,eye,1,1)
 assert.ok(finishes.some((m,i)=>m.roughness<baseline[i][0]))
 assert.ok(finishes.some((m,i)=>m.emissiveIntensity>baseline[i][1]))
 for(let i=0;i<150;i++)frame(root,new Vector3(-400,2,255+i*6),i/150,1-i/150)
 frame(root)
 assert.ok(visible(root).every((m,i)=>m.geometry===before[i]))
 let freed=0
 for(const v of resources)v.addEventListener('dispose',()=>freed++)
 root.dispose();root.dispose()
 assert.equal(root.children.length,0)
 assert.equal(freed,resources.size)
})
