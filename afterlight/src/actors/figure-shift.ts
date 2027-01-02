import {Quaternion,Vector3,type Bone} from 'three'
import {buckle} from './foot-ground.ts'
import type {Clip,FigureGait,MotionSet} from './figure-gait.ts'
import {stops,type Shift} from '../sim/stride-shift.ts'

const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=(t:number)=>t*t*(3-2*t)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const aside=new Vector3(),sway=new Vector3(),up=new Vector3(0,1,0),/** Recorded bones point along x. */ahead=new Vector3(0,0,1),q=new Quaternion(),spin=new Quaternion()
type Take={clip:Clip;/** Metres along the line, frame by frame. */way:number[];/** Frame of the turning point, or of standing still. */still:number;/** Where the hips were, forward and to the left. */z:number[];x:number[]}

/** Shows a recorded start, stop or turn over the stride. The recording is not
 * played by the clock: each picture is the one whose body had covered the same
 * ground, so a shoe that stood on the studio floor stands on the pavement. */
export class FigureShift{
  private readonly takes=new Map<string,Take>()
  private readonly set:MotionSet
  private readonly hip:number
  private readonly legs:number[]
  private readonly back:number[]
  private take?:Take
  private serial=-1
  private at=0
  private rate=0
  private weight=0
  private from=0
  private extra=0
  private turning=false
  private handed=true
  /** Metres of the body past the still point, along the line it came on. */
  private past=0
  private aside=0
  /** What was on screen when one deed cut another short, easing out. */
  private readonly old:Quaternion[]
  private readonly last:Quaternion[]
  private readonly oldHips=new Vector3()
  private readonly lastHips=new Vector3()
  private cut=0
  /** Share of the picture that is the recording. */
  get shown(){return smooth(this.weight)}
  get frame(){return this.at}
  constructor(set:MotionSet,hip:number){
    this.set=set;this.hip=hip
    this.old=Array.from({length:set.body},()=>new Quaternion());this.last=this.old.map(()=>new Quaternion())
    this.back=['Spine','Spine1','Spine2'].map(n=>set.bones.indexOf(n))
    this.legs=['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg'].map(n=>set.bones.indexOf(n))
  }
  /** How far into the turn the body is thrown, 0 to 1, and which way that is for the person. */
  private dig=0
  private toward=0
  /** Nobody stops dead from a sprint on straight legs: sink over the planted shoe and throw the
   * weight to where the run goes next. Called once the pose is on the bones. */
  settle(bones:readonly Bone[]){
    const g=smooth(this.dig)
    if(g<.01)return
    const s=Math.sin(this.toward),c=Math.cos(this.toward)
    buckle(bones,this.hip*.17*g,[0,0],aside.set(s,0,c).multiplyScalar(this.hip*.1*g))
    const pelvis=bones[0]!.quaternion,lean=spin.setFromAxisAngle(aside.set(c,0,-s),.2*g)
    bones.find(b=>b.name==='Spine')?.quaternion.premultiply(q.copy(pelvis).invert().multiply(lean).multiply(pelvis))
  }
  reset(){this.dig=0;this.take=undefined;this.weight=0;this.serial=-1;this.handed=true}
  private get(id:string){
    let t=this.takes.get(id)
    if(!t){
      const clip=this.set.clips.get(id)
      if(!clip)return
      const size=3+this.set.body*4,k=this.hip/10000,z=Array.from({length:clip.frames},(_,i)=>this.set.data[clip.at+i*size+2]!*k)
      let still=0
      if(id.startsWith('turnback'))for(let i=1;i<z.length;i++){if(z[i]!>z[still]!)still=i}
      else if(id.startsWith('pullup')||id.startsWith('walkstop')){while(still<z.length-1&&z[still]!<z.at(-1)!-.03)still++}
      else while(still<z.length-1&&z[still+1]!<z[0]!+.05)still++
      // Sway of a few millimetres must not run the picture backwards.
      const way=z.map(v=>v-z[still]!),sign=id.startsWith('turnback')?-1:1
      for(let i=still+1;i<way.length;i++)way[i]=Math.max(way[i]!*sign,way[i-1]!)
      way[still]=0;for(let i=still-1;i>=0;i--)way[i]=Math.min(way[i]!,way[i+1]!)
      this.takes.set(id,t={clip,way,still,z,x:z.map((_,i)=>this.set.data[clip.at+i*size]!*k)})
    }
    return t
  }
  /** Frame at which the body of the take was this many metres past the still point. */
  private find(t:Take,metres:number){
    const w=t.way
    if(metres<=w[0]!)return 0
    for(let i=metres<0?0:t.still;i<w.length-1;i++)if(w[i+1]!>=metres)return i+clamp((metres-w[i]!)/Math.max(1e-6,w[i+1]!-w[i]!))
    return w.length-1
  }
  private bone(c:Clip,at:number,j:number,out:Quaternion){
    const size=3+this.set.body*4,a=Math.min(c.frames-1,Math.floor(at)),b=Math.min(c.frames-1,a+1),t=at-a,d=this.set.data,i=c.at+a*size+3+j*4,k=c.at+b*size+3+j*4
    const s=d[i]!*d[k]!+d[i+1]!*d[k+1]!+d[i+2]!*d[k+2]!+d[i+3]!*d[k+3]!<0?-1:1
    return out.set(d[i]!*(1-t)+d[k]!*t*s,d[i+1]!*(1-t)+d[k+1]!*t*s,d[i+2]!*(1-t)+d[k+2]!*t*s,d[i+3]!*(1-t)+d[k+3]!*t*s).normalize()
  }
  /** How unlike the legs on screen those of a frame are. */
  private unlike(t:Take,at:number,gait:FigureGait){let n=0;for(const j of this.legs)n+=1-Math.abs(this.bone(t.clip,at,j,q).dot(gait.rotation[j]!));return n}
  private place(t:Take,s:Shift){
    if(s.kind==='setoff'||s.kind==='walkoff')return this.find(t,s.gone)
    if(stops(s.kind))return s.rest>0?undefined:this.find(t,-s.left)
    return s.left>0?this.find(t,-s.left):s.rest>0&&s.gone===0?t.still:this.find(t,s.gone)
  }
  apply(gait:FigureGait,s:Shift|undefined,yaw:number,speed:number,dt:number){
    if(s&&s.serial!==this.serial){
      this.serial=s.serial
      if(this.weight>.02){this.cut=.13;this.oldHips.copy(this.lastHips);this.old.forEach((o,i)=>o.copy(this.last[i]!))}
      const plain=this.get(s.kind),other=this.get(s.kind+'_m')
      if(plain&&other){
        // Whichever foot is in front stays in front; a turn goes round the way it was asked to.
        const a=this.place(plain,s)??0
        const mirrored=s.kind==='turnback'?s.side>0:this.unlike(other,a,gait)<this.unlike(plain,a,gait)
        this.take=mirrored?other:plain;this.at=this.place(this.take,s)??0;this.rate=0;this.handed=false
        this.aside=this.take.x[Math.round(this.at)]!-this.take.x[this.take.still]!
      }else this.take=undefined
      this.turning=s.kind==='turnback'
    }
    const t=this.take,deep=s?.kind==='turnback'&&t?s.left>0?clamp(1.15-s.left/1.5):clamp(1-s.gone/.3)*.8:0
    this.dig+=(deep-this.dig)*(1-Math.exp(-dt*16))
    if(s?.kind==='turnback')this.toward=s.to-yaw
    if(!t)return
    if(s){
      const aim=this.place(t,s)
      if(dt>0){
        // Standing on the planted foot, and after the last step, the body still moves: the clock runs there.
        const spot=aim===undefined||s.kind==='turnback'&&s.left<=0&&s.gone===0?undefined:aim
        const to=spot===undefined?this.at+46*dt:spot
        this.rate=clamp((Math.max(this.at,to)-this.at)/dt,0,110)
        this.at=Math.min(t.clip.frames-1,this.at+this.rate*dt)
      }
      this.from=s.from;this.extra=wrap(s.to-s.from-Math.PI)
    }else this.at=Math.min(t.clip.frames-1,this.at+this.rate*dt)
    const ends=!s||stops(s.kind)&&this.at>=t.clip.frames-1.5
    if(ends&&!this.handed){this.handed=true;if(!s||!stops(s.kind))this.join(gait,t)}
    this.weight=clamp(this.weight+(ends?-dt/(s?.3:.18):dt/.09))
    if(ends&&!this.weight){this.take=undefined;this.cut=0;return}
    const w=this.shown,size=3+this.set.body*4,c=t.clip,a=Math.floor(this.at),b=Math.min(c.frames-1,a+1)
    const y=(this.set.data[c.at+a*size+1]!*(1-this.at+a)+this.set.data[c.at+b*size+1]!*(this.at-a))/10000*gait.stature/.9
    // What the performer swayed beyond the ground that the body covers here belongs to the hips.
    const on=(l:number[])=>l[a]!+(l[b]!-l[a]!)*(this.at-a)-l[t.still]!
    if(s)this.past=s.kind==='setoff'||s.kind==='walkoff'?s.gone:s.left>0?-s.left:this.turning?-s.gone:0
    else this.past+=(this.turning?-1:1)*speed*dt
    sway.set(clamp(on(t.x)-this.aside,-.15,.15),0,clamp(on(t.z)-this.past,-.12,.12)).multiplyScalar(gait.stature/this.hip)
    if(this.turning)sway.applyQuaternion(spin.setFromAxisAngle(up,this.from-yaw))
    gait.hips.set(gait.hips.x+(sway.x-gait.hips.x)*w,gait.hips.y+(y-gait.hips.y)*w,gait.hips.z+(sway.z-gait.hips.z)*w)
    for(let j=0;j<gait.rotation.length;j++){
      this.bone(c,this.at,j,q)
      if(!j&&this.turning){
        // The take turns by itself: take out what the body has turned already.
        const share=smooth(clamp((this.at-t.still+4)/24))
        q.premultiply(spin.setFromAxisAngle(up,this.from-yaw+this.extra*share))
      }
      gait.rotation[j]!.slerp(q,w)
    }
    // The performer had a whole studio to do it in. Here it takes half the room, so the chest works harder.
    for(const j of this.back)if(j>=0)gait.rotation[j]!.multiply(q.setFromAxisAngle(ahead,clamp(gait.pitch*(gait.pitch>0?.7:.45),-.08,.1)*w))
    this.cut=Math.max(0,this.cut-dt)
    const keep=smooth(this.cut/.13)
    if(keep>0)gait.hips.lerp(this.oldHips,keep)
    for(let j=0;j<this.last.length;j++){if(keep>0)gait.rotation[j]!.slerp(this.old[j]!,keep);this.last[j]!.copy(gait.rotation[j]!)}
    this.lastHips.copy(gait.hips)
  }
  /** Take the stride up at the step the recording leaves off with. */
  private join(gait:FigureGait,t:Take){
    let best=Infinity,phase=gait.phase
    for(let i=0;i<32;i++){const n=gait.unlike(i/32,this.legs,j=>this.bone(t.clip,this.at,j,q));if(n<best){best=n;phase=i/32}}
    gait.phase=phase
  }
}
