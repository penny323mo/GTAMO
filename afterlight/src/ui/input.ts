import {DriverLook} from './driver-look.ts'
import {watchSurface} from './surface.ts'
import {clamp} from '../world/types.ts'
export function el<T extends HTMLElement=HTMLElement>(id:string){
  const item=document.getElementById(id)
  if(!item)throw Error('Missing '+id)
  return item as T
}
// Match Walker's screen axes and radial start threshold. A backward pull
// is a half-turn, including when the free view straddles the ±π seam.
/** Presses that take the hero back from the automatic walk or drive. */
const handsOn=['Space','KeyF','KeyG','KeyQ','KeyC']
export const takesOver=(pressed:ReadonlySet<string>)=>handsOn.some(k=>pressed.has(k))
/** Not every press is used up: a block is read while it is held. One left over
 * from a fight must not stop a walk that is asked for later. */
export function clearTakeover(pressed:Set<string>){for(const k of handsOn)pressed.delete(k)}
export function stickHeading({yaw,motionYaw,forward,right}:Pick<Controls,'yaw'|'forward'|'right'>&{motionYaw?:number}){
  if(Math.hypot(forward,right)>=.09)return (motionYaw??yaw)+Math.atan2(-right,forward)
}
/** Ground of the floating stick: the left of the picture, below the street name and the map. */
export const stickGround=(x:number,y:number,w:number,h:number)=>x<w*(w>h?.44:.56)&&y>h*(w>h?.3:.5)
export class Controls {
  active=true
  /** The stick rises under the thumb anywhere on the lower left. */
  floating=false
  readonly orbit=new DriverLook()
  private inCar=false
  private firstDrag=false
  // Bump once per touch that takes over an already framed yaw. The
  // simulation may consume several pointer moves together.
  dragOrigin=0
  visibleYaw?:number
  // A new gesture is relative to the last presented street frame, not
  // the orbit before combat assistance. Don't rotate a held direction
  // with the automatic camera. A deliberate look takes over immediately.
  private stickView?:number
  get motionYaw(){return this.stickView??this.yaw}
  private direction(){
    if(this.driving||Math.hypot(this.forward,this.right)<.09)this.stickView=undefined
    else this.stickView??=this.lookId===-1||this.firstDrag?(this.visibleYaw??this.yaw):this.yaw
  }
  /** Swing the view gently towards where the stick is taking the hero, so that a
   * turn needs one thumb. Running at the lens stays as it is. The held
   * direction turns with the view and always means what the screen shows. */
  follow(dt:number,speed:number,since:number){
    const push=Math.hypot(this.forward,this.right)
    if(this.driving||this.lookId!==-1||since<900||push<.3||speed<.6)return 0
    const ease=Math.min(1,(since-900)/500),turn=-this.right/push*Math.min(1,speed/4.5)*.85*ease*dt
    this.yaw+=turn
    if(this.stickView!==undefined)this.stickView+=turn
    return turn
  }
  get driving(){return this.inCar}
  set driving(next:boolean){
    if(next===this.inCar)return
    this.inCar=next
    this.clearApproach()
    this.lookId=-1
    this.stickView=this.visibleYaw=undefined
    this.orbit.reset()
  }
  lookSpeed=1
  held=new Set<string>()
  pressed=new Set<string>()
  yaw=Math.PI/2-.115
  pitch=.15
  private axis={x:0,y:0}
  private stickId=-1
  private lookId=-1
  private pointerKeys=new Map<number,string>()
  // A second finger can lift the stick before the next fixed step.
  // Capture its direction on button-down, before pointerup resets the pad.
  private punchYaw?:number
  private kickYaw?:number
  private approach?:{view:number;heading:number;time:number}
  private releasedPunch?:number
  private releasedKick?:number
  private clearApproach(){
    this.approach=undefined
    this.releasedPunch=this.releasedKick=undefined
  }
  private rememberApproach(){
    const heading=stickHeading(this)
    this.approach=!this.driving&&heading!==undefined?{view:this.yaw,heading,time:performance.now()}:undefined
  }
  // The moving thumb can lift just before the other one taps. Only offer
  // the bearing. StreetPlay must still find a reachable body on that ray.
  get releasedAttackYaw(){
    if(this.pressed.has('KeyG'))return this.releasedKick
    if(this.pressed.has('KeyF'))return this.releasedPunch
  }
  private press(code:string){
    this.held.add(code);this.pressed.add(code)
    if(/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(code))this.direction()
    const prior=this.approach
    this.approach=undefined
    if(code!=='KeyF'&&code!=='KeyG')return
    const heading=stickHeading(this)
    const candidate=heading===undefined&&prior&&performance.now()-prior.time<=145&&
      Math.abs(Math.sin((this.yaw-prior.view)/2))<.06?prior.heading:undefined
    if(code==='KeyF'){this.punchYaw=heading;this.releasedPunch=candidate}
    else{this.kickYaw=heading;this.releasedKick=candidate}
  }
  get attackYaw(){
    if(this.pressed.has('KeyG'))return this.kickYaw
    if(this.pressed.has('KeyF'))return this.punchYaw
  }
  private lastX=0;private lastY=0
  lastLook=-Infinity
  private abort=new AbortController()
  constructor(onSurfaceChange?:()=>void){
    const {signal}=this.abort,canvas=el('world'),pad=el('pad')
    window.addEventListener('keydown',e=>{
      if(!this.active||e.altKey||e.ctrlKey||e.metaKey || e.target instanceof HTMLInputElement)return
      if(['Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
      if(!e.repeat)this.press(e.code)
    },{signal})
    window.addEventListener('keyup',e=>{
      if(this.held.has(e.code)&&/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(e.code))this.rememberApproach()
      if(this.held.delete(e.code))this.direction()
    },{signal})
    window.addEventListener('blur',()=>this.reset(),{signal})
    watchSurface(()=>{
      this.reset()
      if(this.active)onSurfaceChange?.()
    },signal)
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
    canvas.addEventListener('pointerdown',e=>{
      if(this.active&&this.floating&&this.stickId===-1&&e.pointerType==='touch'&&stickGround(e.clientX,e.clientY,innerWidth,innerHeight)){
        e.preventDefault();seat(e,canvas);return
      }
      if(!this.active||this.lookId!==-1)return
      if(this.driving)this.orbit.press()
      this.firstDrag=true
      this.lookId=e.pointerId;this.lastX=e.clientX;this.lastY=e.clientY;canvas.setPointerCapture(e.pointerId)
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.lookId)return
      const dx=e.clientX-this.lastX,dy=e.clientY-this.lastY
      if(!dx&&!dy)return
      if(this.driving)this.orbit.drag(dx,dy,this.lookSpeed)
      else{
        // The unassisted yaw can be on the far side of the camera after
        // passing a wall. Start at the last rendered sightline instead.
        if(this.firstDrag&&this.visibleYaw!==undefined){
          this.yaw=this.visibleYaw
          this.dragOrigin++
        }
        this.stickView=undefined
        this.yaw-=dx*.006*this.lookSpeed
        this.pitch=clamp(this.pitch+dy*.004*this.lookSpeed,-.25,.88)
      }
      this.firstDrag=false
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
      const reach=Math.hypot(dx,dy),len=Math.max(radius,reach)
      if(this.floating&&e.pointerType==='touch'&&reach>radius*1.5){
        // A long pull drags the stick along, so turning back is never far.
        const k=1-radius*1.5/reach,[px,py]=(pad.style.translate||'0px 0px').split(' ').map(parseFloat)
        centreX+=dx*k;centreY+=dy*k;integralX=integralY=undefined
        pad.style.translate=(px!+dx*k)+'px '+((py??0)+dy*k)+'px'
      }
      const x=dx/len,y=-dy/len
      // Safari may coalesce a fast flick across the centre. Only rebase
      // if the straight segment actually crossed the neutral disc.
      const a=this.axis,dot=a.x*x+a.y*y
      // The perpendicular from the origin must land inside the segment.
      // Even an acute change can cross the disc near the edge of the pad.
      if(dot<Math.min(a.x*a.x+a.y*a.y,x*x+y*y)&&
         Math.abs(a.x*y-a.y*x)<.09*Math.hypot(x-a.x,y-a.y))this.stickView=undefined
      a.x=x;a.y=y
      this.direction()
      el('stick').style.transform='translate('+this.axis.x*radius+'px,'+(-this.axis.y*radius)+'px)'
    }
    /** Take hold of the stick. It comes to the thumb, wherever that lands. */
    const seat=(e:PointerEvent,on:HTMLElement)=>{
      this.approach=undefined
      const b=pad.getBoundingClientRect()
      centreX=b.left+b.width/2;centreY=b.top+b.height/2;radius=Math.max(1,b.width*.345)
      integralX=integralY=undefined
      if(this.floating&&e.pointerType==='touch'){
        const dx=e.clientX-centreX,dy=e.clientY-centreY
        pad.style.translate=dx+'px '+dy+'px';pad.classList.add('held')
        centreX=e.clientX;centreY=e.clientY
      }
      this.stickId=e.pointerId;on.setPointerCapture(e.pointerId);stick(e)
    }
    pad.addEventListener('pointerdown',e=>{
      if(!this.active||this.stickId!==-1)return
      seat(e,pad)
    },{signal})
    pad.addEventListener('pointermove',stick,{signal})
    canvas.addEventListener('pointermove',stick,{signal})
    for(const button of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
      button.addEventListener('pointerdown',e=>{
        if(!this.active||button.disabled)return
        const key=button.dataset.key!
        e.preventDefault();button.setPointerCapture(e.pointerId);this.pointerKeys.set(e.pointerId,key)
        this.press(key);button.classList.add('pressed')
      },{signal})
    }
    const release=(e:PointerEvent)=>{
      if(e.pointerId===this.lookId){
        this.lookId=-1
        if(e.type==='pointercancel'){
          this.orbit.reset()
          // Safari may take the touch away before the camera has caught
          // up. End an interrupted sweep at the last submitted heading.
          if(!this.driving&&!this.firstDrag&&this.visibleYaw!==undefined){
            this.yaw=this.visibleYaw
            this.dragOrigin++
            this.lastLook=-Infinity
          }
        }else this.orbit.release()
      }
      if(e.pointerId===this.stickId){
        if(e.type==='pointerup')this.rememberApproach()
        else this.approach=undefined
        this.resetStick()
      }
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
  /** True while the stick is held. */
  get thumb(){return this.stickId!==-1}
  get forward(){return clamp(this.axis.y+Number(this.down('KeyW','ArrowUp'))-Number(this.down('KeyS','ArrowDown')),-1,1)}
  get right(){return clamp(this.axis.x+Number(this.down('KeyD','ArrowRight'))-Number(this.down('KeyA','ArrowLeft')),-1,1)}
  down(...codes:string[]){return codes.some(c=>this.held.has(c))}
  take(key:string){return this.pressed.delete(key)}
  resetStick(){
    if(this.floating){const pad=el('pad');pad.style.translate='';pad.classList.remove('held')}
    this.stickId=-1;this.axis.x=this.axis.y=0;this.direction();el('stick').style.transform=''}
  reset(){
    // IDs from the old screen must not drive a new gesture after unfolding.
    const ids=[this.stickId,this.lookId,...this.pointerKeys.keys()]
    this.orbit.reset()
    this.clearApproach()
    this.punchYaw=this.kickYaw=undefined
    this.stickView=this.visibleYaw=undefined
    this.held.clear();this.pressed.clear();this.pointerKeys.clear();this.lookId=-1;this.resetStick()
    for(const node of document.querySelectorAll('#pad,#world,[data-key].pressed')){
      for(const id of ids)if(id!==-1&&node.hasPointerCapture(id))node.releasePointerCapture(id)
    }
    for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed')
  }
  dispose(){this.abort.abort()}
}
