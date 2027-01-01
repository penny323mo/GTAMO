import {Quaternion,Vector3,type Bone} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import type {Clip,MotionSet} from './figure-gait.ts'
import {ankleOf,buckle,reachFoot} from './foot-ground.ts'

/** Whole-body recorded fighting. The encounter rules own what happens and on
 * which tick; this only finds the recorded moment that shows it. */
export type ActionClip=Clip&{hit?:number;reach?:[number,number,number];air?:[number,number]}
export type ActionInput={
  pose?:EncounterPose
  /** Fists stay up between blows. */
  alert?:boolean
  /** Forward pace on the fighting line, metres per second. */
  pace?:number
  /** Length of a knockdown in this simulation, seconds. */
  downSeconds?:number
  variant?:number
  /** Off the ground: share of the flight done, and the speed over it.
   * From -1 to 0 the knees are still bending for it. */
  leap?:{phase:number;speed:number}
  moving?:boolean
  /** An opponent telegraphs; the player's own blow leaves at once. */
  foe?:boolean
}
type Part={bones:Bone[];into:Quaternion[];out:Quaternion[];hip:number}
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=(t:number)=>t*t*(3-2*t)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const stature=.9
const x=new Vector3(1,0,0),y=new Vector3(0,1,0),z=new Vector3(0,0,1)
const q=new Quaternion(),e=new Quaternion(),turned=new Quaternion()
const belt=new Vector3(),sag=new Vector3()
/** How far a body struck senseless has gone over backwards beyond the recorded one, radians, by the second of the recording. */
export const toppled=(at:number)=>.5*Math.sin(Math.PI*clamp((at-.1)/.74)**1.05)
/** Seconds it takes to come back up from a standing jump. */
const landingTime=.5

/** Damped spring for the give of a body that was struck. */
class Give{
  value=0;speed=0
  step(dt:number,stiff:number,damp:number){
    for(let left=Math.min(dt,.1);left>1e-6;){
      const h=Math.min(left,1/120)
      this.speed+=(-stiff*stiff*this.value-2*damp*stiff*this.speed)*h
      this.value+=this.speed*h;left-=h
    }
  }
}
/** Which blow follows which, as a boxer strings them together. */
export function blowFor(p:EncounterPose,variant=0,foe=false){
  if(p.action==='counter')return 'uppercut'
  if(p.action==='kick')return p.offhand?'roundhouse':'frontkick'
  if(p.bodyHook)return 'bodyhook'
  if(foe&&p.heavy)return 'roundhouse'
  if(foe&&p.offbeat)return ['hook','cross2','cross2'][variant%3]
  if(foe)return ['cross2','jab','hook'][variant%3]
  return p.offhand?'cross':'jab'
}

export class FigureAction{
  /** Share of the recording on screen, 0 when the figure is not fighting. */
  weight=0
  readonly rotation:Quaternion[]
  readonly hips=new Vector3(0,stature,0)
  clip=''
  private readonly set:MotionSet
  private readonly part:Part
  private readonly from:Quaternion[]
  private readonly fromHips=new Vector3()
  private fade=0
  private fadeTime=1
  private at=0
  private lunge=0
  /** The body behind a blow: drawn back first, thrown into it, and settling after. */
  private drive=0
  private driveSide=0
  private driveKick=false
  private side=0
  private clock=0
  /** Seconds of a standing landing still to be absorbed. */
  private landing=0
  private flown=0
  /** Seconds spent off the ground: a step off a kerb is not a leap. */
  private aloft=0
  /** Both upper arms forward of the recorded take, the bend added at the elbow, and out to the sides, radians. */
  private readonly swing=[0,0,0]
  private rounds=0
  private last?:EncounterPose
  private readonly pitch=new Give()
  private readonly twist=new Give()
  private readonly back=new Give()
  /** How far a blow has thrown the arms out of the guard. */
  private readonly loose=new Give()
  private readonly arms:number[]
  private readonly legs:number[]
  /** The low point of the crouch before the recorded jump, and how much of it is folded into the flight. */
  private readonly deepest:number
  private tuck=0
  /** When the hips of the recorded fall reach the ground. */
  private readonly ground:number
  private landed=false
  private readonly bounce=new Give()
  private readonly spine:number[]
  private readonly curl:{bone:Bone;turn:Quaternion;rest:Quaternion}[]
  constructor(set:MotionSet,part:Part){
    this.set=set;this.part=part
    const blank=()=>Array.from({length:set.body},()=>new Quaternion())
    this.rotation=blank();this.from=blank()
    this.spine=['Spine','Spine1','Spine2','Neck','Head'].map(n=>set.bones.indexOf(n))
    this.arms=['LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'].map(n=>set.bones.indexOf(n))
    this.legs=['LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'].map(n=>set.bones.indexOf(n))
    const jump=set.clips.get('leap') as ActionClip|undefined;let low=0
    if(jump?.air)for(let i=1,size=3+set.body*4;i/(jump.frames-1)*jump.seconds<jump.air[0];i++)
      if(set.data[jump.at+i*size+1]<set.data[jump.at+low*size+1])low=i
    this.deepest=jump?low/(jump.frames-1)*jump.seconds:0
    const fall=set.clips.get('fallback') as ActionClip|undefined;let least=Infinity,drop=0
    if(fall)for(let i=0,size=3+set.body*4;i<fall.frames;i++)least=Math.min(least,set.data[fall.at+i*size+1])
    if(fall)while(drop<fall.frames-1&&set.data[fall.at+drop*(3+set.body*4)+1]>least+500)drop++
    this.ground=fall?drop/(fall.frames-1)*fall.seconds:Infinity
    this.curl=part.bones.slice(set.body).map(bone=>{
      const side=bone.name.startsWith('Left')?-1:1,thumb=bone.name.includes('Thumb')
      const turn=thumb?new Quaternion().setFromAxisAngle(new Vector3(.3,-.7*side,0).normalize(),.5):new Quaternion().setFromAxisAngle(z,side*1.35)
      return {bone,turn,rest:bone.quaternion.clone()}
    })
  }
  reset(){this.landing=this.aloft=0;this.swing.fill(0);this.weight=this.fade=this.lunge=this.side=this.drive=0;this.clip='';this.last=undefined;for(const g of [this.pitch,this.twist,this.back,this.loose,this.bounce])g.value=g.speed=0;this.upright=0}
  private get(id:string){
    const c=this.set.clips.get(id) as ActionClip|undefined
    if(!c)throw Error('Missing action '+id)
    return c
  }
  /** Pick the clip and the second within it. */
  private choose(input:ActionInput,dt:number):{id:string;at:number;fade:number}{
    const p=input.pose,v=input.variant??0
    if(input.leap&&!p){
      const id=input.leap.speed>1.6?'leap_run':'leap'
      const use=this.clip==='leap'||this.clip==='leap_run'?this.clip:id,c=this.get(use),[a,b]=c.air!
      this.last=undefined
      // The runner on the recording reaches for a sandpit, heels first and leaning back.
      // On a pavement the feet stay under him and he runs on.
      const t=input.leap.phase
      // From the spot the legs push off straight, fold for a moment at the top and reach down again.
      this.tuck=t>0?Math.sin(Math.PI*Math.min(1,t*1.08))**(use==='leap'?1.5:.5):0
      return {id:use,at:t<0?Math.max(0,this.deepest-.05+(a-this.deepest)*(1+t)*.5):a+(b-a)*(use==='leap_run'?t*.42:t),fade:.08}
    }
    if(this.landing>0&&!p)return {id:'leap',at:Math.min(this.get('leap').seconds,this.at+dt),fade:.08}
    const fresh=p&&(p.action!==this.last?.action||p.phase<this.last.phase-1e-6)
    if(p?.action==='hit'&&fresh)this.struck(p,!!input.foe)
    if(p?.action==='down'&&fresh){this.landed=p.phase>.2;if(!this.landed&&p.phase<.02)this.struck(p,!!input.foe)}
    if(fresh){this.clock=0;this.rounds++}
    else this.clock+=dt
    this.last=p
    if(p&&(p.action==='strike'||p.action==='kick'||p.action==='counter')){
      const id=blowFor(p,v,input.foe),c=this.get(id),hit=c.hit!,f=p.stagePhase
      const kick=p.action==='kick'||!!p.heavy
      let at
      if(p.stage==='windup'){
        const lead=Math.min(hit,kick?.36:.21)
        // A rival gathers visibly before the hand leaves the guard.
        // It starts slowly and lands at full speed.
        at=input.foe?f<.5?hit-lead-.14*(1-f*2):hit-lead*(1-((f-.5)*2)**1.5):hit-lead*(1-f**1.35)
      // Two ticks of bite on the target, and the limb is already on its way back.
      }else if(p.stage==='active')at=hit+(f<.4?f*.03:.012+(f-.4)*(kick?.26:.147))
      // A leg left out there gets caught: it snaps back at the knee, then steps down.
      else at=kick?hit+.168+.422*(1-(1-f)**2.3):hit+.1+(input.foe?.43:.33)*(1-(1-f)**1.7)
      // The left shoulder leads a jab and both hooks, the right one a cross.
      const side=/^(jab|hook|bodyhook)/.test(id)?-1:/^(cross|uppercut)/.test(id)?1:id==='roundhouse'?-.7:0
      const push=p.stage==='windup'?f<.55?-.42*Math.sin(Math.PI*f/.55):smooth((f-.55)/.45):p.stage==='active'?1:(1-f)**2*(1-3*f)
      this.drive=push*(id==='jab'?.75:1);this.driveSide=side;this.driveKick=kick
      const gap=p.contact?.gap
      const hold=p.stage==='windup'?smooth(f):p.stage==='active'?1:1-smooth(f)
      if(gap!==undefined&&c.reach){
        const k=this.part.hip/stature,far=(c.reach[2]+(kick?.03:.07))*k
        this.lunge=clamp(gap-.13-far,-.45,.3)*hold
        this.side=clamp(-c.reach[0]*k,-.16,.16)*hold
      }
      return {id,at:clamp(at,0,c.seconds),fade:p.stage==='windup'?.09:.12}
    }
    this.lunge*=Math.exp(-dt*9);this.side*=Math.exp(-dt*9)
    if(p?.action==='down'){
      const span=input.downSeconds??2.83,t=p.phase*span
      const fall=this.get('fallback'),id=v%2?'rise_back2':'rise_back',rise=this.get(id)
      const start=.25,end=rise.seconds-.3,rate=clamp((end-start)/Math.max(.6,span-1.35),1,1.9),begin=span-(end-start)/rate
      // Legs give at once; the back meets the ground, gives, and comes to rest.
      const at=Math.min(fall.seconds,.1+t*1.05+.05*smooth(clamp(t/.3)))
      if(!this.landed&&at>=this.ground){this.landed=true;this.bounce.speed=1;this.pitch.speed+=3.4;this.twist.speed*=.3}
      this.lying=t>1.25&&t<begin?begin-t:0
      // Then the limbs go slack: the recorded rise opens with the man lying at rest.
      if(t<begin&&at>this.ground+.3&&begin-t>.1)return {id,at:start,fade:.75}
      return t<begin&&this.clip!==id?{id:'fallback',at,fade:.1}:{id,at:Math.min(end,start+(t-begin)*rate),fade:.38}
    }
    if(p?.action==='dodge'){
      const id=this.rounds%2?'dodge':'duck',c=this.get(id)
      return {id,at:Math.min(c.seconds,id==='duck'?.17+p.phase*.85:.3+p.phase*.95),fade:.08}
    }
    if(p?.action==='guard'&&(!input.foe||p.parry))return {id:'block',at:Math.min(.68,.28+this.clock*2.4)+.03*Math.sin(this.clock*2.3),fade:.12}
    const pace=input.pace??0
    if(pace<-1&&this.set.clips.has('stagger')){
      const c=this.get('stagger'),natural=Math.abs(c.travel*this.part.hip/stature)/c.seconds
      if(this.clip!=='stagger')this.at=.1
      return {id:'stagger',at:(this.at+dt*clamp(-pace/natural,.8,1.9))%c.seconds,fade:.08}
    }
    if(Math.abs(pace)>.12){
      const id=pace>0?'advance':'retreat',c=this.get(id),natural=Math.abs(c.travel*this.part.hip/stature)/c.seconds
      if(this.clip!==id)this.at=0
      return {id,at:(this.at+dt*clamp(Math.abs(pace)/Math.max(.1,natural),.5,2.4))%c.seconds,fade:.16}
    }
    const c=this.get('guard')
    return {id:'guard',at:this.clip==='guard'?(this.at+dt)%c.seconds:(v*.83)%c.seconds,fade:p?.action==='hit'?.1:.24}
  }
  private struck(p:EncounterPose,foe:boolean){
    // Blows to the hero are counted smaller, for the balance of the fight only.
    // A fist to the jaw rocks the whole upper body of whoever takes it; the rear hand more than the jab.
    this.rocked=!foe||p.blow||p.bodyHook?0:p.recoil===-1?1.25:.95
    // The blow that ends it throws the head and chest furthest.
    const last=p.action==='down';if(last&&this.rocked)this.rocked=1.45
    const force=this.rocked?this.rocked:foe?clamp((p.blow?.damage??14)/22,.55,1.3):clamp((p.blow?.damage??9)/11,.75,1.5),turn=p.recoil??(this.rounds%2?1:-1)
    // A blow to the belt folds the body over it; one to the head snaps it back.
    const low=p.bodyHook||(p.blow?.damage??0)===22
    this.pitch.speed+=(low?13:-15)*force
    this.twist.speed+=turn*(low?5:14)*force
    this.back.speed-=(low?3.4:2)*force
    // Whoever takes a shoe in the belt holds on to it: no arms in the air.
    const shoe=low&&!last
    this.loose.speed+=(foe?21:16)*force*(shoe?.25:1)
    if(shoe){this.winded=.06;this.gut=p.bodyHook?.7:1}
    // The picture stops on the contact: show the blow already going in.
    for(const [g,stiff,damp] of [[this.pitch,11,.5],[this.twist,11,.55],[this.back,8,.7],[this.loose,9,.95]] as const)g.step(last?.07:.045,stiff,damp)
  }
  /** Seconds since a kick took the wind out of the body, 0 when it has it back. */
  private winded=0
  /** How far through the flight of a jump, 0 on the ground. */
  private air=0
  /** Seconds left to lie still, and how far the legs have slid out straight since. */
  private lying=0
  private slack=0
  /** A fist there does less than a shoe. */
  private gut=1
  /** How far somebody is bent over a kick in the belt, 0 to 1. */
  get bent(){const t=this.winded;return t?this.gut*smooth(clamp(t/.15))*(1-smooth(clamp((t-.4)/.56))):0}
  /** Weight of the last fist to the head, 0 after any other blow. */
  private rocked=0
  /** The recorded quick retreat ducks forward. Nobody ducks into a fist: straighten it. */
  private upright=0
  private read(c:ActionClip,at:number){
    const {data,body}=this.set,size=3+body*4,k=clamp(at/c.seconds)*(c.frames-1)
    const a=Math.min(c.frames-1,Math.floor(k)),b=Math.min(c.frames-1,a+1),t=k-a,A=c.at+a*size,B=c.at+b*size
    const h=(n:number)=>mix(data[A+n],data[B+n],t)/10000
    this.hips.set(h(0),h(1),h(2))
    if(c.id==='advance'||c.id==='retreat'||c.id==='stagger')this.hips.z-=data[c.at+2]/10000+c.travel/(this.part.hip/stature)*k/(c.frames-1)
    for(let j=0;j<body;j++){
      const i=A+3+j*4,n=B+3+j*4
      const s=data[i]*data[n]+data[i+1]*data[n+1]+data[i+2]*data[n+2]+data[i+3]*data[n+3]<0?-1:1
      this.rotation[j].set(mix(data[i],data[n]*s,t),mix(data[i+1],data[n+1]*s,t),mix(data[i+2],data[n+2]*s,t),mix(data[i+3],data[n+3]*s,t)).normalize()
    }
  }
  /** Draw over a figure already posed by its gait. Returns the share shown. */
  apply(dt:number,input:ActionInput){
    if(input.leap){this.flown=input.leap.speed;this.landing=landingTime;this.aloft=input.leap.phase<0?0:this.aloft+dt}
    else if(this.landing>0)this.landing=this.clip==='leap'&&this.flown<.6&&!input.pose&&!input.moving?this.landing-dt:0
    const wanted=!!(input.pose&&input.pose.action!=='talk')||!!input.alert||!!input.leap||this.landing>0
    const rate=wanted?input.leap?18:input.pose?.action==='down'||input.pose?.action==='hit'?16:13:5.5
    this.weight=clamp(this.weight+(wanted?1:-1)*dt*rate)
    // The run comes back before the shoe is down: he lands in his stride.
    if(input.leap&&this.clip==='leap_run')this.weight=Math.min(this.weight,1-.9*smooth(clamp((input.leap.phase-.66)/.34)))
    if(!this.weight&&!wanted){this.clip='';this.last=undefined;this.lunge=this.side=0;this.swing.fill(0);return 0}
    this.drive=0
    const next=wanted?this.choose(input,dt):{id:this.clip||'guard',at:this.at,fade:.2}
    if(next.id!==this.clip||next.at<this.at-.05&&next.id!=='block'){
      if(this.clip&&this.weight>.02){
        for(let i=0;i<this.rotation.length;i++)this.from[i].copy(this.rotation[i])
        this.fromHips.copy(this.hips);this.fade=this.fadeTime=next.fade
      }else this.fade=0
    }
    this.clip=next.id;this.at=next.at
    this.read(this.get(next.id),next.at)
    this.beat+=dt
    if(next.id==='guard'||next.id==='advance'||next.id==='retreat')this.cover()
    else if(next.id==='dodge'||next.id==='duck')this.cover(.8)
    this.fade=Math.max(0,this.fade-dt)
    if(this.fade>0){
      const w=smooth(this.fade/this.fadeTime)
      for(let i=0;i<this.rotation.length;i++)this.rotation[i].slerp(this.from[i],w)
      this.hips.lerp(this.fromHips,w)
    }
    this.pitch.step(dt,11,.5);this.twist.step(dt,11,.55);this.back.step(dt,8,.7);this.loose.step(dt,9,.95);this.bounce.step(dt,13,.32)
    this.upright+=((this.rocked&&this.clip==='stagger'?.55*this.rocked:0)-this.upright)*(1-Math.exp(-dt*22))
    if(this.winded)this.winded=this.winded>.96||input.pose?.action==='down'?0:this.winded+dt
    if(input.pose?.action!=='down')this.lying=0
    this.air=input.leap?Math.max(0,input.leap.phase):0
    this.slack=clamp(this.slack+(this.lying>.55?dt/.8:-dt/.45))
    this.fling()
    if(input.leap&&this.tuck>0&&this.clip.startsWith('leap'))this.fold(input.leap.phase)
    this.throwArms(input,dt)
    this.spring(input)
    this.write()
    return this.weight
  }
  /** Knees come up under the body at the top of a jump, as deep as they bent for the take-off. */
  private fold(phase:number){
    const {data,body}=this.set,c=this.get('leap'),at=c.at+Math.round(this.deepest/c.seconds*(c.frames-1))*(3+body*4)+3
    // From a run one knee leads and the other leg trails: fold the two alike and he sits in the air.
    const [left,right]=this.clip==='leap_run'?[.22,.7] as const:[1,.72] as const
    for(const [i,j] of this.legs.entries())if(j>=0)
      this.rotation[j].slerp(q.set(data[at+j*4],data[at+j*4+1],data[at+j*4+2],data[at+j*4+3]).normalize(),this.tuck*(i<3?left:right))
    // Nobody hangs in the air like over a hurdle: past the top the front leg reaches for the ground.
    if(this.clip==='leap_run'&&this.legs[0]!>=0){const at=c.at+3,o=smooth(clamp((phase-.3)/.5))*.7;for(const j of this.legs.slice(0,2))if(j>=0)this.rotation[j].slerp(q.set(data[at+j*4],data[at+j*4+1],data[at+j*4+2],data[at+j*4+3]).normalize(),o)}
  }
  /** The man on the recording hops with his hands at his sides and lands on a mat.
   * Anyone who means to get off the ground swings both arms back as they sink and
   * throws them up; coming down, they spread, drop, and the knees take the weight. */
  private throwArms(input:ActionInput,dt:number){
    const to=[0,0,0],t=input.leap?.phase??0
    if(input.leap&&t<0){to[0]=-1.05*smooth(clamp((1+t)*2))+.95*smooth(clamp((t+.4)/.4));to[1]=.2+.5*smooth(clamp((t+.4)/.4))}
    else if(input.leap&&this.clip==='leap'){
      const up=smooth(clamp(t/.16)),down=smooth(clamp((t-.3)/.6))
      to[0]=-.1+.6*up-.75*down;to[1]=.7+.3*up-.6*down;to[2]=.3*up+.3*down
    }else if(this.landing>0&&this.clip==='leap'){
      const u=landingTime-this.landing,hard=clamp(this.aloft/.34),sink=smooth(clamp(u/.1)),rise=smooth(clamp((u-.13)/(landingTime-.15)))
      to[0]=(.05-.6*sink)*(1-rise)*hard;to[1]=(.6-.25*sink)*(1-rise)*hard;to[2]=.4*(1-rise)*hard
      const w=(.3+.62*sink-.92*rise)*hard,{data,body}=this.set,c=this.get('leap'),at=c.at+Math.round(this.deepest/c.seconds*(c.frames-1))*(3+body*4)
      if(w>0){
        this.hips.y=mix(this.hips.y,data[at+1]/10000,w)
        for(let j=0;j<body;j++)if(!this.arms.includes(j)){const i=at+3+j*4;this.rotation[j].slerp(q.set(data[i],data[i+1],data[i+2],data[i+3]).normalize(),w)}
      }
    }
    const k=1-Math.exp(-dt*34);for(let i=0;i<3;i++)this.swing[i]!+=(to[i]!-this.swing[i]!)*k
  }
  /** Hips below the recorded ones over planted shoes, and each shoe drawn up under the body, metres. */
  private sink=0
  private readonly raise:[number,number]=[0,0]
  /** The recorded hop is a low one on a mat. From this height the knees load deeper,
   * come up and reach down again in the air, and take the landing at once. */
  private spring(input:ActionInput){
    this.sink=this.raise[0]=this.raise[1]=0
    if(this.clip!=='leap')return
    const t=input.leap?.phase
    if(t===undefined){
      const u=landingTime-this.landing,hard=clamp(this.aloft/.34)
      if(this.landing>0)this.sink=.2*hard*(u<.1?Math.sin(Math.PI/2*u/.1):(1-smooth(clamp((u-.1)/(landingTime-.1)))))
    }else if(t<0)this.sink=.07*Math.sin(Math.PI*clamp(1+t))
    else{
      // Highest just past the top, and a little bend left to land on.
      const up=Math.sin(Math.PI*clamp(t*.94))**1.5
      this.raise[0]=.17*up;this.raise[1]=.11*up
    }
  }
  /** The boxer on the recording holds the lead arm out half a metre, which reads
   * as a blow stuck in the air. The hook sets off from fists held by the jaw:
   * take the arms from there, and the bounce from the recorded guard. */
  private cover(only=0){
    const {data,body}=this.set,c=this.get('guard'),k=this.beat%c.seconds/c.seconds*(c.frames-1),f=Math.floor(k),n=Math.min(c.frames-1,f+1)
    const size=3+body*4,A=c.at+f*size+3,B=c.at+n*size+3,rest=c.at+3,tight=this.get('hook').at+3
    const read=(out:Quaternion,i:number)=>out.set(data[i],data[i+1],data[i+2],data[i+3]).normalize()
    for(const j of this.arms)if(j>=0){
      // Slipping a fist, the recording leaves a hand out there; the head needs it.
      if(only){this.rotation[j].slerp(read(q,tight+j*4),only);continue}
      const i=j*4,now=read(this.rotation[j],A+i).slerp(read(q,B+i),k-f)
      now.premultiply(read(q,rest+i).invert()).premultiply(read(q,tight+i))
    }
  }
  /** Runs on through every step, so that the fists do not start over. */
  private beat=0
  /** The arms go where a falling man's went, and come back to the guard. */
  private fling(){
    const w=clamp(this.loose.value)
    if(w<.01||this.clip==='fallback'||this.clip.startsWith('rise'))return
    const {data,body}=this.set,c=this.get('fallback'),at=c.at+Math.round(.3/c.seconds*(c.frames-1))*(3+body*4)+3
    for(const j of this.arms)if(j>=0)this.rotation[j].slerp(q.set(data[at+j*4],data[at+j*4+1],data[at+j*4+2],data[at+j*4+3]).normalize(),w*.8)
  }
  private write(){
    const {bones,into,out,hip}=this.part,w=smooth(this.weight),k=hip/stature
    const place=this.place.copy(this.hips).multiplyScalar(k)
    place.z+=this.lunge+this.back.value;place.x+=this.side
    place.y-=Math.abs(this.back.value)*.22
    // Only ever up off the ground, never into it.
    if(this.clip==='fallback')place.y+=Math.max(0,this.bounce.value)*.75
    place.z+=this.drive*(this.driveKick?.02:.05)
    // The man on the recording was pulled off a rug and sits down upright. Whoever is struck
    // senseless loses the knees, goes over backwards from the hips, and lands on the shoulders.
    const limp=this.clip==='fallback'&&this.at<this.ground?Math.sin(Math.PI*clamp(this.at/this.ground))*w:0
    const topple=this.clip==='fallback'?toppled(this.at)*w:0
    const doubled=this.bent*w
    const stride=this.clip==='leap_run'
    const turn=this.drive*this.driveSide*.26,lean=this.drive*(this.driveKick?-.13:.12)
    bones[0].position.lerp(place,w)
    for(let i=0;i<this.rotation.length;i++){
      q.copy(into[i]).multiply(this.rotation[i]).multiply(out[i])
      const s=this.spine.indexOf(i)
      if(s>=0&&(this.pitch.value||this.twist.value||this.upright)){
        const pitch=this.pitch.value-this.upright,low=pitch>0
        q.multiply(e.setFromAxisAngle(x,pitch*(low?[.32,.3,.24,.05,.1]:this.rocked?[.2,.24,.26,.2,.26]:[.1,.13,.2,.3,.42])[s]))
        q.multiply(e.setFromAxisAngle(y,this.twist.value*[.12,.16,.2,.22,.36][s]))
      }
      if(this.drive){
        // Shoulders and waist turn into the blow. Eyes and both fists stay on the target.
        if(s>=0)q.multiply(e.setFromAxisAngle(y,turn*[.3,.35,.35,-.45,-.5][s])).multiply(e.setFromAxisAngle(x,lean*[.35,.35,.3,-.3,-.35][s]))
        else if(i===this.arms[0]||i===this.arms[3])q.premultiply(e.setFromAxisAngle(y,-turn)).premultiply(e.setFromAxisAngle(x,-lean))
      }
      if(topple){
        if(i===0)q.premultiply(e.setFromAxisAngle(x,-topple))
        // The thighs trail behind the hips instead of rising with them.
        else if(i===this.legs[0]||i===this.legs[3])q.premultiply(turned.copy(bones[0]!.quaternion).invert().multiply(e.setFromAxisAngle(x,topple*(i===this.legs[0]?.95:1))).multiply(bones[0]!.quaternion))
        else if(s>=0)q.multiply(e.setFromAxisAngle(x,topple*[-.12,-.14,-.1,.1,.2][s]))
      }
      if(doubled&&s>=0)q.multiply(e.setFromAxisAngle(x,doubled*[.34,.3,.24,.08,-.06][s]))
      // Chest over the knees, or whoever sinks this far sits down backwards.
      if(s>=0&&s<3&&this.sink+this.raise[0]>.002)q.multiply(e.setFromAxisAngle(x,(this.sink*1.5+this.raise[0]*.8)*[.4,.35,.25][s]))
      // The recording throws both arms out over a sandpit. Over a street they keep running.
      if(stride&&s>=0&&s<3)q.multiply(e.setFromAxisAngle(x,[.13,.11,.08][s]))
      bones[i].quaternion.slerp(q,stride&&this.arms.includes(i)?w*.12:w)
    }
    if(Math.abs(this.swing[0]!)+this.swing[1]!>.01)for(const [n,lower] of [[0,false],[1,true],[3,false],[4,true]] as const){
      // Turned about the line through the shoulders, whatever way the bone itself points.
      const bone=bones[this.arms[n]!];if(!bone)continue
      e.identity();for(let o=bone.parent;o&&o!==bones[0]!.parent;o=o.parent)e.premultiply(o.quaternion)
      q.setFromAxisAngle(x,-this.swing[lower?1:0]!*w*(n<3?1:this.swing[0]!>0?.78:.92))
      if(!lower)q.premultiply(turned.setFromAxisAngle(z,(n<3?1:-1)*this.swing[2]!*w))
      bone.quaternion.premultiply(e).premultiply(q).premultiply(e.invert())
    }
    if(doubled>.01)buckle(bones,doubled*.05*k,[0,0],belt.set(0,0,-.02*doubled*k))
    if(limp>.01)buckle(bones,limp*.17*k,[limp*.09*k,0])
    if(this.sink+this.raise[0]>.002)buckle(bones,this.sink*w*k,[this.raise[0]*w*k,this.raise[1]*w*k])
    // Off one foot and on to the other: the leg that pushed trails behind, the other reaches out ahead.
    if(stride&&this.air>0&&this.air<1){
      const open=Math.sin(Math.PI*clamp(this.air*1.02))**.6*w,left=ankleOf(bones,0,belt).z,front=left>ankleOf(bones,1,belt).z?0:1
      const late=smooth(clamp((this.air-.45)/.5))
      reachFoot(bones,1-front,belt.set(0,(.16-.05*late)*open*k,(-.3+.12*late)*open*k))
      reachFoot(bones,front,belt.set(0,-.03*late*open*k,(.06+.1*late)*open*k))
    }
    // Knees do not stay up by themselves on somebody out cold: one leg slides out, the other follows half way.
    if(this.slack>.005)for(const i of [0,1]){
      ankleOf(bones,i,belt);const a=bones[this.legs[i*3]!],l=bones[this.legs[i*3+1]!],o=bones[this.legs[i*3+2]!]
      if(!a||!l||!o)continue
      const hipAt=sag.copy(a.position).applyQuaternion(bones[0]!.quaternion).add(bones[0]!.position),long=(l.position.length()+o.position.length())*(i?.97:.86)
      const ax=belt.x-hipAt.x,az=belt.z-hipAt.z,d=Math.hypot(ax,az)||1,low=.07*k,flat=Math.sqrt(Math.max(.01,long*long-(hipAt.y-low)**2)),s=smooth(this.slack)*w
      reachFoot(bones,i,belt.set((ax/d*flat-ax)*s,(low-belt.y)*s,(az/d*flat-az)*s))
    }
    const down=this.clip==='fallback'||this.clip.startsWith('rise')||this.clip.startsWith('leap')
    for(const c of this.curl)c.bone.quaternion.copy(c.rest).slerp(c.turn,down?w*.35:w)
  }
  private readonly place=new Vector3()
}
