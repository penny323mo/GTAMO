import type {RouteVehicle} from './carvalho-access.ts'
import type {City, District, Edge, Feature, Point} from './types.ts'
import type {Elevations} from './street.ts'
import type {Coverage,Scenery} from './district.ts'
import type {FarTile} from './far-tile.ts'
export type MapData={resident?:View;scenery?:Scenery;event:'ready';network:Float32Array;circuit:Edge[];meta:City['meta'];land:Feature[]}
export type View={coverage?:Coverage;event:'view';id:number;x:number;z:number;district:District;altitude:Elevations}
type Delivery=MapData|View|FarTile|{event:'route';path:Point[]|null;id:number}|{event:'errand';path:Point[]|null;id:number}|{event:'failure';message:string;transport?:'TypeError'|'AbortError'}
const cancelled=()=>new DOMException('地圖載入已取消','AbortError')
export class Stream {
  private preloadStreet:boolean
  constructor(preloadStreet=false){this.preloadStreet=preloadStreet}
  private worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
  private closed=false
  private pending?:(e:Error)=>void
  private viewId=0
  private routeId=0
  private errandId=0
  private errand?:(path:Point[]|null)=>void
  private staged?:Generator<void,void>
  private x=Infinity;private z=Infinity
  /** Asked for and not yet standing. */
  private busy=false
  private began=0
  /** Seconds the last districts took from asking to standing in the street. */
  lag=2.6
  onView?:(view:View)=>void
  onTile?:(tile:FarTile)=>void
  /** A square of the far town. */
  tile(i:number,j:number){if(!this.closed)this.worker.postMessage({event:'tile',i,j})}
  onPath?:(path:Point[]|null)=>void
  onError?:(error:Error)=>void
  async open():Promise<MapData>{
    if(this.closed)throw cancelled()
    return new Promise((resolve,reject)=>{
      this.pending=reject
      const fail=(e:Error)=>{
        if(this.closed)return
        // Until ready, only the caller awaiting open owns the failure.
        const report=this.pending??this.onError
        this.pending=undefined
        this.dispose()
        report?.(e)
      }
      this.worker.onerror=e=>fail(new Error(e.message||'未能啟動地圖執行緒'))
      this.worker.onmessage=(e:MessageEvent<Delivery>)=>{
        if(this.closed)return
        const d=e.data
        if(d.event==='failure'){
          if(d.transport==='TypeError')fail(new TypeError(d.message))
          else if(d.transport==='AbortError')fail(new DOMException(d.message,'AbortError'))
          else fail(new Error(d.message))
        }
        if(d.event==='ready'){this.pending=undefined;resolve(d)}
        if(d.event==='view' && d.id===this.viewId){this.onView?.(d);if(!this.staged)this.settled()}
        if(d.event==='tile')this.onTile?.(d)
        if(d.event==='errand'&&d.id===this.errandId){const told=this.errand;this.errand=undefined;told?.(d.path)}
        if(d.event==='route' && d.id===this.routeId)this.onPath?.(d.path)
      }
      this.worker.postMessage({event:'start',preloadStreet:this.preloadStreet,url:new URL('macao.json.gz',document.baseURI).href})
    })
  }
  private settled(){
    if(!this.busy)return
    this.busy=false
    this.lag+=(Math.min(9,(performance.now()-this.began)/1000)-this.lag)*.4
  }
  private cancelStage(){
    const work=this.staged
    this.staged=undefined
    work?.return()
  }
  stage(work:Generator<void,void>){
    this.cancelStage()
    if(this.closed)work.return()
    else this.staged=work
  }
  /** Carries on with the next district for a few milliseconds of this picture. */
  advance(budget=4.5){
    const work=this.staged
    if(!work)return
    this.staged=undefined
    for(const until=performance.now()+budget;;){
      if(work.next().done){this.settled();return}
      if(performance.now()>=until)break
    }
    this.staged=work
  }
  focus(x:number,z:number,force=false){
    const away=Math.hypot(x-this.x,z-this.z)
    if(this.closed||(!force&&away<82))return
    // Half a district is no use to anybody. At speed each new request used to
    // throw away the last one unfinished, and no street ever got built.
    if(!force&&this.busy&&away<180)return
    this.cancelStage()
    this.x=x;this.z=z;this.busy=true;this.began=performance.now()
    this.worker.postMessage({event:'view',id:++this.viewId,x,z})
  }
  /** The whole way to a place, on foot or in a lane. A newer request replaces an older one. */
  way(from:Point,yaw:number,to:Point,drive:boolean,told:(path:Point[]|null)=>void){
    if(this.closed)return
    this.errand=told
    this.worker.postMessage({event:'errand',id:++this.errandId,from,yaw,to,drive})
  }
  direct(from:Point,to:Point,vehicle?:RouteVehicle){
    if(this.closed)return
    const request={event:'route',id:++this.routeId,from,to}
    this.worker.postMessage(vehicle===undefined?request:{...request,vehicle})
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    this.cancelStage()
    this.worker.onmessage=null;this.worker.onerror=null
    this.onView=this.onTile=this.onPath=this.onError=undefined
    this.worker.terminate()
    this.pending?.(cancelled())
    this.pending=undefined
  }
}
