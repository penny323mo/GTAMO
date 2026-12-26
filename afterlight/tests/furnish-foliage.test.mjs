import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createFurnishings} from '../src/roma/furnish.ts'

const root=process.env.GTAMO_SOURCE_ROOT??fileURLToPath(new URL('../',import.meta.url))
const source=JSON.parse(gunzipSync(readFileSync(resolve(root,'public/macao.json.gz')))).buildings
test('perforated folded shoots have authored leaflet gaps, finite UVs and are independent of camera rotation',()=>{
  const group=createFurnishings(source),textures=new Set()
  group.update(new Vector3(25,1.6,-3),0,0)
  let checked=0
  group.traverse(o=>{
    if(!o.name.includes('foliage:inner')&&!o.name.includes('foliage:middle'))return
    const {alphaMap,alphaTest}=o.material
    assert.ok(alphaMap?.isDataTexture&&alphaTest>.1,'missing inner leaflet gaps')
    assert.ok(alphaMap.image.width>=96&&alphaMap.image.height>=96)
    assert.ok(!o.isSprite&&o.isInstancedMesh)
    const uv=o.geometry.getAttribute('uv')
    assert.equal(uv.count,o.geometry.getAttribute('position').count)
    assert.ok(uv.array.every(x=>x>=0&&x<=1))
    const mask=alphaMap.image.data
    let clear=0,opaque=0
    for(let i=1;i<mask.length;i+=4){if(mask[i]<50)clear++;if(mask[i]>200)opaque++}
    assert.ok(clear>mask.length*.025&&opaque>mask.length*.04)
    textures.add(alphaMap);checked++
  })
  assert.ok(checked>=4)
  const transforms=[]
  group.traverse(o=>{if(o.isMesh)transforms.push([o,o.matrix.clone()])})
  group.update(new Vector3(-3,5,8),1,1)
  for(const [o,m] of transforms)assert.ok(o.matrix.equals(m))
  let n=0;for(const t of textures)t.addEventListener('dispose',()=>n++)
  group.dispose();group.dispose()
  assert.equal(n,textures.size)
})
