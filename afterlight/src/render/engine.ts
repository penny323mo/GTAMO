import {allowDepth} from '../roma/shop-depth.ts'
import {rearScreen} from './rear-screen.ts'
import {PCFShadowMap, SRGBColorSpace, WebGLRenderer, PerspectiveCamera, Scene, ACESFilmicToneMapping} from 'three'
import type {WebGPURenderer} from 'three/webgpu'
import {viewBatches} from './view-batches.ts'
import {installDrawRanges} from './draw-ranges.ts'
import {keepShaders} from './keep-shaders.ts'
import {openFinish,type Finish} from './finish.ts'
import {FrameBudget,touchDisplay} from './frame-budget.ts'
import {densest,type Relief} from './rescue.ts'

// Resizing invalidates the drawing buffer. Coalesce toolbar, viewport and
// observer notifications until the paused street owns the canvas again.
export function pausedFrame(){
  let width=0,height=0,density=0,pending=false
  return {
    get density(){return density},
    resize(w:number,h:number,ratio:number){
      if(!w||!h||(width===w&&height===h&&density===ratio))return false
      width=w;height=h;density=ratio;pending=true
      return true
    },
    invalidate(){pending=true},
    take(ready:boolean){
      if(!pending||!ready)return false
      pending=false
      return true
    }
  }
}

/** lost is told when the graphics device goes away. Nothing is drawn after that. */
export async function display(canvas:HTMLCanvasElement,light:Relief=0,lost?:(why:string)=>void){
  const request=new URLSearchParams(location.search).get('renderer')
  let renderer:WebGLRenderer|WebGPURenderer
  const camera=new PerspectiveCamera(60,1,.055,6200)
  let backend='WebGL2',ranges:ReturnType<typeof installDrawRanges>
  if(request!=='webgl' && !light && 'gpu' in navigator){
    const {WebGPURenderer,TSL}=await import('three/webgpu')
    rearScreen(camera,TSL);allowDepth(TSL)
    // The lens may come within a hand of a wall, so the near plane stays close. Counting depth
    // backwards keeps a window four hundred metres off in front of its wall all the same.
    const gpu=new WebGPURenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',reversedDepthBuffer:true})
    if(lost){
      const told=gpu.onDeviceLost.bind(gpu)
      gpu.onDeviceLost=info=>{told(info);lost([info.api,info.reason,info.message].filter(Boolean).join(' · '))}
    }
    await gpu.init()
    renderer=gpu;keepShaders(gpu)
    if(new URLSearchParams(location.search).get('ranges')!=='0')ranges=installDrawRanges(gpu)
    backend=(gpu.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2'
  }else renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  if(lost&&backend==='WebGL2')canvas.addEventListener('webglcontextlost',()=>lost('WebGL · context lost'),{once:true})
  renderer.outputColorSpace=SRGBColorSpace
  renderer.toneMapping=ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFShadowMap
  const scene=new Scene()
  const submit=viewBatches(scene,camera)
  scene.onBeforeRender=(_renderer,_scene,eye)=>{if(eye===camera)submit()}
  let finish:Finish|undefined
  if(backend==='WebGPU')finish=await openFinish(renderer as WebGPURenderer,scene,camera,touchDisplay())
  const backdrop=pausedFrame()
  const budget=new FrameBudget();budget.brisk=true
  let automatic=false
  const fit=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=budget.ratio
    if(!backdrop.resize(w,h,ratio))return
    camera.aspect=w/h
    camera.fov=w/h<.78?69:w/h>1.85?56:59
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(w,h,ratio)
  }
  const resize=()=>{
    budget.configure(Math.min(devicePixelRatio,densest[light]),touchDisplay(),automatic)
    fit()
  }
  function setAutomatic(value:boolean){
    if(automatic===value)return
    automatic=value
    resize()
  }
  function trackFrame(now:number){
    if(budget.sample(now))fit()
  }
  const pointer=matchMedia('(pointer:coarse)')
  pointer.addEventListener('change',resize)
  window.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('resize',resize)
  window.addEventListener('pageshow',backdrop.invalidate)
  canvas.addEventListener('webglcontextrestored',backdrop.invalidate)
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {finish,paint(){ranges?.begin();if(finish)finish.render();else renderer.render(scene,camera)},scene,camera,renderer,ranges,backend,backdrop,setAutomatic,trackFrame,resetTiming:()=>budget.reset(),dispose(){
    pointer.removeEventListener('change',resize)
    window.removeEventListener('pageshow',backdrop.invalidate)
    canvas.removeEventListener('webglcontextrestored',backdrop.invalidate)
    observer.disconnect();window.removeEventListener('resize',resize)
    window.visualViewport?.removeEventListener('resize',resize);finish?.dispose();renderer.dispose()
  }}
}
export type Display=Awaited<ReturnType<typeof display>>
