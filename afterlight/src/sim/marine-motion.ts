import {frames,sides,type Station} from '../roma/straits-frames.ts'
import {crossings,marinePart,type Crossing} from '../world/marine-roads.ts'
import {clamp,mix,projectToSegment,type Road} from '../world/types.ts'
import type {Elevations,Ground} from '../world/street.ts'
import type {Obstacle} from './physics.ts'
import type {Motor} from './motor.ts'
import type {Walker} from './walk.ts'

type Body=Motor|Walker
type Contact={x:number;z:number;yaw:number;distance:number;floor:Ground;id:Crossing;lower:boolean}
type Span={id:Crossing;a:Station;b:Station;covered:boolean}
type XYZ=[number,number,number]

// The concrete fascia steps inward around each slip road. Interpolate
// between the modelled section edges so an open slot stays open.
function edge(id:Crossing,s:Station,k:number){
  const cut=(a:number,b:number,w:number)=>mix(s.w,w,clamp(Math.min(s.z-a,b-s.z)/28,0,1))
  if(id==='saiVan')return k>0?cut(380,507,9.62):cut(399,537,9.13)
  if(id==='macau')return k>0?cut(448,586,12.94):cut(719,905,13.12)
  return s.w
}

// Keep the same station boundaries and openings as straits-deck. A box
// follows the horizontal chord and covers the local rise between its ends.
export class MarineMotion {
  private rails:Obstacle[]=[]
  private spans:Span[]=[]
  private last=new WeakMap<Body,Contact>()
  constructor(roads:Road[],alt:Elevations){
    const byId=new Map(roads.map(r=>[r.id,r]))
    for(const id of Object.keys(crossings) as Crossing[]){
      const group=crossings[id]
      if(!group.main.every(key=>byId.has(key)))continue
      const run=frames(id,group.main.map(key=>byId.get(key)!),alt)
      const gov=id==='carvalho',sai=id==='saiVan',mac=id==='macau'
      const breaks=sai?[run.start,180,1750,run.end]:[run.start,run.end]
      for(let j=1;j<breaks.length;j++){
        const from=breaks[j-1],len=breaks[j]-from,n=Math.ceil(len/15)
        let a=run.at(from)
        for(let i=1;i<=n;i++){
          const b=run.at(i===n?breaks[j]:from+len*i/n),z=(a.z+b.z)/2
          const covered=sai&&z>180&&z<1750
          this.spans.push({id,a,b,covered})
          for(const k of sides){
            const open=sai&&(k>0?z>360&&z<545:z>406&&z<550)||mac&&(k>0?z>425&&z<606:z>743&&z<925)
            if(!open)this.rail(a.p(k*(a.w-.15),0),b.p(k*(b.w-.15),0),.29,gov?1.33:mac?2.43:1.24)
            if(covered)this.rail(a.p(k*6.59,-7.15),b.p(k*6.59,-7.15),.19,4.45)
            if(mac&&z>965&&z<2640)this.rail(a.p(k*5.97,0),b.p(k*5.97,0),.21,1.05)
          }
          // The surveyed motorcycle ways weave across the nominal median
          // near the fourth bridge approaches. Never fence through a lane.
          if(!gov&&(sai?covered:z>0)&&(!mac||this.clearMedian(group.bikes.map(key=>byId.get(key)),a,b))){
            this.rail(a.p(0,0),b.p(0,0),sai?1.64:.52,.84)
          }
          a=b
        }
      }
    }
  }
  private clearMedian(bikes:(Road|undefined)[],a:Station,b:Station){
    for(const r of bikes){
      if(!r)return false
      for(let i=1;i<r.points.length;i++){
        const p=r.points[i-1],q=r.points[i]
        if(Math.max(p[1],q[1])<a.z-2||Math.min(p[1],q[1])>b.z+2)continue
        for(const t of [0,.5,1]){
          if(projectToSegment(mix(a.x,b.x,t),mix(a.z,b.z,t),p,q).distance<1.05)return false
        }
      }
    }
    return true
  }
  private rail([x,y,z]:XYZ,[u,v,w]:XYZ,width:number,height:number){
    const dx=u-x,dz=w-z,dy=v-y
    const n=Math.max(1,Math.ceil(Math.abs(dy)/.42))
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      this.rails.push({x:x+dx*t,z:z+dz*t,yaw:Math.atan2(dx,dz),width,depth:Math.hypot(dx,dz)/n+.05,
        base:y+dy*t-Math.abs(dy)/(2*n)-.08,height:height+Math.abs(dy)/n+.08})
    }
  }
  /** The live stream switches every 82 m. Leave room for one more step,
   * vehicle overhang and the chase camera at the edge of a window. */
  near(x:number,z:number){
    return this.rails.filter(b=>Math.abs(b.x-x)<=152&&Math.abs(b.z-z)<=152)
  }
  private shoulder(x:number,z:number,y:number,previous?:Contact){
    let best=Infinity,result:{id:Crossing;lower:boolean;floor:Ground}|undefined
    for(const {id,a,b,covered} of this.spans){
      if(previous&&previous.id!==id||z<a.z-24||z>b.z+24||x<Math.min(a.x,b.x)-24||x>Math.max(a.x,b.x)+24)continue
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
      const t=((x-a.x)*dx+(z-a.z)*dz)/(len*len)
      if(t<-.03||t>1.03)continue
      const u=((x-a.x)*dz-(z-a.z)*dx)/len,d=Math.abs(u)
      const lower=previous?.lower??false
      if(d>=best||(lower?(!covered||d>6.59):d>mix(edge(id,a,u),edge(id,b,u),t)))continue
      const rise=lower?-7.15:id==='carvalho'?.14*clamp((d-3.38)/.21,0,1):0
      const deck=mix(a.p(u,rise)[1],b.p(u,rise)[1],t)
      if(Math.abs(deck-y)>.55)continue
      best=d
      result={id,lower,floor:{kind:'land',y:deck}}
    }
    return result
  }
  /** Called once after Rapier movement, before the ordinary sea/ground
   * response. Retain the actor's own contact only across consecutive ticks. */
  settle(body:Body,oldX:number,oldZ:number,ground:Ground,free=false):Ground{
    const {x,z,yaw}=body
    const old=this.last.get(body)
    const previous=old&&Math.hypot(old.x-oldX,old.z-oldZ)<.01?old:undefined
    const y=previous?.floor.y??('ground' in body?body.ground:body.y)
    const part=ground.road&&marinePart(ground.road)
    const submerged=!!previous&&body.y<y-1.25
    const support=part?{id:part.bridge,lower:part.role==='lower',floor:ground}:
      ground.kind==='road'||!previous&&ground.kind==='land'&&Math.abs(ground.y-y)<.55?
        undefined:this.shoulder(x,z,y,previous)
    // A supported point on the other level is still an invalid next step.
    // The same vertical tolerance is used by the ordinary surface query.
    if(support&&!submerged&&(!previous||Math.abs(support.floor.y-y)<=1.25)){
      this.last.set(body,{...support,x,z,yaw,distance:'distance' in body?body.distance:0})
      return support.floor
    }
    if(!free&&previous&&(submerged||ground.kind==='sea'||Math.abs(ground.y-y)>1.25)){
      if('ground' in body)body.place(previous.x,previous.z,y)
      else{
        body.x=previous.x;body.z=previous.z;body.y=y
        body.steer=body.speed=0;body.distance=previous.distance
      }
      body.yaw=previous.yaw
      return previous.floor
    }
    if(old)this.last.delete(body)
    return ground
  }
}
