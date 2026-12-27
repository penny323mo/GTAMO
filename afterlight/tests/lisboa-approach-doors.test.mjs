import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createGrandLisboa} from '../src/roma/grand-lisboa.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'
import {stairPoint} from '../src/roma/lisboa-arrival-profile.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const get=(t,make)=>{
 const g=make(scenery),m=[]
 t.after(()=>g.dispose())
 g.update(new Vector3(-824,1.67,-400),0,0)
 g.updateMatrixWorld(true)
 g.traverseVisible(o=>{if(o.isMesh)m.push(o)})
 return {g,m}
}
test('The front entrance looks into a clear pointed arch between two bronze springers',t=>{
 const {g,m}=get(t,createGrandLisboa)
 const axis=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(g.matrixWorld)
 for(const x of [-1.49,0,1.49]){
   const eye=axis(x,1.7,76),d=axis(x,1.7,0).sub(eye).normalize()
   const first=new Raycaster(eye,d).intersectObjects(m,false)[0]
   assert.ok(first&&first.distance>23.4,`post blocks the door at ${x}, setback ${first?.distance}`)
   for(let i=0;i<19;i++){
     const p=axis(x,0,58-i*.25)
     for(const b of g.colliders){
       const u=p.x-b.x,v=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
       if((b.base??0)<1.85)assert.ok(Math.abs(u*c-v*s)>b.width*.5+.31||Math.abs(u*s+v*c)>b.depth*.5+.31)
     }
   }
 }
})

test('Conifers around the old hotel steps use leaf cutouts and matte surfaces, with an articulated portico ceiling',t=>{
 const {g,m}=get(t,createLisboaHotel)
 const foliage=m.find(o=>o.material.alphaTest>.2)
 assert.ok(foliage?.material.map&&foliage.material.roughness>.66&&foliage.material.metalness<.16)
 const soffit=[]
 for(let i=0;i<32;i++){
   const [x,z]=stairPoint(.39,-.3-i*.183)
   const v=new Raycaster(new Vector3(x,5,z),new Vector3(0,1,0),0,4).intersectObjects(m,false)[0]
   if(v)soffit.push(v.point.y)
 }
 assert.ok(soffit.length>=24&&Math.max(...soffit)-Math.min(...soffit)>.092&&Math.min(...soffit)>5.12)
 let freed=0
 foliage.material.map.addEventListener('dispose',()=>freed++)
 g.dispose();g.dispose()
 assert.equal(freed,1)
})
