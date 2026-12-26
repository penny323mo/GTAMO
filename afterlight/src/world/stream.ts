import type {City, District, Edge, Feature, Point} from './types.ts'
import type {Elevations} from './street.ts'
import type {Coverage,Scenery} from './district.ts'
export type MapData={resident?:View;scenery?:Scenery;event:'ready';network:Float32Array;circuit:Edge[];meta:City['meta'];land:Feature[]}
export type View={coverage?:Coverage;event:'view';id:number;x:number;z:number;district:District;altitude:Elevations}
type Delivery=MapData|View|{event:'route';path:Point[]|null;id:number}|{event:'failure';message:string}
export class Stream {
  private preloadStreet:boolean
  constructor(preloadStreet=false){this.preloadStreet=preloadStreet}
  private worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
  private viewId=0
  private routeId=0
  private x=Infinity;private z=Infinity
  onView?:(view:View)=>void
  onPath?:(path:Point[]|null)=>void
  onError?:(error:Error)=>void
  async open():Promise<MapData>{
    return new Promise((resolve,reject)=>{
      const fail=(e:Error)=>{reject(e);this.onError?.(e)}
      this.worker.onerror=e=>fail(new Error(e.message||'未能啟動地圖執行緒'))
      this.worker.onmessage=(e:MessageEvent<Delivery>)=>{
        const d=e.data
        if(d.event==='failure')fail(new Error(d.message))
        if(d.event==='ready')resolve(d)
        if(d.event==='view' && d.id===this.viewId)this.onView?.(d)
        if(d.event==='route' && d.id===this.routeId)this.onPath?.(d.path)
      }
      this.worker.postMessage({event:'start',preloadStreet:this.preloadStreet,url:new URL('macao.json.gz',document.baseURI).href})
    })
  }
  focus(x:number,z:number,force=false){
    if(!force && Math.hypot(x-this.x,z-this.z)<82)return
    this.x=x;this.z=z
    this.worker.postMessage({event:'view',id:++this.viewId,x,z})
  }
  direct(from:Point,to:Point){this.worker.postMessage({event:'route',id:++this.routeId,from,to})}
  dispose(){this.worker.terminate()}
}
