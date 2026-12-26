import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {promenadeIds} from '../src/roma/promenade-district.ts'
import {xianIds} from '../src/roma/xian-district.ts'
import {westIds} from '../src/roma/west-district.ts'
import {eastIds} from '../src/roma/east-district.ts'
import {coastIds} from '../src/roma/coast-district.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(data),elevations=gradedRoads(data.roads),t=new Texture()
t.userData.sharedSurface=true
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const mat={color:t,arm:t,normal:t},mats={road:mat,slab:mat,walk:mat}
test('NAPE landmarks replace their generic envelopes and the initial Encore fallback exactly once',()=>{
 const {resident,scenery}=napePreload(index,elevations)
 const street=new Waterfront(scenery,kernel,mats)
 let zone
 try{
   const expected=[...westIds,...eastIds,...coastIds,...promenadeIds,...xianIds]
   assert.equal(expected.length,new Set(expected).size)
   for(const id of expected)assert.ok(street.claimed.has(id),'missing owner '+id)
   assert.equal(street.getObjectByName('roma:encore'),undefined)
   let id=0
   for(const [x,z] of [[19,-11],[145,163],[-185,278],[-546,119],[-811,98],[-186,168],[119,-9]]){
     const v=selectView(index,elevations,{id:id++,x,z})
     const old=zone
     zone=new Zone(v,kernel,mats,true,resident,street)
     old?.dispose()
     zone.update(new Vector3(x,1.7,z),.31,.58)
     for(const part of [street.west,street.coast,street.east,street.plaza,street.promenade,street.gardens]){
       assert.ok(part?.isGroup&&part.parent===street)
       assert.ok(part.colliders.length>40&&part.colliders.every(o=>zone.obstacles.includes(o)))
     }
     assert.ok(street.xian.parent===street&&street.xian.colliders.length===20&&street.xian.colliders.every(o=>zone.obstacles.includes(o)))
     for(const n of ['west:wynn','coast:figure','roma:east','roma:road','park · water']){
       assert.equal(zone.getObjectsByProperty('name',n).length,1,n)
     }
     for(const k of expected){
       assert.equal(street.horizon.visibleBuilding(k),false,'two distant owners '+k)
       assert.equal(zone.block.solids.some(b=>b.id===k),false,'two near owners '+k)
     }
   }
 }finally{zone?.dispose();street.dispose()}
})
test('the actual active map permits walking out along the causeway without extending it onto the sea',()=>{
 const d=index.select(-185,286,155)
 for(let i=0;i<=700;i++){
   const z=265.5+i*.1,x=-185.7+.004*(z-250)
   assert.deepEqual(surface(d,elevations,x,z,0),{kind:'land',y:.04},'causeway '+z)
   if(z>268&&z<317)for(const side of [-1,1])assert.equal(surface(d,elevations,x+side*6,z,0).kind,'sea')
 }
})

test('the whole causeway and the cultural forecourt stay within the initial retained camera window',()=>{
 const {resident}=napePreload(index,elevations)
 for(const [x,z] of [[-185,329],[-185,348],[-177,363],[308,161],[311,225],[180,303]]){
   const {west,east,north,south}=resident.coverage
   assert.ok(x>=west&&x<=east&&z>=north&&z<=south,'rebuild at '+x+' / '+z)
 }
})
test('return from the west reuses the exact initial batch, obstacle and lamp objects and releases them only at shutdown',()=>{
 const {resident,scenery}=napePreload(index,elevations)
 const cityView=new Waterfront(scenery,kernel,mats)
 const make=(x,z,id)=>new Zone(selectView(index,elevations,{x,z,id}),kernel,mats,true,resident,cityView)
 let active=make(45,-10,1)
 const {street,block}=active,n=street.lamps.length,box=block.colliders[0]
 const freed=new Map()
 for(const m of [street,block])m.traverse(o=>{
  const g=o.geometry
  if(!g||freed.has(g))return
  freed.set(g,0);g.addEventListener('dispose',()=>freed.set(g,freed.get(g)+1))
 })
 assert.ok(freed.size>10&&n>0&&box)
 try{
  for(let i=0;i<3;i++){
   let next=make(-771,-263,2+i*2)
   active.dispose();active=next
   assert.ok(active.street!==street&&active.block!==block)
   assert.equal(street.parent,null);assert.equal(block.parent,null)
   assert.ok([...freed.values()].every(n=>n===0),'disposed resident on exit')
   next=make(-185,261,3+i*2)
   active.dispose();active=next
   assert.ok(active.street===street&&active.block===block,'rebuilt on re-entry')
   assert.equal(street.lamps.length,n,'duplicated fixtures')
   assert.ok(active.obstacles.includes(box),'lost colliders')
   assert.equal(active.getObjectsByProperty('name','roma:road').length,1)
  }
 }finally{active.dispose();cityView.dispose();cityView.dispose()}
 for(const count of freed.values())assert.equal(count,1,'released resident geometry once')
})
