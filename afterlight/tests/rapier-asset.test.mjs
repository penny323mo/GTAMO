import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import config from '../vite.config.ts'

const entry=import.meta.resolve('@dimforge/rapier3d-compat'),id=fileURLToPath(entry)
const code=readFileSync(id,'utf8'),wasm=readFileSync(new URL('rapier_wasm3d_bg.wasm',entry))
const plugin=config.plugins?.find(p=>p.name==='gtamo-rapier-asset')
test('production replaces only Rapier’s embedded binary, keeping its exported WebAssembly initializer',async()=>{
  assert.equal(plugin?.apply,'build')
  assert.equal(plugin.enforce,'pre')
  assert.equal(await plugin.transform(code,'/elsewhere/rapier.mjs'),null)
  const output=(await plugin.transform(code,id)).code
  assert.ok(output.length<code.length-wasm.length)
  assert.ok(!output.includes(wasm.subarray(0,48).toString('base64')))
  // Stand in for Vite's URL module with the exact installed binary. This
  // exercises the original fetch/instantiate path without network access.
  const resolve=output.replace(/import (\w+) from ['"]\.\/rapier_wasm3d_bg\.wasm\?url['"]/,(_,name)=>
    'const '+name+'="data:application/wasm;base64,'+wasm.toString('base64')+'"')
  assert.ok(resolve!==output)
  const {default:R}=await import('data:text/javascript;base64,'+Buffer.from(resolve).toString('base64'))
  await R.init()
  assert.equal(R.version(),'0.21.0')
  const world=new R.World({x:0,y:-9.81,z:0})
  try{
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic())
    world.createCollider(R.ColliderDesc.ball(1),body)
    world.step()
    assert.ok(body.mass()>0)
    assert.ok(body.translation().y<0)
  }finally{world.free()}
})

const outputName='assets/rapier_wasm3d_bg-Cx9J_V9T.wasm'
const chunk='assets/index-83T735v7.js'
function bundle(){
  return {
    [outputName]:{fileName:outputName,type:'asset',source:new Uint8Array(wasm)},
    [chunk]:{fileName:chunk,type:'chunk',code:'new URL("./rapier_wasm3d_bg-Cx9J_V9T.wasm",import.meta.url)'}
  }
}
test('a changed wrapper, missing initializer, duplicated initializer or altered payload stops production',()=>{
  const start=code.indexOf('module_or_path:oC.toByteArray(')
  assert.ok(start>0)
  const inline=code.slice(start,code.indexOf('.buffer',start)+'.buffer'.length)
  for(const altered of [code+'/* unexpected wrapper */',code.replace(inline,'module_or_path:null'),
    code+';({'+inline+'})',code.replace('AGFzbQEAAAAB','AGFzbQEAAABB')]){
    assert.throws(()=>plugin.transform(altered,id),/Rapier/)
  }
})
test('the build rejects a bypassed transform even if other files include a WASM reference',async()=>{
  const {rapierAsset}=await import('../tools/rapier-asset.mjs')
  assert.throws(()=>rapierAsset().generateBundle({},bundle()),/Rapier/)
})
test('exactly one unchanged hashed WASM is referenced and no inline copy survives',()=>{
  plugin.transform(code,id)
  assert.doesNotThrow(()=>plugin.generateBundle({},bundle()))
  for(const damage of [
    b=>delete b[outputName],
    b=>b[outputName].source[100]^=1,
    b=>b[outputName].fileName='assets/rapier_wasm3d_bg.wasm',
    b=>b.extra={...b[outputName],fileName:outputName.replace('Cx9J','Cx8J')},
    b=>b[chunk].code='no reference',
    b=>b.extra={type:'chunk',fileName:'other.js',code:wasm.subarray(0,90).toString('base64')}
  ]){
    const broken=bundle()
    damage(broken)
    assert.throws(()=>plugin.generateBundle({},broken),/Rapier/)
  }
})

test('a repackaged wrapper cannot select a different package version or WASM file',async t=>{
  const {rapierAsset}=await import('../tools/rapier-asset.mjs')
  const tmp=mkdtempSync(join(tmpdir(),'gtamo-rapier-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const root=join(tmp,'@dimforge/rapier3d-compat'),dist=join(root,'dist'),module=join(dist,'rapier.mjs')
  mkdirSync(dist,{recursive:true})
  const version=value=>writeFileSync(join(root,'package.json'),JSON.stringify({name:'@dimforge/rapier3d-compat',version:value}))
  version('0.21.1')
  assert.throws(()=>rapierAsset().transform(code,module),/unexpected package/)
  version('0.21.0')
  const changed=Buffer.from(wasm)
  changed[changed.length-1]^=1
  writeFileSync(join(dist,'rapier_wasm3d_bg.wasm'),changed)
  assert.throws(()=>rapierAsset().transform(code,module),/binary differs/)
})
