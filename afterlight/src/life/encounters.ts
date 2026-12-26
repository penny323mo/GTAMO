import type {Physics,Vec3} from '../sim/physics.ts'
import type {Resident} from './traffic.ts'
import {advance,moves,pose,sample,start,type EncounterPose,type Motion,type MoveName} from './encounters-pose.ts'
export type {EncounterPose,EncounterAction,EncounterStage} from './encounters-pose.ts'

type Player=Vec3&{yaw:number;speed?:number}
type Person=Pick<Resident,'id'|'x'|'y'|'z'|'yaw'|'variant'|'visible'|'activity'>
export type EncounterInput={talk?:boolean;punch?:boolean;kick?:boolean;dodge?:boolean;counter?:boolean;guard?:boolean;yaw?:number}
export type EncounterImpact=Vec3&{id:number;item:string;kind:'bin'|'crate'|'can';speed:number;impulse:number}
export type EncounterOptions={physics:Pick<Physics,'sight'>;notice?:(text:string)=>void}
export type EncounterHUD={
  hp:number;maxHp:number;hint:string;dialogue:string;targetId?:number;targetHp?:number
  hostiles:number;canCounter:boolean;locked:boolean
}
const button={talk:1,punch:2,kick:4,dodge:8,counter:16,guard:32}
type ResidentState={
  who:Person;hp:number;hostile:boolean;hurt:number;stun:number;quiet:number;yaw:number;apart:number;wait:number;reply?:Motion
}
const health=60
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
  readonly hud:EncounterHUD={hp:100,maxHp:100,hint:'',dialogue:'',hostiles:0,canCounter:false,locked:false}
  playerPose?:EncounterPose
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
  private focus?:Person
  private quiet=0
  private grace=0
  private counter?:{who:Person;left:number}
  private time=0
  private pressed=0
  private pending=0
  private guardLatch=false
  private message=''
  private messageTicks=0
  constructor({physics,notice}:EncounterOptions){this.sight=physics;this.notice=notice}
  private clear(a:Vec3,b:Vec3,h=1.17){
    if(Math.abs(a.y-b.y)>.76)return false
    const p={x:a.x,y:a.y+h,z:a.z},q={x:b.x,y:b.y+h,z:b.z}
    return this.sight.sight(p,q)+.004>=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
  }
  private get busy(){
    for(const q of this.others.values())if(q.hostile||q.hurt<q.stun)return true
    return false
  }
  nearest(player:Player,people:readonly Person[]){
    if(this.busy||this.move)return
    let best:Person|undefined,d=2.22
    for(const p of people){
      if(!available(p)||this.others.get(p.id)?.hp===0)continue
      const r=distance(p,player)
      if(r>d||r===d&&best&&p.id>best.id||!this.clear(player,p))continue
      best=p;d=r
    }
    return best
  }
  npcPose(id:number){return this.poses.get(id)}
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
  private validTarget(p:Player,n:Person,name:MoveName,yaw:number){
    if(!available(n)||this.others.get(n.id)?.hp===0)return false
    const d=distance(p,n)
    return d<=moves[name][3]&&(d<.08||
      (n.x-p.x)*Math.sin(yaw)+(n.z-p.z)*Math.cos(yaw)>=.52*d)&&this.clear(p,n,name==='kick'?.87:1.17)
  }
  private select(p:Player,people:readonly Person[],name:MoveName,yaw:number){
    let best:Person|undefined,d=Infinity
    for(const n of people){
      const r=distance(p,n)
      if(r>d||r===d&&best&&n.id>best.id||!this.validTarget(p,n,name,yaw))continue
      best=n;d=r
    }
    return best
  }
  private hurt(p:Player,n:Person,damage:number){
    const old=this.others.get(n.id)
    if(old?.hp===0)return
    const hp=Math.max(0,(old?.hp??health)-damage)
    const state={who:n,hp,hostile:hp>0&&distance(p,n)<=4.8,hurt:0,stun:damage>=22?24:17,
      quiet:0,yaw:bearing(n,p),apart:0,wait:0}
    this.others.set(n.id,state)
  }
  private projectiles(p:Player,people:readonly Person[]){
    if(!this.impacts.size)return
    for(const n of people){
      const hit=this.impacts.get(n.id)
      if(!hit||!available(n)||this.others.get(n.id)?.hp===0||distance(n,hit)>.86||hit.y<n.y-.09||hit.y>n.y+1.95||!this.clear(p,n))continue
      this.chat=undefined
      this.hurt(p,n,Math.min(28,Math.round(6+.38*hit.impulse)))
      this.say(distance(p,n)>4.8?'街坊：喂，睇住嚟掟呀！':'街坊：做咩掟我呀？')
    }
    this.impacts.clear()
  }
  private command(p:Player,people:readonly Person[],input:EncounterInput,down:number){
    const yaw=Number.isFinite(input.yaw)?input.yaw!:p.yaw
    const guarding=input.guard&&!this.guardLatch
    if(this.move?.name==='guard'){
      if(!guarding)this.move=undefined
      else this.move.yaw=yaw
    }
    if(this.counter){
      const n=this.counter.who,q=this.others.get(n.id)
      if(--this.counter.left<=0||!q?.hostile||q.who!==n||!this.validTarget(p,n,'counter',yaw))this.counter=undefined
      else if(down&(button.counter|button.punch)){
        this.focus=n;this.move=start('counter',yaw,n.id)
        this.counter=undefined
        return
      }
    }
    if(this.move&&this.move.name!=='guard')return
    if(down&button.counter){this.say('擋開或避過一招，再即刻反擊。');return}
    const name=down&button.dodge?'dodge':down&button.kick?'kick':down&button.punch?'strike':
      guarding&&!this.move?'guard':undefined
    if(!name)return
    this.chat=undefined;this.counter=undefined
    this.focus=name==='kick'||name==='strike'?this.select(p,people,name,yaw):undefined
    this.move=start(name,yaw,this.focus?.id)
  }
  private swing(p:Player,people:readonly Person[]){
    const m=this.move
    if(!m)return
    this.playerPose=sample(m)
    if(m.landed||this.playerPose.stage!=='active'||moves[m.name][4]===0)return
    const n=this.focus&&this.focus.id===m.target&&people.includes(this.focus)?this.focus:undefined
    if(n&&this.validTarget(p,n,m.name,m.yaw)){
      m.landed=true
      this.hurt(p,n,moves[m.name][4])
    }else if(m.age===moves[m.name][0]+moves[m.name][1]-1)this.say('距離唔啱，今次打空咗。')
  }
  private release(q:ResidentState){
    q.hostile=false;q.reply=undefined;q.hurt=Math.max(q.hurt,q.stun);q.quiet=0
  }
  private respond(p:Player){
    // Resolve simultaneous contacts by range, then stable ID, never Map insertion order.
    let contact:Person|undefined,range=Infinity
    for(const q of this.others.values()){
      const n=q.who,d=distance(n,p)
      if(!q.hostile)continue
      q.apart=d>moves.reply[3]?q.apart+1:0
      if(d>4.8||q.apart>=96||!this.clear(n,p)){
        this.release(q)
        continue
      }
      if(q.hurt<q.stun)continue
      if(q.reply){
        q.reply=advance(q.reply)
        if(!q.reply)q.wait=39
      }else if(q.wait>0)q.wait--
      else if(d<=moves.reply[3])q.reply=start('reply',bearing(n,p))
      const hit=q.reply
      if(!hit||hit.landed||sample(hit).stage!=='active'||d>moves.reply[3])continue
      const dot=(p.x-n.x)*Math.sin(hit.yaw)+(p.z-n.z)*Math.cos(hit.yaw)
      if(d>.08&&dot<d*.52)continue
      hit.landed=true
      if(d<range||(d===range&&contact&&n.id<contact.id)){range=d;contact=n}
    }
    if(!contact||this.grace>0)return
    const n=contact,d=range
    const front=this.playerPose?.yaw??p.yaw
    const face=(n.x-p.x)*Math.sin(front)+(n.z-p.z)*Math.cos(front)
    const block=this.playerPose?.action==='guard'&&face>=d*.32
    const dodge=this.playerPose?.action==='dodge'
    if(this.playerPose?.stage==='active'&&(block||dodge)){
      if(face>=d*.52)this.counter={who:n,left:21}
      this.grace=7
      this.say(block?'擋住咗！':'避開咗！',18)
      return
    }
    this.counter=undefined;this.focus=undefined
    this.grace=25
    this.hud.hp=Math.max(0,this.hud.hp-moves.reply[4])
    if(this.hud.hp===0){
      for(const other of this.others.values())if(other.hostile)this.release(other)
      this.move=start('down',p.yaw);this.playerPose=sample(this.move)
      this.say('唞一唞，等身體回復。',114)
      return
    }
    this.move=start('hit',p.yaw)
    this.playerPose=sample(this.move)
    this.say('中咗一拳，退開啲！')
  }
  private display(p:Player,people:readonly Person[]){
    const hud=this.hud
    let nearest=Infinity,warning=false
    hud.hostiles=0
    if(this.focus&&(!people.includes(this.focus)||!available(this.focus)||
      !this.clear(p,this.focus,this.move?.name==='kick'?.87:1.17)))this.focus=undefined
    const target=this.focus
    if(target){hud.targetId=target.id;hud.targetHp=this.others.get(target.id)?.hp??health}
    for(const q of this.others.values()){
      if(q.hp===0)this.poses.set(q.who.id,pose('down',q.yaw,q.hurt,0,64,32))
      else if(q.hurt<q.stun)this.poses.set(q.who.id,pose('hit',q.yaw,q.hurt,0,6,q.stun-6))
      else if(q.reply){
        const reply=sample(q.reply)
        this.poses.set(q.who.id,reply)
        if(reply.stage==='windup')warning=true
      }else if(q.hostile)this.poses.set(q.who.id,pose('guard',q.yaw,q.hurt%60,0,60,0))
      if(!q.hostile)continue
      const d=distance(q.who,p)
      hud.hostiles++
      if(!target&&d<nearest){
        nearest=d;hud.targetId=q.who.id;hud.targetHp=q.hp
      }
    }
    hud.locked=!!this.move&&this.move.name!=='guard'
    if(this.counter&&!this.others.get(this.counter.who.id)?.hostile)this.counter=undefined
    hud.canCounter=!!this.counter
    hud.hint=this.counter?'可以反擊，撳出拳！':this.chat?'繼續傾偈':warning?'對方準備出拳，格擋或閃避。':
      this.messageTicks?this.message:hud.hostiles?'拉開距離可以離開':
      this.nearest(p,people)?'同街坊傾偈':''
  }
  private frame(p:Player,people:readonly Person[],input:EncounterInput,down:number){
    this.poses.clear();this.playerPose=undefined
    const hud=this.hud
    hud.dialogue='';hud.targetId=undefined;hud.targetHp=undefined
    if(this.messageTicks>0)this.messageTicks--
    if(this.grace>0)this.grace--
    if(this.move){
      const downed=this.move.name==='down'
      this.move=advance(this.move)
      if(!this.move)this.focus=undefined
      if(downed&&!this.move){hud.hp=40;this.grace=80}
    }
    for(const [id,q] of this.others){
      if(!people.includes(q.who)||!available(q.who)){
        this.others.delete(id)
        continue
      }
      q.hurt++
      if(q.hostile)continue
      if(q.hp===0&&q.hurt>=96)q.hp=30
      if(++q.quiet>180&&q.quiet%6===0&&q.hp>0&&++q.hp>=health)this.others.delete(id)
    }
    if(this.move?.name==='down')this.impacts.clear()
    else this.projectiles(p,people)
    this.command(p,people,input,down)
    if(!this.move&&!this.busy)this.talk(p,people,!!(down&button.talk))
    this.swing(p,people)
    this.respond(p)
    if(this.busy||this.move?.name==='down')this.quiet=0
    else if(++this.quiet>210&&this.quiet%6===0&&hud.hp<hud.maxHp)hud.hp++
    this.display(p,people)
  }
  cancel(){
    this.poses.clear();this.others.clear();this.impacts.clear()
    this.move=undefined;this.focus=undefined;this.playerPose=undefined
    this.chat=undefined;this.counter=undefined;this.message=''
    // Keep held edges latched until release, including a press between two ticks.
    this.guardLatch=!!(this.pressed&button.guard)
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
    this.pending|=current&~this.pressed;this.pressed=current
    this.time+=Math.min(.25,dt)*60
    while(this.time>=1-1e-8){
      this.time-=1
      const edge=this.pending;this.pending=0
      this.frame(p,people,input,edge)
    }
    return this.hud
  }
}
export function createEncounters(options:EncounterOptions){return new Encounters(options)}
