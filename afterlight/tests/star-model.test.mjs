import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {BoxGeometry,Group,Mesh,MeshStandardMaterial,Vector3} from 'three'
import {createWestDistrict} from '../src/roma/west-district.ts'
import {StarModel} from '../src/roma/star-model.ts'

test('the StarWorld file stays small, stands on its mapped outline and carries every finish',()=>{
  const file='public/assets/star.glb',raw=readFileSync(file)
  assert.ok(statSync(file).size<2e6)
  const json=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))
  assert.deepEqual(json.materials.map(m=>m.name).sort(),['blue','board','clad','gold','lamp','lobby','slat','trim','veil','white'])
  let tris=0,top=0,lo=[9e9,9e9],hi=[-9e9,-9e9]
  for(const m of json.meshes)for(const p of m.primitives){
    tris+=json.accessors[p.indices].count/3
    const a=json.accessors[p.attributes.POSITION];top=Math.max(top,a.max[1])
    lo=[Math.min(lo[0],a.min[0]-411),Math.min(lo[1],a.min[2]-214)];hi=[Math.max(hi[0],a.max[0]-411),Math.max(hi[1],a.max[2]-214)]
  }
  assert.ok(tris<30000,String(tris));assert.ok(top>162&&top<166)
  // Mapped outline -443.5…-378.9 by -267.5…-165.1, plus canopies.
  assert.ok(lo[0]>-449&&lo[0]<-443&&hi[0]<-375&&lo[1]>-273&&hi[1]<-154,JSON.stringify([lo,hi]))
})
test('the finished model replaces the plain hotel, keeps its walls and returns on disposal',()=>{
  const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  const west=createWestDistrict(city.buildings),walls=west.colliders.length,plain=west.getObjectByName('west:star')
  const scene=new Group();scene.add(new Mesh(new BoxGeometry(),new MeshStandardMaterial({name:'gold'})))
  const model=new StarModel(scene),eye=new Vector3(-480,2,-260)
  west.update(eye,0,0);assert.ok(plain.near.visible)
  west.adopt(model);west.adopt(model);west.update(eye,1,0)
  assert.ok(!plain.near.visible&&!plain.mid.visible&&!plain.far.visible&&model.visible)
  assert.equal(west.colliders.length,walls);assert.ok(plain.visible)
  assert.ok(model.children[0].children[0].material.emissiveIntensity>.5)
  west.update(new Vector3(4000,2,0),1,0);assert.ok(!model.visible)
  west.dispose();assert.equal(model.parent,null)
})
