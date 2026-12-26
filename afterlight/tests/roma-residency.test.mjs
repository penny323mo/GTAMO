import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {selectView,romaEnvelope} from '../src/world/district.ts'
import {Zone} from '../src/render/zone.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),heights=gradedRoads(city.roads)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const choose=(x,z,id=1)=>selectView(index,heights,{x,z,id})
test('one resident street contains every feature and graded road node of every 220 m streaming query across the corridor',()=>{
 const area=romaEnvelope(index,heights)
 for(const x of [-4,0,9.17,24,55,83,106.103,123.41,137.68,141])for(const z of [-16,-10.56,0,6.3,12]){
  const v=choose(x,z)
  for(const k of Object.keys(v.district)){
   const s=new Set(area.district[k])
   assert.equal(s.size,area.district[k].length)
   for(const f of v.district[k])assert.ok(s.has(f),k+' '+f.id+' missing from '+[x,z])
  }
  for(const [n,y] of v.altitude)assert.equal(area.altitude.get(n),y)
 }
})
test('the 82 m swap updates real district data without disposing or rebuilding a single object in the resident scene',()=>{
 const t=new Texture();t.userData.sharedSurface=true
 const finish={color:t,normal:t,arm:t},surfaces={road:finish,slab:finish,walk:finish}
 const resident=romaEnvelope(index,heights)
 const z=new Zone(choose(24,-10.56),kernel,surfaces,true,resident)
 try{
  assert.equal(z.resident,resident)
  const first=z.data,core=z.roma,obstacles=z.obstacles
  const meshes=[]
  let writes=0
  z.traverse(child=>{meshes.push(child.uuid);child.geometry?.addEventListener('dispose',()=>writes++)})
  let count=1
  for(const [x,y] of [[106.103,-10.56],[24,-10.56],[137.68,0],[0,0],[124,6]]){
   const actual=choose(x,y,++count)
   assert.equal(z.retain(actual),true)
   assert.equal(z.data,actual)
   assert.equal(z.data.id,count)
   assert.notEqual(z.data.district,first.district)
   assert.equal(z.roma,core);assert.equal(z.obstacles,obstacles)
   const now=[]
   z.traverse(child=>now.push(child.uuid))
   assert.deepEqual(now,meshes)
  }
  assert.equal(writes,0)
  const last=z.data
  for(const [x,y] of [[185,0],[0,-60],[-96,0],[0,25],[1000,-500]]){
   assert.equal(z.retain(choose(x,y,++count)),false)
   assert.equal(z.data,last)
  }
  z.update(new Vector3(124,1.9,6),.16,.72)
 }finally{z.dispose()}
})
