import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'
import {anchors} from '../src/roma/sightline-anchors.ts'

const root=process.env.GTAMO_SOURCE_ROOT??fileURLToPath(new URL('../',import.meta.url))
const city=JSON.parse(gunzipSync(readFileSync(resolve(root,'public/macao.json.gz'))))
test('all four distant silhouettes use the canonical footprint sequence, including orientation',()=>{
  assert.equal(Object.keys(anchors).length,4)
  for(const [id,p] of Object.entries(anchors))assert.deepEqual(p,city.buildings.find(b=>b.id===Number(id)).points)
})
test('looking east at the lantern from the western crossing should not submit the two blocks behind the camera',()=>{
  const model=createSightline(city.buildings.filter(b=>b.points.some(([x,z])=>Math.abs(x)<218&&Math.abs(z)<218)))
  const camera=new PerspectiveCamera(54,740/430,.055,660)
  camera.position.set(12,2.3,-3);camera.lookAt(317,34,-10)
  camera.updateMatrixWorld();model.update(camera.position,0,0);model.updateMatrixWorld(true)
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let behind=0,sands=0,checked=0
  model.traverse(o=>{
    if(!o.isInstancedMesh)return
    assert.ok(o.frustumCulled)
    o.computeBoundingBox()
    const corners=new Vector3(),bounds=o.boundingBox
    for(let i=0;i<8;i++){
      corners.set(i&1?bounds.min.x:bounds.max.x,i&2?bounds.min.y:bounds.max.y,i&4?bounds.min.z:bounds.max.z)
      assert.ok(corners.distanceTo(o.boundingSphere.center)<=o.boundingSphere.radius+.001)
    }
    if(o.name.includes('kin-heng-long')||o.name.includes('tong-nam-ah')){
      checked+=o.count
      if(frustum.intersectsObject(o))behind+=o.count
    }
    if(o.name.includes('sands')&&frustum.intersectsObject(o))sands+=o.count
  })
  assert.ok(checked>5000&&sands>0)
  assert.equal(behind,0)
  model.dispose()
})
