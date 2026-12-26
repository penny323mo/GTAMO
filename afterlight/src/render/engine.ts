import {PCFShadowMap, SRGBColorSpace, WebGLRenderer, PerspectiveCamera, Scene, ACESFilmicToneMapping} from 'three'
import type {WebGPURenderer} from 'three/webgpu'
export async function display(canvas:HTMLCanvasElement){
  const request=new URLSearchParams(location.search).get('renderer')
  let renderer:WebGLRenderer|WebGPURenderer
  let backend='WebGL2'
  if(request!=='webgl' && 'gpu' in navigator){
    const {WebGPURenderer}=await import('three/webgpu')
    const gpu=new WebGPURenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    await gpu.init()
    renderer=gpu
    backend=(gpu.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2'
  }else renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=SRGBColorSpace
  renderer.toneMapping=ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFShadowMap
  const scene=new Scene()
  const camera=new PerspectiveCamera(60,1,.055,6200)
  let width=0,height=0,density=0
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2)
    if(!w||!h||(width===w&&height===h&&ratio===density))return
    width=w;height=h
    camera.aspect=w/h
    camera.fov=w/h<.78?69:w/h>1.85?56:59
    camera.updateProjectionMatrix()
    if(density!==ratio){renderer.setPixelRatio(ratio);density=ratio}
    renderer.setSize(w,h,false)
  }
  window.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('resize',resize)
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {scene,camera,renderer,backend,dispose(){
    observer.disconnect();window.removeEventListener('resize',resize)
    window.visualViewport?.removeEventListener('resize',resize);renderer.dispose()
  }}
}
export type Display=Awaited<ReturnType<typeof display>>
