import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Controls} from '../src/ui/input.ts'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const actor={x:0,y:0,z:0,ground:0,yaw:0}

// Use the real input handler. Coalescing into one pointermove must not turn
// a long clockwise swipe into the shorter counter-clockwise path, or vice versa.
function replay(t,hz,sign,pixels,speed,packets,retouch=false,assisted=false,cancel=false){
  const canvas=Object.assign(new EventTarget(),{setPointerCapture(){}})
  const pad=new EventTarget(),host=new EventTarget()
  const doc=Object.assign(new EventTarget(),{getElementById:id=>id==='world'?canvas:pad,querySelectorAll:()=>[]})
  for(const [key,value] of Object.entries({window:host,document:doc,innerWidth:951,innerHeight:585})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]})
  }
  const input=new Controls()
  t.after(()=>input.dispose())
  const pointer=(type,x)=>(type==='pointerup'||type==='pointercancel'?host:canvas).dispatchEvent(
    Object.assign(new Event(type),{pointerId:7,clientX:x,clientY:180}))
  const cam=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
  const rig=new ChaseCamera(),framing=new EncounterFraming(),items=[]
  input.yaw=sign*(Math.PI*3-.08)
  input.lookSpeed=speed
  const frame=(manual,opponent)=>{
    const look=framing.update(1/hz,actor,input,opponent,cam.aspect)
    rig.update(cam,focus,actor,look,1,items,1/hz,manual)
    assert.ok(rig.safe)
    input.visibleYaw=Math.atan2(focus.x-cam.position.x,focus.z-cam.position.z)
  }
  frame(false,assisted?{x:1,y:0,z:-1}:undefined)
  let previous=input.visibleYaw,sum=0,peak=0,backwards=0
  const start=sign>0?800:100
  pointer('pointerdown',start)
  for(let i=1;i<=packets+hz;i++){
    if(i<=packets)pointer('pointermove',start-sign*pixels*i/packets)
    if(i===packets)pointer(cancel?'pointercancel':'pointerup',start-sign*pixels)
    if(retouch&&i===3){
      pointer('pointerdown',start)
      pointer('pointermove',start+sign*30)
      pointer('pointerup',start+sign*30)
      sum=0
    }
    frame(i-packets<hz*.55)
    const delta=wrap(input.visibleYaw-previous)*sign
    peak=Math.max(peak,Math.abs(delta)*hz)
    backwards=Math.min(backwards,delta)
    sum+=delta;previous=input.visibleYaw
  }
  t.diagnostic(JSON.stringify({hz,sign,pixels,speed,packets,turn:sum*180/Math.PI,peak}))
  assert.ok(peak<=9.201)
  if(cancel){
    assert.ok(Math.abs(sum)<.001,'cancelled drag still rotated '+sum)
    assert.equal(input.lastLook,-Infinity)
    return
  }
  assert.ok(Math.abs(sum-(retouch?-30:pixels)*speed*.006)<.001,'wrong signed travel '+sum)
  if(!retouch)assert.ok(backwards>-.0001)
}

for(const hz of [30,60,120])for(const sign of [-1,1]){
  for(const [pixels,speed,packets] of [[620,1,1],[460,1.35,4],[460,1,28]]){
    test('visible swipe '+[hz,sign,pixels,speed,packets],t=>replay(t,hz,sign,pixels,speed,packets))
  }
  test('a new touch discards the unshown arc '+[hz,sign],t=>replay(t,hz,sign,620,1,1,true))
}

test('a fast swipe takes over while a fight still contributes pitch',t=>replay(t,60,1,620,1,1,false,true))
test('browser cancellation drops an undisplayed full swipe',t=>replay(t,60,1,620,1,1,false,false,true))
