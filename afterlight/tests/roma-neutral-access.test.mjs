import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {Texture,Vector3} from 'three'
import {Assembly,Face} from '../src/roma/hang-kei-kit.ts'
import {carpark} from '../src/roma/hang-kei-retail.ts'
import {garages,podiumFront} from '../src/roma/hang-kei-thresholds.ts'

const kit=new Assembly(),face=new Face(kit,podiumFront[1],podiumFront[2])
const labels=[],add=kit.shopText.add.bind(kit.shopText)
kit.shopText.add=mark=>{labels.push(mark);return add(mark)}
carpark(face)
const {pos,uv}=kit.sheet('letters')
// Node has no Canvas. Supply only an empty atlas to exercise the real day/night material path.
const atlas=new Texture()
kit.shopText.print=()=>atlas
kit.finish()
after(()=>kit.dispose())

test('both Hang Kei driveways carry the same neutral Chinese and Portuguese inscription',()=>{
  assert.equal(labels.length,2)
  for(const label of labels){
    assert.equal(label.zh,'停車場')
    assert.equal(label.pt,'AUTO-SILO')
    assert.equal(label.style,'address')
  }
  assert.deepEqual(uv.slice(0,8),uv.slice(8,16),'identical signs should reuse one atlas cell')
})

test('each inscription remains centred over its own opening without stretching the atlas',()=>{
  const {entries}=garages(face.length)
  assert.equal(pos.length,24)
  for(const [i,entry] of entries.entries()){
    const at=j=>new Vector3().fromArray(pos,i*12+j*3)
    const centre=at(0).lerp(at(2),.5)
    assert.ok(centre.distanceTo(new Vector3(...face.point(entry.x,3.637,.219)))<1e-6)
    const w=at(0).distanceTo(at(1)),h=at(1).distanceTo(at(2))
    const o=i*8,aspect=2048*(uv[o+2]-uv[o])/(1296*(uv[o+5]-uv[o+1]))
    assert.ok(Math.abs(w/h/aspect-1)<.03,'distorted text '+(w/h).toFixed(3))
    assert.ok(w<entry.stone.width&&h>=.58&&h<=.61)
  }
})

test('the original warm letters share their lit atlas and the garage lamps still brighten at night',()=>{
  const sign=kit.getObjectByName('hang-kei-letters').material
  const lamp=kit.getObjectByName('hang-kei-lantern').material
  assert.equal(sign.map,atlas)
  assert.equal(sign.emissiveMap,atlas)
  const eye=new Vector3(79,1.7,-8.46)
  kit.update(eye,0,0)
  const day=[sign.emissiveIntensity,lamp.emissiveIntensity]
  kit.update(eye,1,.7)
  assert.ok(sign.emissiveIntensity>day[0]&&lamp.emissiveIntensity>day[1])
  assert.ok(sign.emissive.r>sign.emissive.b)
})
