type Vec3={x:number;y:number;z:number}
import {clamp} from '../world/types.ts'

// Eight recorded impacts at 0.6 s intervals in one file.
const SLOT=.6
const slots={punch:[0,1,2,3],heavy:[4,5],fall:[6],thud:[7]} as const
type Sound=keyof typeof slots

// Opening the audio device blocks the page for a tenth of a second. Spend it
// on the first touch of the title screen, never on the first punch.
const touches=['pointerdown','keydown','touchend'] as const
let device:AudioContext|undefined
function open(){return device??=new AudioContext({latencyHint:'interactive'})}
if(typeof window!=='undefined'&&'AudioContext'in window){
  const early=()=>{
    open().resume().catch(()=>{})
    for(const name of touches)window.removeEventListener(name,early)
  }
  for(const name of touches)window.addEventListener(name,early,{passive:true})
}

/** Sound of a street fight. Nothing is fetched or decoded before the first
 * touch, as Safari keeps an audio context silent until then. */
export class StreetSound {
  private context?:AudioContext
  private out?:GainNode
  private bank?:AudioBuffer
  private noise?:AudioBuffer
  private last=-1
  private volume=.8
  private readonly wake=()=>void this.start()
  constructor(){
    if(typeof window==='undefined'||!('AudioContext'in window))return
    for(const name of touches)window.addEventListener(name,this.wake,{passive:true})
    // The title has already been touched: get everything ready behind the loading screen.
    if(device)void this.start()
  }
  private async start(){
    if(this.context){
      // Safari interrupts a context after a call or a trip to another app.
      if(this.context.state!=='running')this.context.resume().catch(()=>{})
      return
    }
    const c=this.context=open()
    const press=c.createDynamicsCompressor()
    this.out=c.createGain();this.out.gain.value=this.volume
    this.out.connect(press).connect(c.destination)
    c.resume().catch(()=>{})
    const air=this.noise=c.createBuffer(1,Math.round(c.sampleRate*.3),c.sampleRate),data=air.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    try{
      const r=await fetch(import.meta.env.BASE_URL+'assets/street-hits.mp3')
      if(r.ok)this.bank=await c.decodeAudioData(await r.arrayBuffer())
    }catch{/* The street stays playable without sound. */}
  }
  /** The running context and its output, or nothing while the page is silent. */
  get live(){
    const context=this.context,out=this.out
    return context?.state==='running'&&out?{context,out}:undefined
  }
  /** Fades everything out while the game is paused or muted. */
  silence(value:boolean){
    this.volume=value?0:.8
    if(this.context&&this.out)this.out.gain.setTargetAtTime(this.volume,this.context.currentTime,.06)
  }
  /** Level and side of a source, heard from the player with the view's yaw. */
  place(at:Vec3|undefined,ear:Vec3,yaw:number){
    const c=this.context!,gain=c.createGain()
    let level=1,pan=0
    if(at){
      const dx=at.x-ear.x,dz=at.z-ear.z,d=Math.hypot(dx,dz)
      level=1/(1+(d/7)**2)
      pan=clamp((-dx*Math.cos(yaw)+dz*Math.sin(yaw))/6,-.7,.7)
    }
    gain.gain.value=level
    const side=c.createStereoPanner();side.pan.value=pan
    gain.connect(side).connect(this.out!)
    return gain
  }
  play(kind:Sound,volume:number,ear:Vec3,yaw:number,at?:Vec3,delay=0){
    const c=this.context
    if(!c||!this.bank||c.state!=='running')return
    const all=slots[kind]
    let n=Math.floor(Math.random()*all.length)
    if(all.length>1&&all[n]===this.last)n=(n+1)%all.length
    this.last=all[n]
    const src=c.createBufferSource(),gain=this.place(at,ear,yaw)
    src.buffer=this.bank;src.playbackRate.value=.93+Math.random()*.14
    gain.gain.value*=volume
    src.connect(gain)
    src.start(c.currentTime+delay,all[n]*SLOT+.025,SLOT-.07)
  }
  /** Cloth and air of a limb thrown at speed. */
  swing(heavy:boolean,ear:Vec3,yaw:number,at?:Vec3){
    const c=this.context
    if(!c||!this.noise||c.state!=='running')return
    const src=c.createBufferSource(),band=c.createBiquadFilter(),gain=this.place(at,ear,yaw)
    const t=c.currentTime,length=heavy?.26:.16,peak=gain.gain.value*(heavy?.2:.12)
    src.buffer=this.noise
    band.type='bandpass';band.Q.value=1.1
    band.frequency.setValueAtTime(heavy?300:520,t)
    band.frequency.exponentialRampToValueAtTime(heavy?900:1500,t+length*.6)
    band.frequency.exponentialRampToValueAtTime(260,t+length)
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+length*.55)
    gain.gain.exponentialRampToValueAtTime(.0001,t+length)
    src.connect(band).connect(gain);src.start(t);src.stop(t+length)
  }
  dispose(){
    if(typeof window!=='undefined')for(const name of touches)window.removeEventListener(name,this.wake)
    // The device stays open for the next street. Only this one's output goes.
    this.out?.disconnect();this.context=this.out=undefined
  }
}
