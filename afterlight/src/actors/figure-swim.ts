import {Quaternion,Vector3,type Bone} from 'three'
import type {Clip,MotionSet} from './figure-gait.ts'

type Part={bones:Bone[];into:Quaternion[];out:Quaternion[];hip:number}
export type SwimPose={stroke:number;effort:number;/** Share of a climb ashore. */rise?:number;ledge?:number}
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(t:number)=>t*t*(3-2*t)
const stature=.9
const x=new Vector3(1,0,0),q=new Quaternion(),e=new Quaternion(),hips=new Vector3()
/** Recorded swimmers over the settled pose: the breast stroke, upright while
 * treading water, and the crawl for whoever is in a hurry. */
export class FigureSwim{
  private readonly set:MotionSet
  private readonly part:Part
  private readonly turn:Quaternion[]
  private weight=0
  constructor(set:MotionSet,part:Part){this.set=set;this.part=part;this.turn=Array.from({length:set.body},()=>new Quaternion())}
  reset(){this.weight=0}
  private read(c:Clip,phase:number,j:number,out:Quaternion){
    const at=(phase-Math.floor(phase))*(c.frames-1),a=Math.floor(at),b=Math.min(c.frames-1,a+1),t=at-a,size=3+this.set.body*4,d=this.set.data
    const i=c.at+a*size+3+j*4,k=c.at+b*size+3+j*4,s=d[i]!*d[k]!+d[i+1]!*d[k+1]!+d[i+2]!*d[k+2]!+d[i+3]!*d[k+3]!<0?-1:1
    return out.set(d[i]!*(1-t)+d[k]!*t*s,d[i+1]!*(1-t)+d[k+1]!*t*s,d[i+2]!*(1-t)+d[k+2]!*t*s,d[i+3]!*(1-t)+d[k+3]!*t*s).normalize()
  }
  /** `depth` is how far the root hangs below the surface, in the figure's own metres. */
  apply(dt:number,s:SwimPose|undefined,depth:number){
    const breast=this.set.clips.get('breast'),crawl=this.set.clips.get('crawl')
    this.weight=clamp(this.weight+(s?dt/.3:-dt/.3))
    if(!breast||!crawl||!s||!this.weight)return
    if(s.rise!==undefined)return this.ashore(s,breast,depth)
    const go=smooth(clamp(s.effort)),race=smooth(clamp(s.effort-1)),w=smooth(this.weight)
    const {bones,into,out:after}=this.part
    // Upright the head stays clear; on the front the back breaks the surface.
    const lift=(1-go)*1.02
    const bob=.03*Math.sin(s.stroke*Math.PI*4)
    hips.set(0,depth-(.74-.56*go+.02*race)+bob,0)
    for(let j=0;j<this.turn.length;j++){
      const r=this.read(breast,s.stroke,j,this.turn[j]!)
      if(race)r.slerp(this.read(crawl,s.stroke*.9,j,q),race)
      if(!j&&lift)r.premultiply(e.setFromAxisAngle(x,-lift))
      q.copy(into[j]!).multiply(r).multiply(after[j]!)
      bones[j]!.quaternion.slerp(q,w)
    }
    bones[0]!.position.lerp(hips,w)
  }
  /** Arms up to the edge as in the glide, then hands and a knee on it, and up. */
  private ashore(s:SwimPose,breast:Clip,depth:number){
    const u=s.rise!,{bones,into,out:after,hip}=this.part,rise=this.set.clips.get('rise_back2')??breast
    const reach=smooth(clamp(u/.2)),kneel=smooth(clamp((u-.28)/.3)),w=(1-smooth(clamp((u-.9)/.1)))*smooth(clamp(this.weight*2.2))
    const phase=s.stroke-Math.floor(s.stroke)+(.8-(s.stroke-Math.floor(s.stroke)))*reach
    const at=(91+30*smooth(clamp((u-.56)/.44)))/(rise.frames-1),size=3+this.set.body*4,d=this.set.data
    const k=hip/stature/10000,i=rise.at+Math.round(at*(rise.frames-1))*size
    for(let j=0;j<this.turn.length;j++){
      const r=this.read(breast,phase,j,this.turn[j]!)
      if(!j)r.premultiply(e.setFromAxisAngle(x,-1.02-.36*reach))
      r.slerp(this.read(rise,at,j,q),kneel)
      q.copy(into[j]!).multiply(r).multiply(after[j]!)
      bones[j]!.quaternion.slerp(q,w)
    }
    const low=depth-.74,hang=low+(.93-low)*reach
    hips.set(d[i]!*k*kneel,hang+(d[i+1]!*k-hang)*kneel,(d[i+2]!*k-.1)*kneel)
    bones[0]!.position.lerp(hips,w)
  }
}
