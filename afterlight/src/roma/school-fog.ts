/** Optional WebGL-only scene adapter for Three r188. Apply once, after assembling
 * the district, to match WebGPU's order: linear radiance, fog, output transform.
 * No globals, no change to art, camera, exposure, fog distances or the GPU path.
 */
import {Mesh,MeshStandardMaterial} from 'three'
import type {Scene} from 'three'

export function linearSchoolFog(scene:Scene){
  const fog=scene.fog
  if(!fog)return ()=>{}
  const seen=new Set<MeshStandardMaterial>()
  const undo:(()=>void)[]=[]
  const pars='#include <fog_pars_fragment>'
  const output='#include <tonemapping_fragment>'
  const blend='#include <fog_fragment>'
  scene.traverse(o=>{
    if(!(o instanceof Mesh))return
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!(m instanceof MeshStandardMaterial)||!m.fog||seen.has(m))continue
      seen.add(m)
      const compile=m.onBeforeCompile,cache=m.customProgramCacheKey,signature=cache.call(m)
      const next:typeof compile=function(program,renderer){
        compile.call(m,program,renderer)
        const f=program.fragmentShader
        if(!f.includes(pars)||!f.includes(output)||!f.includes(blend))return
        program.uniforms.schoolFogRadiance={value:fog.color}
        program.fragmentShader=f.replace(pars,pars+'\nuniform vec3 schoolFogRadiance;')
          .replace(blend,'')
          .replace(output,'#define fogColor schoolFogRadiance\n'+blend+'\n#undef fogColor\n'+output)
      }
      const key=()=>signature+'|linear-fog-r188'
      m.onBeforeCompile=next
      m.customProgramCacheKey=key
      m.needsUpdate=true
      undo.push(()=>{
        if(m.onBeforeCompile===next)m.onBeforeCompile=compile
        if(m.customProgramCacheKey===key)m.customProgramCacheKey=cache
        m.needsUpdate=true
      })
    }
  })
  return ()=>{for(const fn of undo)fn();undo.length=0}
}
