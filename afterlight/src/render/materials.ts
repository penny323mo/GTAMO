import {DoubleSide,MeshStandardMaterial,NoColorSpace,RepeatWrapping,SRGBColorSpace,Vector2,type Texture} from 'three'
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js'
import {greyPavers} from '../roma/paving.ts'
import {lawnTile} from '../roma/plaza-stone.ts'
import type {Display} from './engine.ts'
import {plaster,rolled} from './weathering.ts'

interface Finish {color:Texture;normal:Texture;arm:Texture}
export type Surfaces={grass?:Texture;/** City pavements. */pavers?:Finish;road:Finish;slab:Finish;/** Plain concrete, only for a view without the city's own pavers. */walk?:Finish;dispose:()=>void}

export async function loadSurfaces(view:Display,signal?:AbortSignal,concrete=true):Promise<Surfaces>{
  signal?.throwIfAborted()
  const loader=new KTX2Loader().setWorkerLimit(2)
  loader.detectSupport(view.renderer)
  const maps:Texture[]=[],pending:Promise<Texture>[]=[]
  let disposed=false
  const dispose=()=>{disposed=true;for(const map of maps)map.dispose();maps.length=0}
  async function read(id:string,channel:'diff'|'nor_gl'|'arm'){
    const request=loader.loadAsync('./assets/'+id+'_'+channel+'_1k.ktx2')
    pending.push(request)
    const t=await request
    if(disposed){t.dispose();return t}
    maps.push(t)
    t.name=id+' '+channel
    t.wrapS=t.wrapT=RepeatWrapping
    t.colorSpace=channel==='diff'?SRGBColorSpace:NoColorSpace
    t.anisotropy=8
    t.userData.sharedSurface=true
    return t
  }
  async function material(id:string){
    const [color,normal,arm]=await Promise.all([read(id,'diff'),read(id,'nor_gl'),read(id,'arm')])
    return {color,normal,arm}
  }
  // FileLoader shares same-URL requests across managers. Cancel ownership
  // locally so an unrelated consumer can still finish its own request.
  let stop:(()=>void)|undefined
  const cancelled=signal&&new Promise<never>((_,reject)=>{
    stop=()=>{dispose();reject(signal.reason)}
    signal.addEventListener('abort',stop,{once:true})
  })
  try{
    const ready=Promise.all([material('asphalt_03'),material('brushed_concrete_04'),concrete?material('concrete_pavement'):undefined])
    const [road,slab,walk]=await (cancelled?Promise.race([ready,cancelled]):ready)
    signal?.throwIfAborted()
    const grass=lawnTile()
    grass.userData.sharedSurface=true;maps.push(grass)
    const pavers=greyPavers();maps.push(pavers.color,pavers.normal,pavers.arm)
    plaster(slab.color)
    return {road,slab,walk,grass,pavers,dispose}
  }catch(e){
    dispose()
    throw e
  }finally{
    if(stop)signal?.removeEventListener('abort',stop)
    // WorkerPool.dispose drops unresolved transcodes without rejecting them.
    // Report the error now, drain all nine reads before closing the pool.
    if(disposed)void Promise.allSettled(pending).then(()=>loader.dispose())
    else loader.dispose()
  }
}
function stone(f:Finish,scale:number){
  return new MeshStandardMaterial({map:f.color,normalMap:f.normal,normalScale:new Vector2(scale,scale),
    roughnessMap:f.arm,aoMap:f.arm,aoMapIntensity:.88,roughness:.96,metalness:0,side:DoubleSide})
}
/** Sun-bleached asphalt: a neutral middle grey, as in daylight photographs of these streets. */
export const bleached=[2.36,3.2,3.5] as const
export function asphaltMaterial(f:Finish){
  const m=stone(f,.56)
  m.color.setRGB(.53,.65,.78)
  m.name='Basalt aggregate'
  return rolled(m)
}
export function pavementMaterial(f:Finish){
  const m=stone(f,.48)
  m.color.setRGB(1.21,1.18,1.15)
  m.name='Brushed granite concrete'
  return m
}
