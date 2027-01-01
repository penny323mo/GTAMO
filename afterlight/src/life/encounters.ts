import {createCounterAim} from '../actors/counter-aim.ts'
import {kickBarrier,kickPlan} from '../actors/kick-contact.ts'
import {replyContact,setReplyPose} from '../actors/reply-contact.ts'
import {DuelTurns} from './duel-turns.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import type {Resident} from './traffic.ts'
import {advance,moves,pose,sample,start,type EncounterPose,type Motion,type MoveName} from './encounters-pose.ts'
/** What a meal does for a while: heavier blows, or a thicker skin. */
export type Meal={heals:number;power?:number;armour?:number;ticks:number}
export type {EncounterPose,EncounterAction,EncounterStage} from './encounters-pose.ts'

type Player=Vec3&{yaw:number;speed?:number}
type Person=Pick<Resident,'id'|'x'|'y'|'z'|'yaw'|'variant'|'visible'|'activity'>&Partial<Pick<Resident,'browseRemaining'>>&{tough?:boolean}
export type EncounterInput={talk?:boolean;punch?:boolean;kick?:boolean;dodge?:boolean;counter?:boolean;guard?:boolean;yaw?:number;attackYaw?:number;opening?:{who:Person;yaw:number};stance?:Person;follow?:{who:Person;yaw:number}}
export type EncounterImpact=Vec3&{id:number;item:string;kind:'bin'|'crate'|'can';speed:number;impulse:number}
export type EncounterOptions={
  /** Extra reach that a committed step will cover before the blow lands. */
  stepIn?:number
  /** Ticks on the ground, for a resident and for the player. */
  downTicks?:number;heroDownTicks?:number;
  /** Turn a neutral blow to someone beside or behind when nobody is ahead. */
  /** Rivals mix jabs, quick pairs and heavy kicks. */
  /** Ticks a beaten person lies still before getting up, once the fight is over. */layTicks?:number;
  /** Beaten people wait on the ground for the fight to end. */stayDown?:boolean;styles?:boolean;/** Ticks a light blow waits drawn back, for thumbs on glass. */warning?:number;spacing?:number;replyDamage?:number;allRound?:boolean;extendedRise?:boolean;physics:Pick<Physics,'sight'>;kickScale?:()=>number;notice?:(text:string)=>void;onDamage?:(hit:DamageImpact)=>void}
type HitKind='strike'|'kick'|'counter'|'throw'
// An actual health transition. The HUD persists a single target, and
/** Flat on the back with the hands down, before the recording stirs again. */
const lying=46
// impactFrame also includes successful blocks. Neither is a damage event.
export type DamageImpact={
 id:number;kind:HitKind|'reply';amount:number;down:boolean;toHero:boolean;offhand:boolean;bodyHook:boolean
 x:number;y:number;z:number;dx:number;dz:number;point?:Vec3&{item?:string}
}
type Feedback={id:number;kind:HitKind;damage:number;down:boolean;chain:number;frames:number}
export type EncounterHUD={
  impact?:Feedback
  hp:number;maxHp:number;/** Seconds for which the last meal still tells. */full?:number;hint:string;dialogue:string;targetId?:number;targetHp?:number
  hostiles:number;canCounter:boolean;locked:boolean
}
const button={talk:1,punch:2,kick:4,dodge:8,counter:16,guard:32}
type ResidentState={
  /** Ticks spent flat on the ground with nobody fighting. */laid?:number
  rise?:{view:EncounterPose;tick:number;rate:number}
  blow?:EncounterPose['blow']
  who:Person;hp:number;hostile:boolean;hurt:number;stun:number;quiet:number;yaw:number;apart:number;wait:number;reply?:Motion;recoil?:1|-1;bodyHook?:boolean
  /** Ticks left with the arms up against a blow seen coming. */
  parry?:number
  /** Attacks made so far, which picks the next kind. */
  thrown?:number
}
const health=60,missed='距離唔啱，今次打空咗。'
const lines=[
  ['行到教業嗰邊，過馬路小心啲呀。','沿住羅馬街直行，街尾就係冼星海大馬路。'],
  ['你都係嚟等人？我約咗朋友去睇展覽。','一陣過埋對面，先去文化中心行個圈。'],
  ['頭先落咗陣雨，塊磚仲有啲跣。','慢慢行啦，唔使咁趕。'],
  ['想影相？樹蔭底下望出去幾靚㗎。','等架車過咗先影，安全啲。'],
  ['呢頭晏晝幾熱鬧，踩單車都要讓下人。','我去搵啲嘢食，遲啲見啦。'],
] as const
function available(n:Person){
  return n.visible!==false&&n.activity!=='board'&&n.activity!=='cross'&&Number.isSafeInteger(n.id)&&Number.isFinite(n.x+n.y+n.z)
}
const distance=(p:Vec3,n:Vec3)=>Math.hypot(n.x-p.x,n.z-p.z)
const bearing=(p:Vec3,n:Vec3)=>Math.atan2(n.x-p.x,n.z-p.z)
class Encounters{
  readonly turns=new DuelTurns()
  impactFrame=false
  readonly hud:EncounterHUD={hp:100,maxHp:100,hint:'',dialogue:'',hostiles:0,canCounter:false,locked:false}
  playerPose?:EncounterPose
  private readonly counterAim=createCounterAim()
  private readonly sight:EncounterOptions['physics']
  private readonly notice?:EncounterOptions['notice']
  private readonly poses=new Map<number,EncounterPose>()
  private chat?:{who:Person;line:number;age:number}
  private readonly others=new Map<number,ResidentState>()
  private readonly impacts=new Map<number,EncounterImpact>()
  readonly onHit=(hit:EncounterImpact)=>{
    if(!Number.isFinite(hit.id+hit.x+hit.y+hit.z+hit.impulse+hit.speed)||
      hit.speed<1.27||hit.impulse<=0)return
    const old=this.impacts.get(hit.id)
    if((old&&hit.impulse>old.impulse)||(!old&&this.impacts.size<32))this.impacts.set(hit.id,{...hit})
  }
  private move?:Motion
  private approach?:{move:Motion;who:Person;anchor:Vec3}
  private stoppedKick?:{move:Motion;room:number}
  // One edge, tied to the actual resident. A later recovery input
  // can supersede a tap made just as the fist landed.
  private buffered?:{key:number;who:Person;early:boolean;aim?:{yaw:number;target?:Person}}
  private last?:{who:Person;left:number;chain:number;fists:number;offhand:boolean;directed:boolean}
  private victim?:Person
  private focus?:Person
  private quiet=0
  /** Strength still to come from something eaten. */
  private meal=0
  private bite=0
  private full=0
  private power=1
  private armour=1
  feed(m:Meal){this.meal=Math.min(this.hud.maxHp-this.hud.hp,this.meal+m.heals);this.full=m.ticks;this.power=m.power??1;this.armour=m.armour??1;this.hud.full=Math.ceil(m.ticks/60)}
  private softened(damage:number){return Math.round(damage*(this.full?this.armour:1))}
  private grace=0
  private counter?:{who:Person;left:number}
  private time=0
  private pressed=0
  private pending=0
  private pendingAim?:Pick<EncounterInput,'attackYaw'|'opening'>
  private guardLatch=false
  private message=''
  private messageTicks=0
  private readonly kickScale:()=>number
  private readonly extendedRise:boolean
  private readonly stepIn:number
  readonly allRound:boolean
  private readonly replyDamage:number
  private readonly warning:number
  /** Ticks between the starts of two rivals' blows: a group takes turns, so
   * each one can be read and answered. */
  private readonly spacing:number
  private readonly styles:boolean
  private beat=0
  private readonly stayDown:boolean
  private readonly layTicks:number
  private fighting(){for(const q of this.others.values())if(q.hostile&&q.hp>0)return true;return false}
  readonly downTicks:number
  readonly heroDownTicks:number
  private readonly damage?:EncounterOptions['onDamage']
  constructor({physics,notice,kickScale,onDamage,extendedRise,stepIn=0,downTicks=170,heroDownTicks=114,allRound=false,spacing=0,styles=false,stayDown=false,layTicks=0,warning=0,replyDamage=moves.reply[4]}:EncounterOptions){
    this.warning=warning;this.layTicks=layTicks
    this.spacing=spacing;this.styles=styles;this.stayDown=stayDown
    this.replyDamage=replyDamage
    this.allRound=allRound
    this.stepIn=stepIn;this.downTicks=downTicks;this.heroDownTicks=heroDownTicks
    this.extendedRise=!!extendedRise
    this.damage=onDamage
    this.sight=physics;this.notice=notice;this.kickScale=kickScale??(()=>1)
  }
  clear(a:Vec3,b:Vec3,h=1.17){
    if(Math.abs(a.y-b.y)>.76)return false
    const p={x:a.x,y:a.y+h,z:a.z},q={x:b.x,y:b.y+h,z:b.z}
    return this.sight.sight(p,q)+.004>=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
  }
  private get busy(){
    for(const q of this.others.values())if(q.hostile||q.hurt<q.stun)return true
    return false
  }
  nearest(player:Player,people:readonly Person[],opening?:{yaw:number;kick:boolean}){
    if(this.busy||this.move)return
    const reach=opening?Math.max(2.22,1.38+this.stepIn):2.22
    let best:Person|undefined,d=this.allRound?Infinity:reach
    for(const p of people){
      if(!available(p)||this.others.get(p.id)?.hp===0)continue
      let r=distance(p,player)
      if(r>reach)continue
      const aside=opening&&(p.x-player.x)*Math.sin(opening.yaw)+(p.z-player.z)*Math.cos(opening.yaw)<=.12*r
      if(aside&&!this.allRound)continue
      if(aside)r+=reach
      if(r>d||r===d&&best&&p.id>best.id||!this.clear(player,p))continue
      if(opening){
        if(r<.08||!this.validTarget(player,p,opening.kick?'kick':'strike',bearing(player,p),this.stepIn))continue
      }
      best=p;d=r
    }
    return best
  }
  npcPose(id:number){return this.poses.get(id)}
  // Traffic, targeting and throw assistance still release on the original
  // tick. Only a stationary model may finish the take after that release.
  npcDrawPose(who:Person){
    const q=this.others.get(who.id)
    if(q&&q.who!==who)return
    return q?.rise?.view??this.poses.get(who.id)
  }
  get directedYaw(){return this.move?.directed?this.turns.hero:undefined}
  // Retain landed punches and stick-directed kick combinations only.
  // Never carry a missed swing, a recycled street slot or an old hit marker.
  recoveryBearing(n:Person){
    if((this.move?.name==='strike'||this.move?.name==='kick'&&this.last?.directed)&&
       this.move.landed&&this.focus===n&&this.last?.who===n&&
       this.playerPose?.stage==='recovery')return this.move.contact?.yaw
  }
  /** Set by the street: how fast a rival is stepping toward the player. */
  paceOf:(id:number)=>number|undefined=()=>undefined
  holds(id:number){return this.poses.has(id)}
  private say(text:string,frames=70){
    this.message=text;this.messageTicks=frames;this.notice?.(text)
  }
  private talk(p:Player,people:readonly Person[],toggle:boolean){
    if(this.chat){
      const q=this.chat.who
      if(++this.chat.age>=480||!people.includes(q)||!available(q)||distance(p,q)>2.56||!this.clear(p,q)){
        this.chat=undefined
      }
    }
    if(toggle){
      if(this.chat){
        this.chat.age=0
        if(++this.chat.line>=2)this.chat=undefined
      }else{
        const who=this.nearest(p,people)
        if(who)this.chat={who,line:0,age:0}
        else this.say('行近街坊先可以傾偈。')
      }
    }
    if(!this.chat)return
    const {who,line,age}=this.chat
    this.hud.dialogue=lines[Math.abs(who.id)%lines.length][line]
    this.hud.targetId=who.id;this.hud.targetHp=this.others.get(who.id)?.hp??health
    this.playerPose=pose('talk',bearing(p,who),age%96,0,96,0)
    this.poses.set(who.id,pose('talk',bearing(who,p),age%96,0,96,0))
  }
  private inLine(p:Player,n:Person,name:MoveName,yaw:number,d:number){
    return (d<.08||
      (n.x-p.x)*Math.sin(yaw)+(n.z-p.z)*Math.cos(yaw)>=.52*d)&&this.clear(p,n,name==='kick'?.87:1.17)
  }
  /** Who the committed blow is for, while there is still time to step. */
  get closing(){
    const m=this.move
    return m&&!m.landed&&this.focus&&(m.name==='strike'||m.name==='kick'||m.name==='counter')&&m.age<=moves[m.name][0]+moves[m.name][1]?
      {who:this.focus,kick:m.name==='kick',low:!!m.bodyHook}:undefined
  }
  /** Residents standing up to the player, with room to take a step. */
  *rivals(){for(const q of this.others.values())if(q.hostile&&q.hurt>=q.stun&&!q.reply)yield q.who}
  /** Everyone fighting the player, whatever they are doing this instant. */
  *opponents(){for(const q of this.others.values())if(q.hostile&&q.hp>0)yield q.who}
  /** Whoever will land the next blow, or failing that the nearest opponent. */
  threatTo(p:{x:number;z:number},reach=2.6){
    let best:Person|undefined,score=Infinity
    for(const q of this.others.values()){
      const gap=Math.hypot(q.who.x-p.x,q.who.z-p.z)
      if(!q.hostile||gap>reach||gap<.08)continue
      const stage=q.reply&&!q.reply.landed?sample(q.reply).stage:undefined
      const s=gap+(stage==='active'?-20:stage&&stage!=='recovery'?-10-.05*q.reply!.age:0)
      if(s<score){score=s;best=q.who}
    }
    return best
  }
  *foes(){for(const q of this.others.values())if(q.hostile)yield q.who}
  /** Someone with a grudge starts the fight. Injuries carry over. */
  provoke(p:Player,n:Person){
    const old=this.others.get(n.id)
    if(old?.hostile||old?.hp===0||old&&old.hurt<old.stun||this.move?.name==='down'||!available(n)||!this.clear(n,p))return false
    this.others.set(n.id,{who:n,hp:old?.hp??health,hostile:true,hurt:99,stun:17,quiet:0,yaw:bearing(n,p),apart:0,wait:14+n.id%5*9})
    return true
  }
  private validTarget(p:Player,n:Person,name:MoveName,yaw:number,extra=0){
    if(!available(n)||this.others.get(n.id)?.hp===0)return false
    const d=distance(p,n)
    if(d>moves[name][3]+extra||!this.inLine(p,n,name,yaw,d))return false
    return name!=='kick'||kickPlan({gap:extra?Math.min(d,1.5):d,rise:n.y-p.y},this.kickScale()).reachable
  }
  private select(p:Player,people:readonly Person[],name:MoveName,yaw:number,directed=false){
    let best:Person|undefined,d=Infinity,error=Infinity
    for(const n of people){
      const r=distance(p,n)
      if(r>moves[name][3]+this.stepIn||directed&&r<.08)continue
      // In a crowd, favour a person along the chosen stick ray. A neutral
      // button still chooses the nearest eligible person as before.
      const delta=directed?1-Math.cos(bearing(p,n)-yaw):0
      if(delta>error||delta===error&&(r>d||r===d&&best&&n.id>best.id)||!this.validTarget(p,n,name,yaw,this.stepIn))continue
      best=n;d=r;error=delta
    }
    return best
  }
  approachYaw(p:Player,people:readonly Person[],yaw:number|undefined,kick:boolean){
    if(yaw===undefined||!Number.isFinite(yaw))return
    // A release offers the same ray as a held stick. The command and
    // contact checks still own the timing of any buffered follow-up.
    const move=this.move
    if(move?move.name!=='strike'&&move.name!=='kick':this.busy)return
    const n=this.select(p,people,kick?'kick':'strike',yaw,true)
    // Keep a tighter condition than the normal input cone for this brief
    // handoff. Neither a miss nor a blocked approach can steer the next move.
    if(n&&Math.cos(bearing(p,n)-yaw)>=.8)return yaw
  }
  private queue(p:Player,people:readonly Person[],key:number,who:Person,early:boolean,yaw?:number){
    // Keep the chosen person's identity (or the miss), never just an ID.
    const aim=yaw===undefined?undefined:{yaw,target:this.select(p,people,key&button.kick?'kick':'strike',yaw,true)}
    this.buffered={key,who,early,aim}
  }
  private wound(p:Player,n:Person,amount:number,kind:DamageImpact['kind'],down:boolean,point?:Vec3){
    if(!this.damage||amount<=0)return
    const toHero=kind==='reply',who=toHero?p:n,from=point??(toHero?n:p)
    const dx=who.x-from.x,dz=who.z-from.z,length=Math.hypot(dx,dz)
    this.damage({id:n.id,kind,amount,down,toHero,point,x:who.x,y:who.y,z:who.z,
      dx:length>.01?dx/length:Math.sin(from===n?n.yaw:p.yaw),
      dz:length>.01?dz/length:Math.cos(from===n?n.yaw:p.yaw),
      offhand:kind==='counter'||kind!=='throw'&&!toHero&&!!this.move?.offhand,
      bodyHook:kind==='strike'&&!!this.move?.bodyHook})
  }
  /** Killed by the last fall, until somebody has dealt with it. */
  fatal=false
  /** A hard landing. A long enough drop leaves nobody standing. */
  /** Shaken in the seat of a car that fell. False if nobody lives through it. */
  jarred(damage:number){
    if(this.hud.hp<=0||damage<1)return true
    if(damage>=this.hud.hp)return false
    this.hud.hp-=Math.round(damage);this.quiet=0;return true
  }
  landed(p:Player,damage:number){
    if(this.hud.hp<=0||damage<=0)return
    const whole=Math.round(damage),heavy=whole>=22
    this.hud.hp=Math.max(0,this.hud.hp-whole);this.quiet=0
    if(!heavy&&this.hud.hp)return
    for(const other of this.others.values())if(other.hostile&&!this.hud.hp)this.release(other)
    this.counter=undefined;this.focus=undefined;this.last=undefined;this.buffered=undefined
    this.move=start('down',p.yaw);if(this.heroDownTicks!==114)this.move.extra=this.heroDownTicks-114
    this.playerPose=sample(this.move)
    this.fatal=!this.hud.hp
    this.say(this.hud.hp?'跌得好重，起返身先。':'由高處跌落，重傷！',114)
  }
  private hurt(p:Player,n:Person,damage:number,kind:HitKind,point?:Vec3){
    const old=this.others.get(n.id)
    if(old?.hp===0)return
    if(this.full&&kind!=='throw')damage=Math.round(damage*this.power)
    // He reads one blow over and over; a change of blow finds him open.
    const open=!!n.tough&&this.allRound&&(kind==='kick'||kind==='strike')&&this.habit.fresh
    if(n.tough&&this.allRound){damage=Math.round(damage*(open?.5:.34));this.taken++}
    const hp=Math.max(0,(old?.hp??health)-damage)
    // The last swing missed; this one did not.
    if(this.message===missed)this.messageTicks=0
    const state:ResidentState={who:n,hp,hostile:hp>0&&distance(p,n)<=4.8,hurt:0,stun:open?24:damage>=22?24:17,
      quiet:0,yaw:bearing(n,p),apart:0,wait:0,
      bodyHook:kind==='strike'&&this.move?.bodyHook,
      recoil:kind==='throw'?undefined:kind==='counter'||this.move?.offhand?-1:1}
    if(hp>0&&(kind==='kick'||kind==='counter'))state.blow={damage,gap:distance(n,p),yaw:state.yaw}
    this.impactFrame=true
    // A half-second tail must still leave time for the longest planted
    // route turn (five 140 ms steps). A walker or driver can leave at 170.
    if(!hp&&this.extendedRise&&n.activity==='browse'&&(n.browseRemaining??0)>=1.2)
      state.rise={view:pose('down',state.yaw,0,0,110,90),tick:0,rate:1}
    if(hp&&kind==='throw'&&old?.rise&&old.who===n)state.rise=old.rise
    this.others.set(n.id,state)
    const chain=kind!=='throw'&&this.last?.who===n?this.last.chain+1:1
    const fists=kind==='strike'?(this.last?.who===n?this.last.fists+1:1):0
    if(kind==='throw'||hp===0)this.buffered=undefined
    const directed=!!this.move?.directed||this.last?.who===n&&this.last.directed
    this.last=kind==='throw'||hp===0?undefined:{who:n,left:54,chain,fists,offhand:!!this.move?.offhand,directed}
    this.victim=n
    this.hud.impact={id:n.id,kind,chain,damage:(old?.hp??health)-hp,down:hp===0,frames:hp===0?53:38}
    this.wound(p,n,this.hud.impact.damage,kind,!hp,point)
    if(!hp)this.say('對方倒地',49)
  }
  private projectiles(p:Player,people:readonly Person[]){
    if(!this.impacts.size)return
    for(const n of people){
      const hit=this.impacts.get(n.id)
      if(!hit||!available(n)||this.others.get(n.id)?.hp===0||distance(n,hit)>.86||hit.y<n.y-.09||hit.y>n.y+1.95||!this.clear(p,n))continue
      this.chat=undefined
      this.hurt(p,n,Math.min(28,Math.round(6+.38*hit.impulse)),'throw',hit)
      if(!this.hud.impact?.down)this.say(distance(p,n)>4.8?'街坊：喂，睇住嚟掟呀！':'街坊：做咩掟我呀？')
    }
    this.impacts.clear()
  }
  private command(p:Player,people:readonly Person[],input:EncounterInput,down:number,previous?:Person){
    const attackYaw=down&(button.punch|button.kick)&&Number.isFinite(input.attackYaw)?input.attackYaw:undefined
    const yaw=attackYaw??(Number.isFinite(input.yaw)?input.yaw!:p.yaw)
    const guarding=input.guard&&!this.guardLatch
    if(this.move?.name==='guard'){
      if(!guarding)this.move=undefined
      else this.move.yaw=yaw
    }
    if(this.counter){
      const n=this.counter.who,q=this.others.get(n.id)
      // A fresh edge belongs to the frame whose prompt is on screen.
      // Validate its target first, then spend an unused counter beat.
      if(!q?.hostile||q.who!==n||!this.validTarget(p,n,'counter',yaw))this.counter=undefined
      else if(down&(button.counter|button.punch)){
        this.focus=n;this.move=start('counter',yaw,n.id)
        if(attackYaw!==undefined)this.move.directed=true
        this.counter=undefined
        return
      }else if(--this.counter.left<=0)this.counter=undefined
    }
    const current=this.move
    if(current&&current.name!=='guard'){
      if(this.buffered?.early&&(guarding||down&(button.dodge|button.counter)))this.buffered=undefined
      const key=down&(button.kick|button.punch)
      if(key&&current.landed&&(current.name==='strike'||current.name==='kick')&&
        sample(current).stage==='recovery'&&(!this.buffered||this.buffered.early)&&this.focus&&this.last?.who===this.focus)
        this.queue(p,people,key,this.focus,false,attackYaw)
      // A fist that landed is already on its way back: the other shoulder comes
      // through without waiting for the guard. Kicks have to put a foot down first.
      const [lead,bite]=moves.strike
      if(!(this.allRound&&current.name==='strike'&&current.landed&&this.buffered&&!this.buffered.early&&!guarding&&current.age>=lead+bite+6))return
      down=0
    }
    const queued=!down&&!(guarding&&this.buffered?.early)?this.buffered:undefined
    this.buffered=undefined
    if(queued&&this.last?.who===queued.who)down=queued.key
    if(down&button.counter){this.say('擋開或避過一招，再即刻反擊。');return}
    const name=down&button.dodge?'dodge':down&button.kick?'kick':down&button.punch?'strike':
      guarding&&!this.move?'guard':undefined
    if(!name)return
    this.chat=undefined;this.counter=undefined
    // A retained bearing is valid for that exact resident only. Do not
    // run nearest-target selection along it or retarget to a recycled ID.
    // Resolve the buffered action first. A kick, guard, dodge or counter
    // must always retain its own direction even on the exact expiry tick.
    const directed=queued?.aim?.yaw??attackYaw
    // A queued neutral kick may continue a directed combination. Do not
    // swivel a fresh kick or inherit a side target from neutral assistance.
    const retain=name==='strike'||name==='kick'&&queued&&this.last?.directed
    const follow=retain&&directed===undefined?(queued?{who:queued.who,
      yaw:input.follow?.who===queued.who?input.follow.yaw:yaw}:input.follow):undefined
    const opening=!queued&&directed===undefined&&!follow?input.opening:undefined
    let heading=directed??opening?.yaw??yaw
    this.focus=undefined
    if(name==='kick'||name==='strike'){
      // Do not reselect across the shoulder once the neutral opening has
      // changed the heading. A vanished resident leaves an empty swing.
      if(queued?.aim||opening){
        const n=queued?.aim?.target??opening?.who
        if(n&&people.includes(n)&&this.validTarget(p,n,name,heading,this.stepIn))this.focus=n
      }else if(!follow)this.focus=this.select(p,people,name,heading,directed!==undefined)
      else if(this.last?.who===follow.who&&people.includes(follow.who)&&this.validTarget(p,follow.who,name,follow.yaw,this.stepIn)){
        this.focus=follow.who
        heading=follow.yaw
      }
    }
    this.move=start(name,heading,this.focus?.id)
    if(directed!==undefined)this.move.directed=true
    if(name==='strike'&&!this.focus&&!follow&&!this.last&&previous&&p.speed&&p.speed>0&&Number.isFinite(p.speed)){
      const q=this.others.get(previous.id),d=distance(p,previous)
      if(q?.hostile&&q.who===previous&&d>moves.strike[3]&&d<=moves.strike[3]+p.speed*2/60){
        const {x,y,z}=q.who
        this.approach={move:this.move,who:q.who,anchor:{x,y,z}}
      }
    }
    if(this.focus&&this.last?.who===this.focus){
      if(!this.last.offhand)this.move.offhand=true
      else if(name==='strike'&&this.last.fists===2)this.move.bodyHook=true
    }
  }
  // Unlike the target check this also runs on a miss. Stop the visible
  // shoe or fist at a solid surface in the path of the strike.
  private room(p:Player,yaw:number,kick:boolean){
    const dx=Math.sin(yaw),dz=Math.cos(yaw),far=kick?1.95:1.86
    let nearest=far
    for(const side of [-.085,0,.085]){
      const x=p.x+side*dz,z=p.z-side*dx,y=p.y+(kick?.87:side?1.335:1.17)
      const hit=this.sight.sight({x,y,z},{x:x+dx*far,y,z:z+dz*far})
      if(hit<nearest)nearest=hit
    }
    return nearest<far-.004?Math.max(0,nearest):undefined
  }
  private swing(p:Player,people:readonly Person[]){
    const m=this.move
    // Only the opponent already engaged at the button edge can be carried
    // across the first two braking ticks. The player must reach both the
    // original position and the actual resident before the punch can aim.
    if(this.approach){
      const {move,who,anchor}=this.approach
      const d=distance(p,who),state=this.others.get(who.id)
      if(!m||m!==move||m.age>2||!people.includes(who)||!available(who)||
        !state?.hostile||state.who!==who||!this.inLine(p,who,'strike',m.yaw,d)||
        (this.room(p,bearing(p,who),false)??Infinity)+.004<d)this.approach=undefined
      else if(d<=moves.strike[3]&&distance(p,anchor)<=moves.strike[3]&&Math.abs(p.y-anchor.y)<=.76){
        this.focus=who;m.target=who.id;this.approach=undefined
      }
    }
    if(!m)return
    this.playerPose=sample(m)
    if(moves[m.name][4]===0)return
    const n=this.focus&&this.focus.id===m.target&&people.includes(this.focus)?this.focus:undefined
    // Adapt only the visual target. The original aim, distance, visibility
    // and contact ticks below still decide the hit and cannot follow a miss.
    const valid=!m.landed&&n&&this.validTarget(p,n,m.name,m.yaw)
    const aim=valid?bearing(p,n):m.landed&&m.contact?m.contact.yaw:m.yaw
    let room=this.room(p,aim,m.name==='kick')
    if(m.name==='kick'){
      const route=valid?{gap:distance(p,n),rise:n.y-p.y,yaw:aim}:m.contact
      if(route){
        const obstacle=kickBarrier(this.sight,p,route,this.kickScale(),m.offhand?1:-1)
        if(obstacle<(room??Infinity))room=obstacle
        if(room!==undefined&&room+.004<route.gap){
          this.stoppedKick={move:m,room:Math.min(room,this.stoppedKick?.move===m?this.stoppedKick.room:Infinity)}
          m.contact=undefined
        }
      }
      // Once interrupted, never jump back to full extension for this kick.
      if(this.stoppedKick?.move===m)room=this.stoppedKick.room
    }
    const eligible=valid&&this.stoppedKick?.move!==m&&(room===undefined||room+.004>=distance(p,n))
    if(room!==undefined)this.playerPose.obstacle=room
    if(!eligible&&!m.landed)m.contact=undefined
    if(eligible&&distance(p,n)>.08&&this.playerPose.stage!=='recovery'){
      m.contact={gap:distance(p,n),rise:n.y-p.y,engaged:!!this.others.get(n.id)?.hostile,yaw:bearing(p,n)}
      if(m.bodyHook)m.contact.variant=n.variant
      if(m.name==='counter')m.contact.counterAim=this.counterAim(m,this.others.get(n.id)?.reply,n.variant,this.kickScale()??1,n.y-p.y)
    }
    if(m.contact){
      this.playerPose.contact=m.contact
      this.playerPose.yaw=m.contact.yaw
    }
    if(m.landed||this.playerPose.stage!=='active')return
    // Turning is rate-limited by DuelTurns. Wait until this simulation tick
    // can actually face a sidestepping opponent, without widening the cone.
    const aligned=!this.allRound&&!m.directed&&m.name!=='kick'||Math.cos(aim-(this.turns.hero??p.yaw))>=Math.cos(.16)
    if(eligible&&aligned){
      m.landed=true
      // A late hit gets the same first contact pose. A windup cue by
      // itself must never trigger the follow-through on a miss.
      if(m.contact)m.contact.impactPhase=this.playerPose.phase
      if((m.name==='strike'||m.name==='kick')&&this.parried(p,n,m.name))return
      if(m.name==='strike'||m.name==='kick'||m.name==='counter')this.hurt(p,n,moves[m.name][4],m.name)
    }else if(m.age===moves[m.name][0]+moves[m.name][1]-1)this.say(missed)
  }
  /** Blows the ringleader has taken without an answer. */
  private taken=0
  private habit:{kind?:'strike'|'kick';run:number;left:number;/** This blow is a change from the last. */fresh?:boolean}={run:0,left:0}
  /** An opponent who has seen the same blow several times running stops the next one
   * and answers it. A change of attack, or catching them mid-swing, gets through. */
  /** The way the hero is thrown back by a blow that was read, once. */
  stopped?:{x:number;z:number}
  private parried(p:Player,n:Person,kind:'strike'|'kick'){
    if(!this.allRound)return false
    const h=this.habit,q=this.others.get(n.id)
    h.fresh=!!h.kind&&h.kind!==kind&&h.left>0;h.run=h.kind===kind&&h.left>0?h.run+1:1;h.kind=kind;h.left=150
    // He does not stand still for a whole combination.
    const shrug=!!n.tough&&this.taken>=3
    if(!q?.hostile||q.hp===0||!shrug&&h.run<=(n.tough?2:3)||q.reply&&q.reply.age>=17)return false
    if(n.tough)this.taken=0
    q.parry=20;q.hurt=q.stun;q.reply=undefined;q.wait=n.tough?4:6
    this.stopped={x:p.x-n.x,z:p.z-n.z}
    this.last=undefined;this.buffered=undefined;this.impactFrame=true
    if(shrug&&h.run<=2)this.say('佢頂住咗！小心反擊！',50)
    else this.say(kind==='strike'?'佢睇穿咗你嘅拳，踢腿破佢！':'佢避到你嘅腳，轉用出拳！',50)
    return true
  }
  /** Thrown from a motorcycle: down on the road, hurt but never finished by the fall alone. */
  spill(p:Player,damage:number,age=16){
    this.cancel()
    this.hud.hp=Math.max(12,Math.round(this.hud.hp-damage));this.quiet=0
    this.move=start('down',p.yaw);this.move.extra=this.heroDownTicks-114
    // Already off balance on leaving the saddle.
    this.move.age=age
    this.playerPose=sample(this.move)
    this.say('炒車！',90)
  }
  private release(q:ResidentState){
    q.hostile=false;q.reply=undefined;q.hurt=Math.max(q.hurt,q.stun);q.quiet=0
  }
  private respond(p:Player){
    // Resolve simultaneous contacts by range, then stable ID, never Map insertion order.
    let contact:Person|undefined,range=Infinity,crowd=0
    if(this.spacing)for(const q of this.others.values())if(q.hostile)crowd++
    for(const q of this.others.values()){
      const n=q.who,d=distance(n,p)
      if(!q.hostile)continue
      q.apart=d>moves.reply[3]?q.apart+1:0
      if(d>4.8||q.apart>=96||!this.clear(n,p)){
        this.release(q)
        continue
      }
      if(q.parry)q.parry--
      if(q.hurt<q.stun)continue
      if(q.reply){
        if(q.reply.hold&&q.reply.age>=9)q.reply.hold--
        else q.reply=advance(q.reply)
        // The second of a pair leaves as the first comes back.
        if(q.reply?.more&&q.reply.age>=36){q.reply=start('reply',bearing(n,p));q.reply.age=9;q.reply.offbeat=true}
        if(!q.reply)q.wait=n.tough?15:39
      }else if(q.wait>0)q.wait--
      else if(d<=moves.reply[3]&&(!this.beat||crowd<2)){
        const m=q.reply=start('reply',bearing(n,p));this.beat=this.spacing
        if(this.styles){
          const list=n.tough?'jphpjh':['jjh','jp','jhj'][n.id%3],style=list[(q.thrown??0)%list.length]
          q.thrown=(q.thrown??0)+1
          if(style==='h'){m.heavy=true;m.hold=14}else if(style==='p')m.more=true
        }
        if(this.warning&&!m.hold)m.hold=this.warning
      }
      const hit=q.reply
      if(!hit||hit.landed)continue
      if(!hit.contact){
        // Stay braced for an incoming combo. If it misses, start the
        // full step from rest, never halfway through a forward lunge.
        if(this.focus===n&&(this.buffered?.key===button.punch&&this.buffered.who===n||
          this.move?.name==='strike'&&!this.move.landed&&this.move.contact))continue
        hit.age=0
      }
      const line=replyContact(this.sight,n,p,hit,this.playerPose,this.kickScale(),this.turns.other(n))
      hit.contact=line
      if(!line.ready||sample(hit).stage!=='active'||d>moves.reply[3])continue
      const dot=(p.x-n.x)*Math.sin(hit.yaw)+(p.z-n.z)*Math.cos(hit.yaw)
      if(d>.08&&dot<d*.52)continue
      hit.landed=true
      if(d<range||(d===range&&contact&&n.id<contact.id)){range=d;contact=n}
    }
    if(!contact||this.grace>0)return
    this.impactFrame=true
    const n=contact,d=range
    const front=this.playerPose?.yaw??p.yaw
    const face=(n.x-p.x)*Math.sin(front)+(n.z-p.z)*Math.cos(front)
    const block=this.playerPose?.action==='guard'&&face>=d*.32
    const dodge=this.playerPose?.action==='dodge'
    if(this.playerPose?.stage==='active'&&(block||dodge)){
      if(face>=d*.52)this.counter={who:n,left:21}
      if(this.spacing)this.beat=Math.max(this.beat,this.spacing)
      this.grace=7
      if(block&&this.others.get(n.id)?.reply?.heavy){
        // Arms stop a fist. A shin goes half way through them.
        this.counter=undefined;this.grace=25
        const before=this.hud.hp
        this.hud.hp=Math.max(1,before-this.softened(this.replyDamage*.8))
        this.wound(p,n,before-this.hud.hp,'reply',false)
        this.say('格擋食咗半腳，重腳要閃避！',50)
        return
      }
      this.say(block?'擋住咗！':'避開咗！',18)
      return
    }
    this.counter=undefined;this.focus=undefined
    this.last=undefined;this.buffered=undefined
    this.grace=25
    const before=this.hud.hp
    this.hud.hp=Math.max(0,before-this.softened(this.replyDamage*(this.others.get(n.id)?.reply?.heavy?1.8:1)))
    this.wound(p,n,before-this.hud.hp,'reply',!this.hud.hp)
    if(this.hud.hp===0){
      for(const other of this.others.values())if(other.hostile)this.release(other)
      this.move=start('down',p.yaw);if(this.heroDownTicks!==114)this.move.extra=this.heroDownTicks-114
      this.playerPose=sample(this.move)
      this.say('唞一唞，等身體回復。',114)
      return
    }
    this.move=start('hit',p.yaw)
    if(this.styles&&this.others.get(n.id)?.reply?.heavy)this.move.extra=11
    this.move.blow={damage:before-this.hud.hp,gap:d,yaw:bearing(p,n)}
    this.playerPose=sample(this.move)
    this.say(this.others.get(n.id)?.reply?.heavy?'中咗重腳！見佢起腳就閃避。':'中咗一拳，退開啲！')
  }
  private display(p:Player,people:readonly Person[]){
    const hud=this.hud
    let nearest=Infinity,warning=false,kicking=false
    hud.hostiles=0
    if(this.focus&&(!people.includes(this.focus)||!available(this.focus)||
      !this.clear(p,this.focus,this.move?.name==='kick'?.87:1.17)))this.focus=undefined
    const hit=hud.impact,victim=this.victim
    if(victim&&(!hit||!people.includes(victim)||!available(victim)||!this.clear(p,victim))){
      this.victim=undefined;hud.impact=undefined
    }
    const target=this.focus
    if(target){hud.targetId=target.id;hud.targetHp=this.others.get(target.id)?.hp??health}
    for(const q of this.others.values()){
      if(q.hp===0)this.poses.set(q.who.id,pose('down',q.yaw,q.hurt,0,110,this.downTicks-110))
      else if(q.hurt<q.stun){
        const hit=pose('hit',q.yaw,q.hurt,0,6,q.stun-6)
        if(q.hostile&&q.recoil)hit.recoil=q.recoil
        if(q.bodyHook)hit.bodyHook=true
        if(q.blow)hit.blow=q.blow
        this.poses.set(q.who.id,hit)
      }
      else if(q.reply){
        const reply=sample(q.reply)
        setReplyPose(reply,q.reply)
        this.poses.set(q.who.id,reply)
        if(reply.stage==='windup'){warning=true;kicking||=!!q.reply.heavy}
      }else if(q.hostile){
        const up=pose('guard',q.yaw,q.hurt%60,0,60,0)
        if(q.parry)up.parry=true
        this.poses.set(q.who.id,up)
      }
      if(q.rise){
        // Keep the visual clock independent of hurt, which resets on a
        // projectile. A chat can end or turn into a punch mid-transfer.
        const r=q.rise,n=q.who
        r.tick=q.hp?r.tick+r.rate:q.hurt
        if(r.tick>=200-1e-8||q.hp&&n.activity!=='browse')q.rise=undefined
        else if(r.tick){
          const action=q.hp?this.poses.get(n.id):undefined
          // Land by the end of an incoming windup. With no windup,
          // overlay the remaining step on the new action for up to 12 ticks.
          if(this.focus===n&&this.move?.age===0&&
             (this.move.name==='strike'||this.move.name==='kick'))
            r.rate=Math.max(r.rate,(200-r.tick)/moves[this.move.name][0])
          if(action)r.rate=Math.max(r.rate,(200-r.tick)/12)
          r.view=action?{...action,riseTick:r.tick}:pose('down',r.view.yaw,r.tick,0,110,90)
        }
      }
      if(!q.hostile)continue
      const d=distance(q.who,p)
      hud.hostiles++
      if(!target&&d<nearest){
        nearest=d;hud.targetId=q.who.id;hud.targetHp=q.hp
      }
    }
    if(hud.targetId===undefined&&this.victim){
      hud.targetId=this.victim.id;hud.targetHp=this.others.get(this.victim.id)?.hp
    }
    hud.locked=!!this.move&&this.move.name!=='guard'
    if(this.counter&&!this.others.get(this.counter.who.id)?.hostile)this.counter=undefined
    hud.canCounter=!!this.counter
    hud.hint=this.counter?'可以反擊，撳出拳！':this.chat?'繼續傾偈':warning?kicking?'對方起重腳，閃避！':'對方準備出拳，格擋或閃避。':
      this.messageTicks?this.message:hud.hostiles?'拉開距離可以離開':
      this.nearest(p,people)?'同街坊傾偈':''
  }
  private frame(p:Player,people:readonly Person[],input:EncounterInput,down:number){
    this.impactFrame=false
    const conversation=this.playerPose?.action==='talk'?this.playerPose.yaw:undefined
    this.poses.clear();this.playerPose=undefined
    const hud=this.hud,prior=hud.targetId===undefined?undefined:this.others.get(hud.targetId)
    // A street slot can be recycled and hit by a projectile in this very frame.
    const previous=prior?.hostile?prior.who:undefined
    hud.dialogue='';hud.targetId=undefined;hud.targetHp=undefined
    if(hud.impact&&--hud.impact.frames<=0)hud.impact=undefined
    if(this.last&&(--this.last.left<=0||!people.includes(this.last.who)||!available(this.last.who))){
      this.last=undefined;this.buffered=undefined
    }
    if(this.messageTicks>0)this.messageTicks--
    if(this.grace>0)this.grace--
    if(this.beat>0)this.beat--
    if(this.habit.left>0)this.habit.left--
    if(this.move){
      const downed=this.move.name==='down'
      this.move=advance(this.move)
      if(!this.move)this.focus=undefined
      if(downed&&!this.move){if(!hud.hp)hud.hp=40;this.grace=80}
    }
    for(const [id,q] of this.others){
      if(!people.includes(q.who)||!available(q.who)){
        this.others.delete(id)
        continue
      }
      q.hurt++
      if(q.hostile)continue
      // Whoever is beaten stays on the ground until the fight is over.
      if(q.hp===0&&this.stayDown&&q.hurt>=lying&&q.hurt<lying+2&&(this.fighting()||(q.laid=(q.laid??0)+1)<this.layTicks))q.hurt=lying
      if(q.hp===0&&q.hurt>=this.downTicks){
        q.hp=30;q.laid=0
        // They have not forgotten who did it.
        if(this.layTicks)(q.who as Person&{alarm?(from:Player,seconds:number):void}).alarm?.(p,14)
      }
      if(++q.quiet>180&&q.quiet%6===0&&q.hp>0&&++q.hp>=health)this.others.delete(id)
    }
    if(this.move?.name==='down')this.impacts.clear()
    else this.projectiles(p,people)
    this.command(p,people,input,down,previous)
    if(!this.move&&!this.busy)this.talk(p,people,!!(down&button.talk))
    this.swing(p,people)
    // The collision step decides whether the punch landed, including the
    // very first active tick. Never carry an earlier windup edge or a miss.
    if(down===button.punch&&!input.guard&&!this.buffered&&this.move?.name==='strike'&&
      this.move.landed&&sample(this.move).stage==='active'&&this.focus&&this.last?.who===this.focus)
      this.queue(p,people,button.punch,this.focus,true,input.attackYaw)
    this.respond(p)
    if(this.busy||this.move?.name==='down')this.quiet=0
    else if(++this.quiet>210&&this.quiet%6===0&&hud.hp<hud.maxHp)hud.hp++
    hud.full=Math.ceil((this.full=Math.max(0,this.full-1))/60)
    if(this.meal>0&&hud.hp>0){const k=Math.min(.5,this.meal);this.meal-=k;this.bite+=k;if(this.bite>=1){this.bite--;hud.hp=Math.min(hud.maxHp,hud.hp+1)}}
    this.display(p,people)
    const windup=this.move?.directed?moves[this.move.name][0]-this.move.age:0
    // A chat faces its partner without steering the walking root.
    if(windup>0&&conversation!==undefined)this.turns.hero=conversation
    const stance=input.stance,opponent=stance&&this.others.get(stance.id)
    const resting=stance&&opponent?.hostile&&opponent.who===stance&&!this.move?bearing(p,stance):undefined
    // Preserve the model's heading through the last loaded step. The
    // route then turns at its usual rate without extending holds().
    let facing=this.poses
    if(this.extendedRise)for(const q of this.others.values())if(q.rise&&q.hp>0){
      if(facing===this.poses)facing=new Map(this.poses)
      facing.set(q.who.id,q.rise.view)
    }
    this.turns.step(p,this.playerPose,this.focus,facing,people,windup,resting)
  }
  cancel(){
    this.impactFrame=false
    this.turns.clear()
    this.poses.clear();this.others.clear();this.impacts.clear()
    this.buffered=undefined;this.last=undefined;this.victim=undefined;this.hud.impact=undefined
    this.move=undefined;this.focus=undefined;this.approach=undefined;this.playerPose=undefined
    this.chat=undefined;this.counter=undefined;this.message=''
    // Keep held edges latched until release, including a press between two ticks.
    this.guardLatch=!!(this.pressed&button.guard)
    this.pendingAim=undefined
    this.habit={run:0,left:0}
    this.grace=this.quiet=this.messageTicks=this.time=this.pending=0
    Object.assign(this.hud,{hint:'',dialogue:'',targetId:undefined,targetHp:undefined,
      hostiles:0,canCounter:false,locked:false})
  }
  reset(){this.cancel();this.hud.hp=this.hud.maxHp}
  step(dt:number,p:Player,people:readonly Person[],input:EncounterInput={}){
    if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(p.x+p.y+p.z+p.yaw))return this.hud
    if(!input.guard)this.guardLatch=false
    const current=(input.guard?button.guard:0)|(input.talk?button.talk:0)|(input.punch?button.punch:0)|(input.kick?button.kick:0)|
      (input.dodge?button.dodge:0)|(input.counter?button.counter:0)
    const fresh=current&~this.pressed
    // Multiple input samples can feed a single 60 Hz tick. Keep the aim
    // belonging to the winning edge (kick has priority over punch).
    if(fresh&button.kick||fresh&button.punch&&!(this.pending&button.kick))
      this.pendingAim={attackYaw:input.attackYaw,opening:input.opening}
    this.pending|=fresh;this.pressed=current
    const previous=this.playerPose
    this.time+=Math.min(.25,dt)*60
    while(this.time>=1-1e-8){
      this.time-=1
      const edge=this.pending;this.pending=0
      this.frame(p,people,this.pendingAim?{...input,...this.pendingAim}:input,edge)
      this.pendingAim=undefined
    }
    // Defensive hands use the rendered facing, after DuelTurns and hit
    // interruption. Sweep only a fresh final pose, even after catch-up.
    const pose=this.playerPose
    if(pose!==previous&&(pose?.action==='guard'||pose?.action==='dodge')){
      const room=this.room(p,this.turns.hero??pose.yaw,false)
      if(room!==undefined)pose.obstacle=room
    }
    return this.hud
  }
}
export function createEncounters(options:EncounterOptions){return new Encounters(options)}
