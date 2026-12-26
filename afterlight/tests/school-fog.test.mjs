import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Fog,Scene,Mesh,BoxGeometry,MeshBasicMaterial,MeshStandardMaterial} from 'three'
import {linearSchoolFog} from '../src/roma/school-fog.ts'

test('opt-in WebGL linear fog preserves prior hooks and the original daytime fog object',()=>{
 const scene=new Scene()
 const mat=new MeshStandardMaterial()
 let calls=0
 const before=()=>{calls++}
 const key=()=> 'studio'
 mat.onBeforeCompile=before;mat.customProgramCacheKey=key
 const disabled=new MeshStandardMaterial({fog:false})
 const basic=new MeshBasicMaterial()
 const original=disabled.onBeforeCompile,originalBasic=basic.onBeforeCompile
 const g=new BoxGeometry()
 scene.add(new Mesh(g,[mat,disabled,basic]),new Mesh(g,mat))
 const noFog=linearSchoolFog(scene)
 assert.equal(mat.onBeforeCompile,before)
 noFog()
 scene.fog=new Fog(0x9fa5a6,55,192)
 const undo=linearSchoolFog(scene)
 assert.equal(disabled.onBeforeCompile,original)
 assert.equal(basic.onBeforeCompile,originalBasic)
 assert.ok(mat.customProgramCacheKey().startsWith('studio'))
 const shader={fragmentShader:'#include <fog_pars_fragment>\nvoid main() {\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}',uniforms:{}}
 mat.onBeforeCompile(shader,{})
 assert.equal(calls,1)
 assert.ok(shader.fragmentShader.indexOf('<fog_fragment>')<shader.fragmentShader.indexOf('<tonemapping_fragment>'))
 assert.equal((shader.fragmentShader.match(/<fog_fragment>/g)??[]).length,1)
 assert.equal(shader.uniforms.schoolFogRadiance.value,scene.fog.color)
 scene.fog.color.setHex(0x778899)
 assert.equal(shader.uniforms.schoolFogRadiance.value.getHex(),0x778899)
 undo();undo()
 assert.equal(mat.onBeforeCompile,before)
 assert.equal(mat.customProgramCacheKey,key)
 mat.dispose();disabled.dispose();basic.dispose();g.dispose()
})
