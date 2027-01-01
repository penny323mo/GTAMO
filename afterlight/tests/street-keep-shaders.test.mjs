import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MeshStandardMaterial,Texture} from 'three'
import {TSL,MeshStandardNodeMaterial} from 'three/webgpu'
import {keepShaders,shadowCut} from '../src/render/keep-shaders.ts'
import {allowDepth} from '../src/roma/shop-depth.ts'
import {rolled,turf,weather} from '../src/render/weathering.ts'
import {clothNodes,dyeNodes} from '../src/actors/dye.ts'

const fake=()=>({
  gone:[],_pipelines:{caches:new Map(),_releasePipeline(p){this.caches.delete(p);this.gone.push(p)},_releaseProgram(p){this.gone.push(p)},gone:[]},
  _nodes:{nodeBuilderCache:new Map()},_getShadowNodes:m=>({mine:m}),
})
test('a compiled shader outlives the last thing that used it, until there are far too many',()=>{
  const r=fake();assert.equal(keepShaders(r,3),true)
  const {_pipelines:p,_nodes:{nodeBuilderCache:n}}=r
  p.caches.set('bus',1);n.set('bus',1)
  p._releasePipeline('bus');p._releaseProgram('bus');n.delete('bus')
  assert.deepEqual(p.gone,[]);assert.ok(p.caches.has('bus')&&n.has('bus'))
  for(const k of 'abcd')p.caches.set(k,1)
  n.delete('bus');p._releaseProgram('a');p._releasePipeline('a')
  assert.deepEqual(p.gone,['a','a']);assert.ok(!p.caches.has('a')&&!n.has('bus'))
  assert.equal(keepShaders({}),false)
})
test('the library still has the parts this leans on',()=>{
  const three=readFileSync(new URL('../node_modules/three/build/three.webgpu.js',import.meta.url),'utf8')
  for(const part of ['_releasePipeline( pipeline ) {','_releaseProgram( program ) {','this._pipelines = new Pipelines','this.nodeBuilderCache.delete(','_getShadowNodes( material ) {'])assert.ok(three.includes(part),part)
})
test('two signs, two roads and two lawns are one shader each',()=>{
  const had=globalThis.document;globalThis.document={};allowDepth(TSL)
  try{
    for(const made of [m=>weather(m,.4,0),rolled,turf]){
      const a=made(new MeshStandardMaterial()),b=made(new MeshStandardMaterial())
      assert.ok(a.colorNode);assert.equal(a.colorNode,b.colorNode);assert.equal(a.roughnessNode,b.roughnessNode)
    }
    assert.notEqual(weather(new MeshStandardMaterial(),.4,0).colorNode,weather(new MeshStandardMaterial(),1,1).colorNode)
  }finally{allowDepth(undefined);if(had===undefined)delete globalThis.document;else globalThis.document=had}
})
test('two passers-by are one shader, and each still wears their own sheet and casts one shadow kind',()=>{
  const lift=TSL.uniform(1),person=()=>{
    const m=new MeshStandardMaterial({map:new Texture(),normalMap:new Texture(),alphaTest:.42})
    dyeNodes(m,TSL,lift);clothNodes(m,TSL);return m
  }
  const a=person(),b=person()
  for(const k of ['colorNode','emissiveNode','roughnessNode'])assert.equal(a[k],b[k],k)
  const cut=shadowCut.get(a);assert.ok(cut);assert.equal(cut,shadowCut.get(b))
  // Somewhere under the shared shadow is the sheet, and it follows whoever is drawn.
  let sheet;cut.traverse(n=>{if(n.isTextureNode)sheet??=n})
  assert.ok(sheet)
  for(const m of [b,a]){sheet.update({object:{material:m}});assert.equal(sheet.value,m.map)}
  const r=fake();keepShaders(r)
  assert.equal(r._getShadowNodes(a).colorNode,cut)
  const plain=new MeshStandardNodeMaterial();assert.equal(r._getShadowNodes(plain).mine,plain)
})
