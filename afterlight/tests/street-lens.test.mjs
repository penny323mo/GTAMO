import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial,Texture} from 'three'
import {TSL} from 'three/webgpu'
import {clearLens,lensClear} from '../src/actors/figures.ts'
import {createVehicle} from '../src/actors/vehicle.ts'
import {gapOf,slim,trim} from '../src/actors/chassis.ts'
import {barkMap} from '../src/city/street-trees.ts'
import {mirror} from '../src/render/reflections.ts'

const page=f=>{const had='document' in globalThis;if(!had)globalThis.document={};try{return f()}finally{if(!had)delete globalThis.document}}
test('people at the lens thin out, their shadows stay, and only a body marked solid is spared',()=>{
 const m=new MeshStandardMaterial();clearLens(m,TSL)
 assert.ok(m.maskNode&&m.maskShadowNode);assert.ok(lensClear.gone<lensClear.whole)
 const marks=[];m.maskNode.traverse(n=>{if(n.isUniformNode&&n.updateType==='object')marks.push(n)})
 assert.equal(marks.length,1)
 const read=solid=>{marks[0].update({object:{userData:solid?{solid}:{}}});return marks[0].value}
 assert.equal(read(true),1);assert.equal(read(false),0)
})
test('moving cars mirror the street by day and less with their lights on',()=>{
 mirror.map=new Texture()
 try{
  const v=createVehicle('car',0x123457),body=v.root.getObjectByName('body').material,glass=v.root.getObjectByName('glazing').material
  assert.equal(body.envMap,mirror.map);assert.equal(glass.envMap,mirror.map)
  v.pose({distance:0,steer:0});const day=body.envMapIntensity;v.pose({distance:0,steer:0,lights:true})
  assert.ok(body.envMapIntensity<day*.5);v.dispose()
 }finally{mirror.map=undefined}
 const plain=createVehicle('car',0x123458);assert.equal(plain.root.getObjectByName('body').material.envMap,null);plain.dispose()
})
test('panel gaps on moving cars are narrow and the colour of the paint in shade',()=>{
 assert.equal(gapOf(0xc02a20),trim);assert.equal(slim(.01),.01)
 page(()=>{const g=gapOf(0xc02a20);assert.ok((g>>16)>2*(g&255)&&(g>>16)<0xc0*.5,g.toString(16));assert.ok(slim(.01)<.007)})
})
test('street bark has dark fissures between plates rather than even grain',()=>{
 const dark=t=>{const d=t.image.data;let s=0,n=0;for(let i=0;i<d.length;i+=4){s+=d[i];n++}const mean=s/n;let k=0;for(let i=0;i<d.length;i+=4)if(d[i]<mean*.6)k++;return k/n}
 assert.ok(dark(barkMap(true))>.06,String(dark(barkMap(true))));assert.ok(dark(barkMap())<.02,String(dark(barkMap())))
})
