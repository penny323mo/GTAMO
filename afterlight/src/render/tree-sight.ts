import {InstancedMesh,MeshStandardMaterial,type Object3D} from 'three'
import type {Display} from './engine.ts'

const trees=/^roma:(?:bark|shoots|foliage:(?:inner|middle|outer)):\d+$/
const inner=.61**2,band=.75**2-inner
// The measured problem is a leaf crossing the eye, as close as 93 mm.
// In view space the exclusion region narrows toward the edge of the frame.
// A stationary pixel threshold restores coverage gradually at its boundary.
// It neither depends on time nor moves, reorders, or resizes an instance.
function webgl(material:MeshStandardMaterial,amount:{value:number}){
  const compile=material.onBeforeCompile,cache=material.customProgramCacheKey,prior=cache.call(material)
  const cut='#include <clipping_planes_fragment>'
  const hook:typeof compile=function(shader,renderer){
    compile.call(material,shader,renderer)
    shader.uniforms.treeSightAmount=amount
    shader.fragmentShader='uniform float treeSightAmount;\n'+shader.fragmentShader.replace(cut,cut+`
      if(treeSightAmount>0.0 && vViewPosition.z<0.75){
        vec3 q=vViewPosition*vec3(1.07,1.15,1.0);
        float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(noise<treeSightAmount && dot(q,q)<${inner}+${band}*noise)discard;
      }`)
  }
  const key=()=>prior+'|tree-sight-1'
  material.onBeforeCompile=hook;material.customProgramCacheKey=key;material.needsUpdate=true
  return ()=>{
    if(material.onBeforeCompile===hook)material.onBeforeCompile=compile
    if(material.customProgramCacheKey===key)material.customProgramCacheKey=cache
    material.needsUpdate=true
  }
}

async function webgpu(){
  // This module has already been fetched by display(). Keep it out of the
  // native WebGL2 path. Three r188 carries material properties into its
  // standard node material when the renderer creates the shading pipeline.
  const {TSL:t}=await import('three/webgpu')
  const amount=t.uniform(0)
  const q=t.positionView.mul(t.vec3(1.07,1.15,1))
  const pixel=t.vec2(t.screenCoordinate.x,t.screenSize.y.sub(t.screenCoordinate.y)).floor()
  const noise=t.fract(t.fract(t.dot(pixel,t.vec2(.06711056,.00583715))).mul(52.982))
  const mask=t.dot(q,q).greaterThanEqual(noise.mul(band).add(inner)).or(noise.greaterThanEqual(amount))
  const shadow=t.bool(true)
  function bind(m:MeshStandardMaterial){
    const mat=m as MeshStandardMaterial&{maskNode?:typeof mask;maskShadowNode?:typeof shadow}
    const prior=mat.maskNode,oldShadow=mat.maskShadowNode
    mat.maskNode=mask;mat.maskShadowNode=shadow;mat.needsUpdate=true
    return ()=>{
      if(mat.maskNode===mask){
        if(prior)mat.maskNode=prior
        else Reflect.deleteProperty(mat,'maskNode')
      }
      if(mat.maskShadowNode===shadow){
        if(oldShadow)mat.maskShadowNode=oldShadow
        else Reflect.deleteProperty(mat,'maskShadowNode')
      }
      mat.needsUpdate=true
    }
  }
  return {amount,bind}
}

/** Attach before the normal arrival preheat. Both modes of the driving
 * uniform use the same programs. Shadow casters retain the full crown. */
export async function prepareTreeSight(renderer:Display['renderer']){
  const gpu='isWebGPURenderer' in renderer&&renderer.isWebGPURenderer?await webgpu():undefined
  const amount=gpu?.amount??{value:0}
  const bindings=new Map<MeshStandardMaterial,()=>void>()
  let hold=0,phase=0,released=false
  return {
    attach(root:Object3D){
      if(released)return
      root.traverse(m=>{
        if(!(m instanceof InstancedMesh)||!trees.test(m.name))return
        const mat=m.material
        if(!(mat instanceof MeshStandardMaterial)||bindings.has(mat))return
        bindings.set(mat,gpu?gpu.bind(mat):webgl(mat,amount))
      })
    },
    driving(active:boolean,seconds:number){
      if(released)return
      const dt=Number.isFinite(seconds)?Math.min(.1,Math.max(seconds,0)):0
      if(active){
        hold=.20
        phase=Math.min(1,phase+dt/.10)
      }else{
        const rest=Math.max(0,dt-hold)
        hold=Math.max(0,hold-dt)
        phase=Math.max(0,phase-rest/.43)
      }
      amount.value=phase*phase*(3-2*phase)
    },
    dispose(){
      if(released)return
      released=true;amount.value=0
      for(const unbind of bindings.values())unbind()
      bindings.clear()
    }
  }
}
