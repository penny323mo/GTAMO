import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../../src/render/motor-camera.ts'
import {Pedals} from '../../src/ui/pedals.ts'
import {car,clamp,dt,wrap} from './common.mjs'

export const cases=[]
function add(item,name,title,kmh,seconds,extra={}){
 cases.push({item,name,title,kmh,key:name+'-'+kmh,ticks:Math.round(seconds/dt),...extra})
}
add(1,'creep','輕踩起步',0,5)
add(2,'full','全油門加速',0,6)
for(const v of [10,30,50]){
 add(3,'coast','收油滑行',v,4)
 add(4,'brake','全力煞停',v,5)
 add(v===10?5:6,'left','左轉九十度',v,5.5)
 add(v===10?5:6,'right','右轉九十度',v,5.5)
 add(7,'slalom','連續 S 彎',v,7)
 add(8,'flick','緊急轉向',v,3)
 add(12,'hill','上落斜與接縫',v,v===10?27:v===30?10:6,{hill:true})
 add(13,'wall','正撞牆後倒車',v,7,{wall:{z:10}})
 add(13,'graze','擦撞斜牆',v,6,{wall:{z:12,yaw:.93}})
 add(14,'peer','撞前車',v,5,{peer:{z:10}})
 add(15,'wet-brake','濕地急煞',v,5,{wet:true})
 add(15,'wet-turn','濕地左彎',v,5.5,{wet:true})
 add(16,'still','煞停後踩實',v,8)
 add(17,'combined','雙踏板及跟車鏡頭',v,4)
 add(17,'handbrake','彎中手煞',v,3)
}
add(9,'uturn','窄路掉頭',10,8,{lane:[-1.2,12.8]})
add(10,'reverse','直線倒車入位',0,6,{slot:{x:0,z:-7,width:2.6,length:5.6}})
add(11,'parallel','路邊倒車泊位',0,9,{slot:{x:2.65,z:-8.8,width:2.65,length:6.7}})

// Same driver for all four models. Modulate the throttle to hold a test speed,
// without writing the velocity or pose once a run starts.
export function script(event){
 const {name,kmh}=event,keys=new Set(),pedals=new Pedals(),items=[]
 const pad={right:0,forward:0,down:(...codes)=>codes.some(k=>keys.has(k))}
 const view=name==='combined'?{rig:new MotorCamera(),camera:new PerspectiveCamera(63,1.6,.05,500),focus:new Vector3()}:null
 let stage=0,seen=-1
 const pedal=(s,brake,gas,right=0)=>{
  keys.clear()
  if(brake)keys.add('BrakeReverse')
  if(gas)keys.add('ShiftLeft')
  pad.right=right
  return pedals.command(pad,Math.abs(s.u)<.02?0:s.u,dt)
 }
 return {
  observe(s,t){
   if(s.contact&&seen===-1)seen=t
   if(!view)return
   const {rig,camera,focus}=view
   rig.follow(camera,focus,{...s,speed:s.u,kind:'car',length:car.length,width:car.width},items,items,dt)
   const p=camera.position
   return {safe:rig.safe,error:Math.abs(wrap(Math.atan2(s.x-p.x,s.z-p.z)-s.yaw)),reach:p.distanceTo(focus)}
  },
  input(s,t,angle){
   const forward=clamp(.08+.87*(kmh/3.6-s.u),0,1)
   switch(name){
    case 'creep':return {forward:.23}
    case 'full':return {forward:1}
    case 'coast':return {}
    case 'brake':case 'wet-brake':case 'still':return {brake:true}
    case 'left':case 'right':case 'wet-turn':case 'uturn':{
     const sign=name==='right'?1:-1,target=name==='uturn'?Math.PI:Math.PI/2
     if(Math.abs(angle)+Math.abs(s.r)*.075>=target)stage=1
     return {forward,right:stage?0:sign}
    }
    case 'slalom':return {forward,right:t<6?Math.sin(t*Math.PI)*.89:0}
    case 'flick':return {forward,right:t<.65?1:t<1.3?-1:0}
    case 'reverse':case 'parallel':{
     const offset=name==='parallel'
     const speed=-s.u,z=-s.z
     if(offset&&stage===0&&z>3.05)stage=1
     if(offset&&stage===1&&angle>=-.078)stage=2
     if(z+Math.max(0,speed)**2/18>=-event.slot.z)stage=3
     const right=!offset||stage>=2?0:stage===0?-1:1
     return stage===3?{brake:true}:{right,forward:-clamp(.1+.92*(2.9-speed),0,1)}
    }
    case 'hill':return {forward}
    case 'wall':{
     if(seen<0||t-seen<.4)return {forward:seen<0?forward:1}
     return pedal(s,t-seen<2.7,false)
    }
    case 'peer':case 'graze':return seen<0?{forward}:{}
    case 'combined':return pedal(s,t>=.4&&t<1.22||t>=1.9&&t<3.45,t<.88||t>=1.22&&t<1.9,.79*Math.cos(4*t))
    case 'handbrake':return {right:t<1.4?-.84:0,handbrake:t>=.42&&t<1.28,forward:t<.42?forward:0}
    default:throw Error('No script '+name)
   }
  }
 }
}
