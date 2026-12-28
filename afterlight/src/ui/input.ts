import {watchSurface} from './surface.ts'
import {clamp} from '../world/types.ts'
export function el<T extends HTMLElement=HTMLElement>(id:string){
  const item=document.getElementById(id)
  if(!item)throw Error('Missing '+id)
  return item as T
}
export class Controls {
  active=true
  driving=false
  lookSpeed=1
  held=new Set<string>()
  pressed=new Set<string>()
  yaw=Math.PI/2-.115
  pitch=.15
  private axis={x:0,y:0}
  private stickId=-1
  private lookId=-1
  private pointerKeys=new Map<number,string>()
  private lastX=0;private lastY=0
  lastLook=-Infinity
  private abort=new AbortController()
  constructor(onSurfaceChange?:()=>void){
    const {signal}=this.abort,canvas=el('world'),pad=el('pad')
    window.addEventListener('keydown',e=>{
      if(!this.active||e.altKey||e.ctrlKey||e.metaKey || e.target instanceof HTMLInputElement)return
      if(['Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
      if(!e.repeat){this.held.add(e.code);this.pressed.add(e.code)}
    },{signal})
    window.addEventListener('keyup',e=>this.held.delete(e.code),{signal})
    window.addEventListener('blur',()=>this.reset(),{signal})
    watchSurface(()=>{
      this.reset()
      if(this.active)onSurfaceChange?.()
    },signal)
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active||this.driving||this.lookId!==-1)return
      this.lookId=e.pointerId;this.lastX=e.clientX;this.lastY=e.clientY;canvas.setPointerCapture(e.pointerId)
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      if(this.driving||e.pointerId!==this.lookId)return
      this.yaw-=(e.clientX-this.lastX)*.006*this.lookSpeed
      this.pitch=clamp(this.pitch+(e.clientY-this.lastY)*.004*this.lookSpeed,-.25,.88)
      this.lastX=e.clientX;this.lastY=e.clientY;this.lastLook=performance.now()
    },{signal})
    // A Safari toolbar can move the pad by almost its entire throw under a
    // stationary thumb. Keep this touch in its original frame until release.
    let centreX=0,centreY=0,radius=1
    // WebKit can quantize a pointer to an integer CSS pixel while the pad
    // centre sits at a fraction. A horizontal drag must coast, even if just
    // one axis is rounded. Preserve deliberate motion of one pixel or more.
    let integralX:number|undefined,integralY:number|undefined
    const centred=(coord:number,centre:number,neutral?:number)=>{
      if(neutral!==undefined&&Number.isInteger(coord))return coord-neutral
      const v=coord-centre
      return Math.abs(v)<1?0:v
    }
    const stick=(e:PointerEvent)=>{
      if(this.stickId!==e.pointerId)return
      // Keep the first integer neutral coordinate for this gesture. Both
      // neighbours of that pixel must produce symmetric one-pixel input.
      if(Number.isInteger(e.clientX)&&Math.abs(e.clientX-centreX)<1)integralX??=e.clientX
      if(Number.isInteger(e.clientY)&&Math.abs(e.clientY-centreY)<1)integralY??=e.clientY
      const dx=centred(e.clientX,centreX,integralX),dy=centred(e.clientY,centreY,integralY)
      const len=Math.max(radius,Math.hypot(dx,dy))
      this.axis.x=dx/len;this.axis.y=-dy/len
      el('stick').style.transform='translate('+this.axis.x*radius+'px,'+(-this.axis.y*radius)+'px)'
    }
    pad.addEventListener('pointerdown',e=>{
      if(!this.active||this.stickId!==-1)return
      const b=pad.getBoundingClientRect()
      centreX=b.left+b.width/2;centreY=b.top+b.height/2;radius=Math.max(1,b.width*.345)
      integralX=integralY=undefined
      this.stickId=e.pointerId;pad.setPointerCapture(e.pointerId);stick(e)
    },{signal})
    pad.addEventListener('pointermove',stick,{signal})
    for(const button of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
      button.addEventListener('pointerdown',e=>{
        if(!this.active||button.disabled)return
        const key=button.dataset.key!
        e.preventDefault();button.setPointerCapture(e.pointerId);this.pointerKeys.set(e.pointerId,key)
        this.held.add(key);this.pressed.add(key);button.classList.add('pressed')
      },{signal})
    }
    const release=(e:PointerEvent)=>{
      if(e.pointerId===this.lookId)this.lookId=-1
      if(e.pointerId===this.stickId)this.resetStick()
      const key=this.pointerKeys.get(e.pointerId)
      if(key){
        this.pointerKeys.delete(e.pointerId)
        if(!Array.from(this.pointerKeys.values()).includes(key)){
          this.held.delete(key)
          document.querySelector('[data-key="'+key+'"]')?.classList.remove('pressed')
        }
      }
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)window.addEventListener(name,release,{signal})
  }
  get forward(){return clamp(this.axis.y+Number(this.down('KeyW','ArrowUp'))-Number(this.down('KeyS','ArrowDown')),-1,1)}
  get right(){return clamp(this.axis.x+Number(this.down('KeyD','ArrowRight'))-Number(this.down('KeyA','ArrowLeft')),-1,1)}
  down(...codes:string[]){return codes.some(c=>this.held.has(c))}
  take(key:string){return this.pressed.delete(key)}
  resetStick(){this.stickId=-1;this.axis.x=this.axis.y=0;el('stick').style.transform=''}
  reset(){
    // IDs from the old screen must not drive a new gesture after unfolding.
    const ids=[this.stickId,this.lookId,...this.pointerKeys.keys()]
    this.held.clear();this.pressed.clear();this.pointerKeys.clear();this.lookId=-1;this.resetStick()
    for(const node of document.querySelectorAll('#pad,#world,[data-key].pressed')){
      for(const id of ids)if(id!==-1&&node.hasPointerCapture(id))node.releasePointerCapture(id)
    }
    for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed')
  }
  dispose(){this.abort.abort()}
}
