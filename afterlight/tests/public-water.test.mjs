import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {contains,CityIndex} from '../src/world/index.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {napePreload} from '../src/world/district.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
import {estuary} from '../src/render/estuary.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
test('normal and colour alluvium have different rotated wave directions with no short common world repeat',()=>{
 const s=estuary(),n=s.material.normalMap,m=s.material.map
 assert.ok(Math.abs(n.rotation-m.rotation)>.16)
 assert.ok(10/m.repeat.x>56&&10/n.repeat.x>13)
 assert.ok(n.repeat.x!==n.repeat.y&&m.repeat.x!==m.repeat.y)
 const rgb=m.image.data
 let mean=0,q=0
 for(let i=0;i<rgb.length;i+=4){mean+=rgb[i];q+=rgb[i]*rgb[i]}
 const k=4/rgb.length
 const sigma=Math.sqrt(q*k-(mean*k)**2)
 assert.ok(sigma>4&&sigma<16,'broad colour noise '+sigma)
 n.dispose();m.dispose();s.material.dispose()
})
test('the museum garden has shaded planting islands and time-dependent jets inside the actual water polygon',()=>{
 const index=new CityIndex(data),altitude=gradedRoads(data.roads)
 const {scenery}=napePreload(index,altitude)
 const f=createPublicWalks(scenery)
 try{
   const pool=data.water.find(e=>e.id===402296681),view=new Vector3(161.5,1.71,33)
   f.update(view,0,0,0)
   const island=f.getObjectByName('文化廣場 · planters')
   assert.ok(island?.isMesh&&island.receiveShadow&&island.castShadow)
   const jet=f.getObjectByName('文化廣場 · spray')
   assert.ok(jet?.isMesh&&jet.visible)
   const p=jet.geometry.attributes.position,first=p.array.slice(),map=index.select(155,47,85)
   let motion=0,peak=0
   for(let j=1;j<=80;j++){
     f.update(view,.22,.026,j/60)
     assert.equal(jet.geometry.attributes.position,p)
     for(let i=0;i<p.count;i+=7){
       const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
       assert.ok(contains(x,z,pool.points)&&Number.isFinite(y)&&y>=-.039)
       if(Math.abs(y-first[i*3+1])>.03)motion++
       peak=Math.max(peak,y)
     }
   }
   assert.ok(motion>p.count&&peak>.49&&peak<1.6)
   assert.equal(surface(map,altitude,155.7,60,0).kind,'sea')
   f.update(new Vector3(-559,1.9,-241),1,1,5)
   assert.ok(!jet.visible)
 }finally{f.dispose()}
})
