import {Quaternion,Vector3,type Bone} from 'three'
import {unpack} from './figure-pack.ts'

/** Whole-body recordings of one performer per sex (Microsoft Rocketbox, MIT).
 * Every loop starts at the left heel's furthest reach, so two gaits can be
 * mixed at the same fraction of a stride without crossing their legs. */
export type Clip={id:string;frames:number;seconds:number;travel:number;at:number}
export type MotionSet={bones:string[];body:number;hip:number;clips:Map<string,Clip>;data:Int16Array}
export function readMotions(data:ArrayBuffer):MotionSet{
  const {meta,arrays}=unpack<{bones:string[];body:number;hip:number;clips:Clip[]}>(data)
  return {bones:meta.bones,body:meta.body,hip:meta.hip,clips:new Map(meta.clips.map(c=>[c.id,c])),data:arrays.data as Int16Array}
}

const nod=new Quaternion(),hold=new Quaternion(),face=new Vector3(),side=new Vector3()
/** Performers in a studio look at people on a balcony, or at the clock. On a
 * pavement they look at each other: bring the head of every take to eye level,
 * and keep three fifths of its nodding. */
export function levelHeads(set:MotionSet,skip:readonly string[]=[]){
  const spine=['Hips','Spine','Spine1','Spine2','Neck'].map(n=>set.bones.indexOf(n)),head=set.bones.indexOf('Head')
  if(head<0||spine.some(j=>j<0))return set
  const size=3+set.body*4,data=set.data.slice(),level=-.2
  const read=(at:number,j:number,to:Quaternion)=>{const o=at+3+j*4;return to.set(data[o]!,data[o+1]!,data[o+2]!,data[o+3]!).normalize()}
  const tilt=(at:number)=>{
    hold.identity();for(const j of spine)hold.multiply(read(at,j,nod))
    face.set(0,1,0).applyQuaternion(nod.copy(hold).multiply(read(at,head,q)))
    return Math.asin(clamp(face.y,-1,1))
  }
  for(const c of set.clips.values()){
    if(skip.includes(c.id))continue
    const all=Array.from({length:c.frames},(_,i)=>tilt(c.at+i*size)),mid=[...all].sort((a,b)=>a-b)[c.frames>>1]!
    for(let i=0;i<c.frames;i++){
      const at=c.at+i*size,now=tilt(at),turn=clamp(level+(all[i]!-mid)*.6,-.45,-.02)-now
      // hold is the neck in the world: turn the head about the level line through the ears.
      side.set(-face.z,0,face.x).normalize()
      nod.setFromAxisAngle(side,turn).multiply(hold).premultiply(hold.clone().invert()).multiply(read(at,head,q)).normalize()
      const o=at+3+head*4
      data[o]=Math.round(nod.x*32767);data[o+1]=Math.round(nod.y*32767);data[o+2]=Math.round(nod.z*32767);data[o+3]=Math.round(nod.w*32767)
    }
  }
  return {...set,data}
}

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const smooth=(t:number)=>t*t*(3-2*t)
const x=new Vector3(1,0,0),z=new Vector3(0,0,1)
const q=new Quaternion(),lean=new Quaternion()

/** What tells one walker from the next when both wear the same recorded stride. */
export type Manner={/** Where in the stride they start. */phase:number;/** How little the arms swing, 0 to 1. */calm:number;/** Chest forward, head down, radians. */lean:number;bow:number;/** Uses a telephone on the move. */phone?:'phone_a'|'dial_a'}
export function mannerOf(seed:number):Manner{
  const r=(k:number)=>((Math.imul((seed|0)^k*0x9e3779b1,0x85ebca6b)>>>7)%4096)/4096
  const p=r(5)
  return {phase:r(1),calm:r(2)**1.6*.72,lean:-.035+r(3)*.12,bow:-.03+r(4)*.13,phone:p<.05?'phone_a':p<.15?'dial_a':undefined}
}
export type GaitInput={time:number;speed:number;yaw:number}
/** Advance one figure's stride by the ground it actually covered. */
export class FigureGait{
  phase=0
  /** idle, walk, run, sprint */
  readonly weight=[1,0,0,0]
  readonly rotation:Quaternion[]
  readonly hips=new Vector3()
  /** Hip height of the recorded performer, in metres. */
  readonly stature:number
  private readonly set:MotionSet
  private readonly clips:Clip[]
  private readonly drive:(readonly [number,number])[]
  /** Somebody standing about does so in a recorded way of their own. */
  stance?:{set:MotionSet;clip:Clip;offset:number}
  /** Set only in the street; the measurements walk the plain take. */
  manner?:Manner
  /** A telephone held while walking: the left arm and the look of a recorded call. */
  call?:{set:MotionSet;clip:Clip;offset:number}
  private called=0
  private readonly arms:number[]
  private readonly holds:number[]
  private readonly rest:Quaternion[]
  private stood=0
  private time=NaN
  private yaw=0
  private speed=0
  private bank=0
  /** Lean of the body into a push, or back against a brake, radians. */
  pitch=0
  constructor(set:MotionSet,sex:'m'|'f',variant=0){
    this.set=set;this.stature=sex==='f'?.916:.9
    const get=(name:string)=>{
      const c=set.clips.get(sex+'_'+name)
      if(!c)throw Error('Missing motion '+name)
      return c
    }
    this.clips=[get(variant%3===1?'idle_breathe_01':'idle_neutral_01'),
      get(['walk_neutral','walk_neutral_02','walk_neutral_01'][variant%3]),get('run_neutral'),get('run_fast_01')]
    this.rotation=Array.from({length:set.body},()=>new Quaternion())
    const find=(...names:string[])=>names.map(n=>set.bones.indexOf(n)).filter(i=>i>=0&&i<set.body)
    this.arms=find('LeftArm','LeftForeArm','RightArm','RightForeArm');this.holds=find('LeftShoulder','LeftArm','LeftForeArm','LeftHand','Neck','Head')
    this.rest=this.arms.map(()=>new Quaternion())
    this.drive=([['Spine',.13],['Spine1',.11],['Spine2',.06],['Neck',-.1],['Head',-.09]] as const).flatMap(([n,a])=>set.bones.includes(n)?[[set.bones.indexOf(n),a] as const]:[])
  }
  /** Mix shares for a pace, before easing. Exposed for the measurements. */
  static shares(speed:number,walk=1.4,run=3.1,sprint=5.8){
    const v=Math.abs(speed),out=[0,0,0,0]
    if(v<.75){const t=smooth(clamp((v-.03)/.72,0,1));out[0]=1-t;out[1]=t}
    else if(v<walk)out[1]=1
    else if(v<run){const t=(v-walk)/(run-walk);out[1]=1-t;out[2]=t}
    else{const t=clamp((v-run)/(sprint-run),0,1);out[2]=1-t;out[3]=t}
    return out
  }
  reset(){this.stood=0;this.time=NaN;this.speed=this.bank=this.pitch=0;this.weight[0]=1;this.weight.fill(0,1)}
  update({time,speed,yaw}:GaitInput){
    const first=!Number.isFinite(this.time)||time<this.time||time-this.time>.5
    const dt=first?0:time-this.time
    this.time=time
    const goal=FigureGait.shares(speed)
    // Coming to rest takes longer than setting off: the last step has to land.
    const ease=first?1:1-Math.exp(-dt*(goal[0]>.5?7.5:13))
    let total=0
    for(let i=0;i<4;i++)total+=this.weight[i]+=(goal[i]-this.weight[i])*ease
    let stride=0
    for(let i=0;i<4;i++){this.weight[i]/=total;stride+=this.weight[i]*this.clips[i].travel}
    this.phase+=clamp(speed/Math.max(.45,stride),-2.4,2.4)*dt
    this.phase-=Math.floor(this.phase)
    if(first){this.bank=this.pitch=0}
    else if(dt>0){
      const turn=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw))/dt
      const push=(speed-this.speed)/dt,k=1-Math.exp(-dt*8)
      this.bank+=(clamp(turn*speed*.018,-.2,.2)-this.bank)*k
      this.pitch+=(clamp(push*.017,-.17,.13)-this.pitch)*k
    }
    this.yaw=yaw;this.speed=speed
    let mixed=0
    for(let i=0;i<4;i++){
      const w=this.weight[i]
      if(w<.002)continue
      mixed+=w
      const c=this.clips[i]
      this.sample(this.set,c,i?this.phase*c.frames:(time/c.seconds%1)*(c.frames-1),i>0,w/mixed)
      if(!i&&this.stance)this.stand(dt)
    }
    // The fast take is run nearly upright on a studio floor. Somebody in a hurry
    // drives from a lower chest, with the head still up.
    if(this.weight[3]>.01)for(const [j,share] of this.drive)
      this.rotation[j].multiply(q.setFromAxisAngle(z,share*this.weight[3])) // recorded bones point along x
    if(this.manner)this.personal(this.manner,time,dt)
    if(Math.abs(this.bank)+Math.abs(this.pitch)>1e-4){
      lean.setFromAxisAngle(z,-this.bank).multiply(q.setFromAxisAngle(x,this.pitch))
      this.rotation[0].premultiply(lean)
      this.hips.applyQuaternion(lean)
    }
  }
  /** How far the legs of the stride at a phase are from others, for taking over from another recording. */
  unlike(phase:number,legs:readonly number[],other:(joint:number)=>Quaternion){
    const c=this.clips[this.weight[3]!>.5?3:this.weight[1]!>this.weight[2]!?1:2]!;let n=0
    for(const j of legs){const o=other(j);n+=1-Math.abs(this.joint(this.set,c,phase*(c.frames-1),j,lean).dot(o))}
    return n
  }
  private joint(set:MotionSet,c:Clip,at:number,j:number,out:Quaternion){
    const size=3+set.body*4,a=Math.min(c.frames-1,Math.floor(at)),b=Math.min(c.frames-1,a+1),t=at-a,d=set.data,i=c.at+a*size+3+j*4,k=c.at+b*size+3+j*4
    const s=d[i]!*d[k]!+d[i+1]!*d[k+1]!+d[i+2]!*d[k+2]!+d[i+3]!*d[k+3]!<0?-1:1
    return out.set(d[i]!*(1-t)+d[k]!*t*s,d[i+1]!*(1-t)+d[k+1]!*t*s,d[i+2]!*(1-t)+d[k+2]!*t*s,d[i+3]!*(1-t)+d[k+3]!*t*s).normalize()
  }
  /** The same stride, carried by somebody else. Running brings everyone back to the take. */
  private personal(m:Manner,time:number,dt:number){
    const walk=this.weight[1]!,idle=this.clips[0]!
    if(walk>.01){
      const at=(time/idle.seconds%1)*(idle.frames-1)
      for(let i=0;i<this.arms.length;i++){const j=this.arms[i]!;this.rotation[j]!.slerp(this.joint(this.set,idle,at,j,this.rest[i]!),m.calm*walk)}
      for(const [j,share] of this.drive){const a=share<0?m.bow*.5*walk:m.lean*.33*walk;this.rotation[j]!.multiply(q.setFromAxisAngle(z,a))}
    }
    const wanted=this.call&&walk>.6?1:0
    this.called+=Math.max(-dt*2.4,Math.min(dt*2.4,wanted-this.called))
    if(this.call&&this.called>.01){
      const {set,clip,offset}=this.call,t=((time+offset)/clip.seconds)%2,at=(t<1?t:2-t)*(clip.frames-1),k=smooth(this.called)
      for(const j of this.holds)this.rotation[j]!.slerp(this.joint(set,clip,at,j,q),k*(set.bones[j]==='Neck'?.7:1))
    }
  }
  get calling(){return this.called>.5}
  /** There and back again: the take has no seam to hide. */
  private stand(dt:number){
    const {set,clip,offset}=this.stance!
    this.stood=dt?Math.min(1,this.stood+dt*2.2):1
    const t=((this.time+offset)/clip.seconds)%2,u=t<1?t:2-t,ends=.04
    // Ease in and out of the turning points.
    const k=u<ends?u*u/(2*ends):u>1-ends?1-(1-u)**2/(2*ends):u
    this.sample(set,clip,k*(clip.frames-1),false,smooth(this.stood))
  }
  private sample(set:MotionSet,c:Clip,at:number,loop:boolean,share:number){
    const {data,body}=set,size=3+body*4
    const a=Math.min(c.frames-1,Math.floor(at)),b=loop?(a+1)%c.frames:Math.min(c.frames-1,a+1),t=at-a
    const A=c.at+a*size,B=c.at+b*size
    const h=this.hips,mix=(k:number)=>(data[A+k]*(1-t)+data[B+k]*t)/10000
    h.set(h.x+(mix(0)-h.x)*share,h.y+(mix(1)-h.y)*share,h.z+(mix(2)-h.z)*share)
    for(let j=0;j<body;j++){
      const i=A+3+j*4,k=B+3+j*4
      const sign=data[i]*data[k]+data[i+1]*data[k+1]+data[i+2]*data[k+2]+data[i+3]*data[k+3]<0?-1:1
      q.set(data[i]*(1-t)+data[k]*t*sign,data[i+1]*(1-t)+data[k+1]*t*sign,
        data[i+2]*(1-t)+data[k+2]*t*sign,data[i+3]*(1-t)+data[k+3]*t*sign).normalize()
      if(share>.999)this.rotation[j].copy(q)
      else this.rotation[j].slerp(q,share)
    }
  }
}

/** Ease out of whatever was on screen when the source of the pose changes. */
export class PoseFade{
  private readonly from:Quaternion[]
  private readonly shown:Quaternion[]
  private readonly at=new Vector3()
  private readonly last=new Vector3()
  private readonly bones:Bone[]
  private left=0
  private mode=''
  private ready=false
  private readonly seconds:number
  constructor(bones:Bone[],seconds=.2){
    this.bones=bones;this.seconds=seconds
    this.from=bones.map(()=>new Quaternion());this.shown=bones.map(()=>new Quaternion())
  }
  reset(){this.ready=false;this.left=0;this.mode=''}
  apply(mode:string,dt:number,cut=false){
    if(cut||!this.ready)this.left=0
    else if(mode!==this.mode){
      this.left=this.seconds
      for(let i=0;i<this.bones.length;i++)this.from[i].copy(this.shown[i])
      this.at.copy(this.last)
    }
    this.mode=mode;this.ready=true
    this.left=Math.max(0,this.left-dt)
    if(this.left>0){
      const w=smooth(this.left/this.seconds)
      for(let i=0;i<this.bones.length;i++)this.bones[i].quaternion.slerp(this.from[i],w)
      this.bones[0].position.lerp(this.at,w)
    }
    for(let i=0;i<this.bones.length;i++)this.shown[i].copy(this.bones[i].quaternion)
    this.last.copy(this.bones[0].position)
  }
}
