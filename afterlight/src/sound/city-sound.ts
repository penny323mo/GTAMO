import type {StreetSound} from './street-sound.ts'
import {clamp} from '../world/types.ts'
import {sirenWave} from './siren.ts'

type Vec3={x:number;y:number;z:number}
type Kind='car'|'bike'|'bus'
type Mover=Vec3&{kind:Kind;speed:number}
/** Everything the street needs to be heard for one frame. */
export type Heard={ear:Vec3;yaw:number;
  gait?:{phase:number;weight:readonly number[]};afoot:boolean
  drive?:Mover&{impact:number;damage:number;ride?:{gripUse:number}}
  cars:readonly (Mover&{id:number;stoppedFor:unknown;siren?:boolean;wrecked?:boolean})[]
  door?:'open'|'shut'}

// Start and length of each recording in city-sounds.mp3, in seconds.
const run=[0,.3,.6,.9,1.2,1.5],walk=[1.8,2.1,2.4,2.7,3,3.3]
const cues={open:[3.6,1],shut:[4.6,1],tap:[5.6,.58],horn:[6.2,1.7],squeal:[8,1.9],
  crash:[9.9,1.8],bump:[11.7,1.4],knock:[13.1,.7]} as const
type Cue=keyof typeof cues
const AIR=[13.9,21.8] as const

const boxes={
  car:{idle:820,ratios:[540,310,210,158,124],up:2700,down:1200,fires:30},
  bike:{idle:1500,ratios:[980,600,430,330],up:6200,down:2900,fires:75},
  bus:{idle:620,ratios:[340,195,132,96],up:1900,down:900,fires:20}
}
/** Gear and firing rate of an engine for its road speed. A gear is kept until
 * the engine leaves its range, so a steady speed never hunts between two. */
export function engineNote(kind:Kind,speed:number,gear:number,load=0){
  const b=boxes[kind],v=Math.abs(speed),top=b.ratios.length-1
  let g=clamp(gear,0,top)
  const up=b.up*(1+.28*clamp(load,0,1))
  while(g<top&&v*b.ratios[g]>up)g++
  while(g>0&&v*b.ratios[g]<b.down)g--
  const rpm=Math.max(b.idle*(1+.35*clamp(load,0,1)),v*b.ratios[g])
  return {gear:g,rpm,hz:rpm/b.fires}
}
/** Foot that lands between two stride phases: 0 left, 1 right, or none. */
export function footfall(before:number,after:number){
  const half=(p:number)=>Math.floor(((p-.03+1)%1)*2)
  const a=half(before),b=half(after)
  return a===b?undefined:b
}

type Loops={low:AudioBuffer;high:AudioBuffer;hz:[number,number]}
class Engine{
  gear=0
  private speed=0
  private load=0
  private readonly low:AudioBufferSourceNode
  private readonly high:AudioBufferSourceNode
  private readonly lowGain:GainNode
  private readonly highGain:GainNode
  private readonly tone:BiquadFilterNode
  private readonly gain:GainNode
  private readonly side:StereoPannerNode
  private readonly c:AudioContext
  private readonly loops:Loops
  constructor(c:AudioContext,out:AudioNode,loops:Loops){
    this.c=c;this.loops=loops
    this.tone=c.createBiquadFilter();this.tone.type='lowpass'
    this.gain=c.createGain();this.gain.gain.value=0;this.side=c.createStereoPanner()
    // A phone speaker has nothing below 250 Hz: fold some of the firing beat
    // up into the range that it can play.
    const drive=c.createWaveShaper(),lift=c.createBiquadFilter(),curve=new Float32Array(513)
    for(let i=0;i<513;i++){const x=i/256-1;curve[i]=Math.tanh(5*x+.5)-Math.tanh(.5)}
    drive.curve=curve;lift.type='highshelf';lift.frequency.value=260;lift.gain.value=17
    this.tone.connect(drive).connect(lift).connect(this.gain).connect(this.side).connect(out)
    const loop=(buffer:AudioBuffer)=>{
      const s=c.createBufferSource(),g=c.createGain()
      s.buffer=buffer;s.loop=true;s.connect(g).connect(this.tone);s.start(0,Math.random()*buffer.duration)
      return [s,g] as const
    }
    ;[this.low,this.lowGain]=loop(loops.low);[this.high,this.highGain]=loop(loops.high)
  }
  begin(speed:number){this.speed=speed;this.load=0;this.gear=0}
  set(kind:Kind,speed:number,dt:number,level:number,pan:number,inside:boolean){
    const gain=dt>0?(Math.abs(speed)-Math.abs(this.speed))/dt:0
    this.speed=speed
    this.load+=(clamp(gain/2.6,0,1)-this.load)*Math.min(1,dt*7)
    const note=engineNote(kind,speed,this.gear,this.load);this.gear=note.gear
    const t=this.c.currentTime,ease=.05,high=clamp((note.hz-44)/42,0,1)
    this.low.playbackRate.setTargetAtTime(note.hz/this.loops.hz[0],t,ease)
    this.high.playbackRate.setTargetAtTime(note.hz/this.loops.hz[1],t,ease)
    this.lowGain.gain.setTargetAtTime(Math.cos(high*Math.PI/2),t,ease)
    this.highGain.gain.setTargetAtTime(Math.sin(high*Math.PI/2),t,ease)
    this.tone.frequency.setTargetAtTime((inside?1100:1700)+2400*this.load+12*note.hz,t,.08)
    this.gain.gain.setTargetAtTime(level*(.55+.45*this.load),t,.09)
    this.side.pan.setTargetAtTime(pan,t,.09)
  }
  quiet(){this.gain.gain.setTargetAtTime(0,this.c.currentTime,.12)}
}

/** Footsteps, engines, tyres, doors, crashes, horns and the distant city. */
export class CitySound{
  private readonly street:StreetSound
  private bank?:AudioBuffer
  private loops?:Loops
  private loading=false
  private engine?:Engine
  private others:{id:number;voice:Engine}[]=[]
  private road?:GainNode
  private phase=NaN
  private impact=0
  private damage=0
  private speed=0
  private squeal=0
  private squealGain?:GainNode
  private driving=false
  private readonly waits=new Map<number,number>()
  private hush=0
  constructor(street:StreetSound){this.street=street}
  private async load(c:AudioContext,out:AudioNode){
    if(this.loading)return
    this.loading=true
    const get=async(name:string)=>{
      const r=await fetch(import.meta.env.BASE_URL+'assets/'+name)
      if(!r.ok)throw Error('Missing sound '+name)
      return r.arrayBuffer()
    }
    try{
      const [mp3,raw]=await Promise.all([get('city-sounds.mp3'),get('engine.bin')])
      const bank=await c.decodeAudioData(mp3),h=new DataView(raw),rate=h.getUint32(4,true)
      const part=(from:number,n:number)=>{
        const b=c.createBuffer(1,n,rate),to=b.getChannelData(0),src=new Int16Array(raw,24+from*2,n)
        for(let i=0;i<n;i++)to[i]=src[i]/32768
        return b
      }
      const first=h.getUint32(8,true),second=h.getUint32(16,true)
      this.loops={low:part(0,first),high:part(first,second),hz:[h.getFloat32(12,true),h.getFloat32(20,true)]}
      this.engine=new Engine(c,out,this.loops)
      this.air(c,out,bank);this.bank=bank
    }catch{/* The street stays playable without sound. */}
  }
  /** A press on the key, a tone, the voice band full of hiss, and the key let go.
   * Up for a call, down for a search given up. */
  radio(word:'call'|'clear'){
    const live=this.street.live
    if(!live)return
    const {context:c,out}=live,t=c.currentTime+.02,tones=word==='call'?[880,1320,880,1320]:[990,740],long=.1+tones.length*.1
    const band=c.createBiquadFilter(),gain=c.createGain();band.type='bandpass';band.frequency.value=1500;band.Q.value=.7;gain.gain.value=.16
    band.connect(gain).connect(out)
    const hiss=c.createBuffer(1,Math.ceil(c.sampleRate*(long+.12)),c.sampleRate),d=hiss.getChannelData(0)
    // The squelch cuts in hard at both ends and is thin in between.
    for(let i=0;i<d.length;i++){const s=i/c.sampleRate;d[i]=(Math.random()*2-1)*(s<.05||s>long?.9:.16)}
    const s=c.createBufferSource();s.buffer=hiss;s.connect(band);s.start(t)
    s.onended=()=>gain.disconnect()
    tones.forEach((hz,i)=>{
      const o=c.createOscillator(),g=c.createGain(),a=t+.07+i*.1
      o.type='square';o.frequency.value=hz;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.5,a+.006);g.gain.setValueAtTime(.5,a+.075);g.gain.linearRampToValueAtTime(0,a+.09)
      o.connect(g).connect(band);o.start(a);o.stop(a+.1)
    })
  }
  private wail?:{gain:GainNode;pan:StereoPannerNode;horn:BiquadFilterNode}
  /** One siren for the nearest pursuing car; two at once turn to noise. */
  private sirens(h:Heard){
    const {context:c,out}=this.street.live!,t=c.currentTime
    let best:Heard['cars'][number]|undefined,d=150
    for(const car of h.cars)if(car.siren&&!car.wrecked){
      const r=Math.hypot(car.x-h.ear.x,car.z-h.ear.z)
      if(r<d){d=r;best=car}
    }
    if(!best){this.wail?.gain.gain.setTargetAtTime(0,t,.5);return}
    if(!this.wail){
      const s=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner(),horn=c.createBiquadFilter(),wave=sirenWave(c.sampleRate)
      s.buffer=c.createBuffer(1,wave.length,c.sampleRate);s.buffer.copyToChannel(wave,0);s.loop=true;gain.gain.value=0
      horn.type='bandpass';horn.Q.value=.55
      s.connect(horn).connect(gain).connect(pan).connect(out);s.start();this.wail={gain,pan,horn}
    }
    const dx=best.x-h.ear.x,dz=best.z-h.ear.z
    this.wail.gain.gain.setTargetAtTime(.3/(1+(d/30)**1.7),t,.12)
    // Walls and air take the edge off a siren streets away.
    this.wail.horn.frequency.setTargetAtTime(Math.max(750,1900-d*9),t,.2)
    this.wail.pan.pan.setTargetAtTime(clamp((-dx*Math.cos(h.yaw)+dz*Math.sin(h.yaw))/12,-.7,.7),t,.12)
  }
  /** The distant street, folded over itself so that its loop has no seam. */
  private air(c:AudioContext,out:AudioNode,bank:AudioBuffer){
    const r=bank.sampleRate,from=Math.round(AIR[0]*r),fold=Math.round(2*r),n=Math.round(AIR[1]*r)-fold
    const b=c.createBuffer(1,n,r),to=b.getChannelData(0),src=bank.getChannelData(0)
    for(let i=0;i<n;i++)to[i]=src[from+i]??0
    for(let i=0;i<fold;i++){const k=i/fold;to[i]=to[i]*Math.sqrt(k)+(src[from+n+i]??0)*Math.sqrt(1-k)}
    const play=(rate:number,level:number,type?:BiquadFilterType,hz=0)=>{
      const s=c.createBufferSource(),g=c.createGain()
      s.buffer=b;s.loop=true;s.playbackRate.value=rate;g.gain.value=level
      if(type){const f=c.createBiquadFilter();f.type=type;f.frequency.value=hz;s.connect(f).connect(g)}
      else s.connect(g)
      g.connect(out);s.start(0,Math.random()*b.duration)
      return g
    }
    play(1,.16)
    this.road=play(.62,0,'lowpass',420) // Tyres and wind around the player's own vehicle.
  }
  cue(name:Cue,volume:number,h:Pick<Heard,'ear'|'yaw'>,at?:Vec3,rate=1){
    return this.one(cues[name][0],cues[name][1],volume,h,at,rate)
  }
  private one(start:number,length:number,volume:number,h:Pick<Heard,'ear'|'yaw'>,at?:Vec3,rate=1){
    const live=this.street.live
    if(!live||!this.bank)return
    const s=live.context.createBufferSource(),g=this.street.place(at,h.ear,h.yaw)
    s.buffer=this.bank;s.playbackRate.value=rate;g.gain.value*=volume
    // MP3 decoders can add a few milliseconds before the first sample.
    s.connect(g);s.start(0,start+.012,length-.03)
    return g
  }
  update(dt:number,h:Heard){
    const live=this.street.live
    if(!live)return
    if(!this.bank){void this.load(live.context,live.out);return}
    if(dt<=0)return
    this.steps(h);this.vehicle(dt,h);this.traffic(dt,h);this.sirens(h)
    if(h.door)this.cue(h.door,.75,h)
  }
  private steps({gait,afoot,ear,yaw}:Heard){
    if(!afoot||!gait||gait.weight[0]>.55){this.phase=NaN;return}
    if(Number.isFinite(this.phase)&&footfall(this.phase,gait.phase)!==undefined){
      const fast=gait.weight[2]+gait.weight[3],set=fast>.5?run:walk
      this.one(set[Math.floor(Math.random()*set.length)],.29,.24+.34*fast,{ear,yaw},undefined,.94+Math.random()*.12)
    }
    this.phase=gait.phase
  }
  private vehicle(dt:number,h:Heard){
    const d=h.drive,c=this.street.live!.context,t=c.currentTime
    if(!d){
      if(this.driving){this.engine?.quiet();this.road?.gain.setTargetAtTime(0,t,.15);this.hushTyres(t)}
      this.driving=false;return
    }
    if(!this.driving){this.driving=true;this.engine?.begin(d.speed);this.speed=d.speed;this.impact=d.impact;this.damage=d.damage}
    this.engine?.set(d.kind,d.speed,dt,.17,0,d.kind!=='bike')
    this.road?.gain.setTargetAtTime(.85*clamp(Math.abs(d.speed)/28,0,1)**1.4,t,.15)
    if(d.impact>this.impact+.1){
      const hurt=d.damage-this.damage
      this.cue(hurt>.09?'crash':hurt>.02?'bump':'knock',clamp(.45+hurt*5,.45,1),h,undefined,.92+Math.random()*.14)
    }
    const slowing=(Math.abs(this.speed)-Math.abs(d.speed))/dt,v=Math.abs(d.speed)
    const sliding=v>5&&d.impact<=0&&(slowing>6.8&&slowing<14||(d.ride?.gripUse??0)>.985&&v>8)
    this.squeal=clamp(this.squeal+(sliding?dt:-dt*2),0,.4)
    if(this.squeal>.14&&!this.squealGain){
      const g=this.cue('squeal',.3,h,undefined,d.kind==='bus'?.8:1)
      if(g){this.squealGain=g;setTimeout(()=>{if(this.squealGain===g)this.squealGain=undefined},1750)}
    }else if(this.squeal===0)this.hushTyres(t)
    this.impact=d.impact;this.damage=d.damage;this.speed=d.speed
  }
  private hushTyres(t:number){this.squealGain?.gain.setTargetAtTime(0,t,.06)}
  private traffic(dt:number,h:Heard){
    const near=h.cars.map(car=>({car,d:Math.hypot(car.x-h.ear.x,car.z-h.ear.z)})).filter(n=>n.d<34)
      .sort((a,b)=>a.d-b.d)
    const {context:c,out}=this.street.live!
    const wanted=near.slice(0,3)
    for(const o of this.others)if(!wanted.some(n=>n.car.id===o.id)){o.voice.quiet();o.id=-1}
    for(const {car,d} of wanted){
      let o=this.others.find(o=>o.id===car.id)
      if(!o){
        o=this.others.find(o=>o.id===-1)
        if(!o&&this.others.length<3){o={id:-1,voice:new Engine(c,out,this.loops!)};this.others.push(o)}
        if(!o)continue
        o.id=car.id;o.voice.begin(car.speed)
      }
      const dx=car.x-h.ear.x,dz=car.z-h.ear.z
      const pan=clamp((-dx*Math.cos(h.yaw)+dz*Math.sin(h.yaw))/8,-.75,.75)
      o.voice.set(car.kind,car.speed,dt,(h.drive?.05:.1)/(1+(d/8)**2),pan,!!h.drive)
    }
    // A driver held up by the player leans on the horn, one at a time.
    this.hush=Math.max(0,this.hush-dt)
    for(const {car,d} of near){
      const held=car.stoppedFor==='player'&&Math.abs(car.speed)<.4&&d<14
      const w=held?(this.waits.get(car.id)??0)+dt:0
      if(w>2.2+car.id%4*.7&&!this.hush){
        this.cue(car.id%3?'tap':'horn',.6,h,car,car.kind==='bus'?.72:.94+car.id%5*.03)
        this.hush=1.4;this.waits.set(car.id,-3-car.id%3)
      }else if(held)this.waits.set(car.id,w)
      else this.waits.delete(car.id)
    }
  }
}
