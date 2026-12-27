import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Waterfront} from '../src/render/zone.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(data),gradedRoads(data.roads))
const [x,z]=[-1900.23,366.24]
const source=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
async function scene(t){
  const tx=new Texture();tx.userData.sharedSurface=true
  const m={color:tx,arm:tx,normal:tx}
  const city=new Waterfront(scenery,await makeKernel(readFileSync('public/ribbon.wasm')),{road:m,walk:m,slab:m})
  t.after(()=>{city.dispose();tx.dispose()})
  return city
}
test('the actual Sai Van skyline contains the 338 m mast at the mapped node, even before driving to it',async t=>{
  const city=await scene(t)
  city.update(new Vector3(-440,3,251),.23,.33);city.updateMatrixWorld(true)
  const objects=[]
  city.traverseVisible(m=>{if(m.isMesh&&!m.isInstancedMesh)objects.push(m)})
  const ray=new Raycaster(new Vector3(x,395,z),new Vector3(0,-1,0),0,397)
  const y=ray.intersectObjects(objects,false)[0]?.point.y
  assert.ok(Math.abs(y-338)<.02,'top at '+y)
})
test('the downloadable offer separates the tower from its venue, anchors and eight supports',()=>{
  assert.deepEqual(source.landmarks[7914304898].point,[x,z])
  assert.equal(source.landmarks[7914304898].tags.height,'338')
  assert.deepEqual(source.relations[21176879].members,[[1546674399,'outer'],[848199020,'outer'],[848284268,'outer']])
  assert.deepEqual(source.relations[10366309].members,[[64933979,'outer']])
  for(const way of [848977869,848977870,848977871,848977872,848977873,848977874,848977876,848977877]){
    assert.equal(source.ways[way].tags.height,'74')
    assert.equal(source.ways[way].points.length,6)
  }
})
