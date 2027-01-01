import {InstancedMesh,SkinnedMesh,type Mesh,type Object3D} from 'three'

type Known={at:Float32Array;version:number;count:number;geometry:unknown;shape:number;seen:number;moved:number;run:number}
/** Tells the walls, trees and street furniture that stand still from whoever walks or drives.
 * A tree or parked car that swaps to a finer model changes once and stays put;
 * a mover changes picture after picture, until it has rested for a second and a half. */
export class StillCasters {
  /** Casters that move, and ones that stand still, in the last picture. */
  readonly movers:Mesh[]=[]
  readonly still:Mesh[]=[]
  /** Children of the scene with nothing in them a mover's picture needs. */
  readonly idle:Object3D[]=[]
  private known=new WeakMap<Object3D,Known>()
  private moving=new WeakSet<Object3D>()
  private tick=0
  private before=0
  private needed=false
  /** True when the picture of everything that stands still has to be drawn again. */
  sort(scene:Object3D){
    let fresh=false
    this.tick++;this.movers.length=this.still.length=this.idle.length=0
    const walk=(o:Object3D)=>{
      if(!o.visible)return
      if((o as {isLight?:boolean}).isLight)this.needed=true
      if(o.castShadow&&(o as Mesh).isMesh){
        if(!(o instanceof SkinnedMesh)&&this.changed(o as Mesh))fresh=true
        if(o instanceof SkinnedMesh||this.moving.has(o)){this.movers.push(o as Mesh);this.needed=true}
        else this.still.push(o as Mesh)
      }
      for(const c of o.children)walk(c)
    }
    for(const child of scene.children){
      if(!child.visible)continue
      this.needed=false;walk(child)
      if(!this.needed)this.idle.push(child)
    }
    // Nothing new, yet fewer than before: something was taken away.
    if(this.still.length!==this.before)fresh=true
    this.before=this.still.length
    return fresh
  }
  private changed(o:Mesh){
    const e=o.matrixWorld.elements,inst=o instanceof InstancedMesh?o:undefined
    const version=inst?.instanceMatrix.version??0,count=inst?.count??1,shape=(o.geometry.attributes.position as {version?:number}|undefined)?.version??0
    let k=this.known.get(o)
    if(!k){
      k={at:new Float32Array(e),version,count,geometry:o.geometry,shape,seen:this.tick,moved:-Infinity,run:0}
      this.known.set(o,k);return true
    }
    let same=k.version===version&&k.count===count&&k.geometry===o.geometry&&k.shape===shape
    for(let i=0;same&&i<16;i++)if(Math.abs(k.at[i]!-e[i]!)>1e-4)same=false
    const away=k.seen!==this.tick-1,mover=this.moving.has(o)
    k.seen=this.tick
    if(same){
      // At rest again: back into the kept picture.
      if(mover&&this.tick-k.moved>90){this.moving.delete(o);k.run=0;return true}
      return away&&!mover
    }
    k.at.set(e);k.version=version;k.count=count;k.geometry=o.geometry;k.shape=shape
    k.run=this.tick-k.moved<=3?k.run+1:1;k.moved=this.tick
    if(mover)return false
    // The kept picture still shows it where it was, so that is drawn once more too.
    if(k.run>=3)this.moving.add(o)
    return true
  }
}

type Target={clone():Target;depthTexture:unknown;dispose():void;width:number}
type Frame={renderer:{setRenderTarget(t:unknown):void;copyTextureToTexture(a:unknown,b:unknown):void;autoClear:boolean};scene:Object3D}
type Node={shadowMap:Target;shadow:{camera:{matrixWorld:{elements:number[]}}};renderShadow(frame:unknown):void}
/** Three redraws every wall and tree into the sun's map in every picture. Keep a
 * picture of whatever stands still, copy it back, and draw only the movers over it. */
export function keepStill(node:Node,light:{position:{x:number;y:number;z:number};target:Object3D}){
  const draw=node.renderShadow.bind(node),casters=new StillCasters(),aim=[NaN,0,0,0,0,0]
  let kept:Target|undefined,from:Target|undefined
  node.renderShadow=(input:unknown)=>{
    if(stats.off){from=undefined;draw(input);return}
    const {renderer,scene}=input as Frame,map=node.shadowMap
    let fresh=casters.sort(scene)
    if(from!==map){kept?.dispose();from=map;kept=map.clone();fresh=true}
    const p=light.position,t=light.target.position,now=[p.x,p.y,p.z,t.x,t.y,t.z]
    for(let i=0;i<6;i++)if(aim[i]!==now[i]){aim[i]=now[i]!;fresh=true}
    if(fresh){
      for(const o of casters.movers)o.castShadow=false
      try{renderer.setRenderTarget(kept);draw(input)}
      finally{for(const o of casters.movers)o.castShadow=true;renderer.setRenderTarget(map)}
      stats.still++
    }
    renderer.copyTextureToTexture(kept!.depthTexture,map.depthTexture)
    stats.pictures++
    const clear=renderer.autoClear
    for(const o of casters.still)o.castShadow=false
    for(const o of casters.idle)o.visible=false
    renderer.autoClear=false
    try{draw(input)}
    finally{
      renderer.autoClear=clear
      for(const o of casters.still)o.castShadow=true
      for(const o of casters.idle)o.visible=true
    }
  }
  const stats={pictures:0,still:0,casters,/** Draw it all every time, to compare. */off:false}
  return stats
}
