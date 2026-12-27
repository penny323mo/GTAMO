import {Quaternion,Vector3,type Bone} from 'three'
import {Arm,Chain,clamp,mix,rotate,smooth,type Body} from './encounter-pose-ik.ts'

// First establish contact with the stationary handle. Finish opening in
// time for the driver's pivot, without stretching the 99-tick action.
export const doorSwing=(t:number)=>smooth(.062,.2,t)

// Metres in the parked saloon's frame. +Z is its nose, -X is its right.
export function pullLocal(t:number){
  const open=smooth(.01,.128,t)*(1-smooth(.142,.238,t))
  const back=smooth(.232,.524,t)*(1-smooth(.61,.925,t))
  const tail=smooth(.271,.56,t)*(1-smooth(.605,.867,t))
  return {x:-1.48-.06*open-.449*back,z:-.285-.15*open-.239*tail,
    yaw:1.1-.19*open+.392*tail+.15*smooth(.495,.63,t)*(1-smooth(.648,.896,t))}
}
const home=pullLocal(0),away=pullLocal(.57),up=new Vector3(0,1,0)
// Car-local shoulder and elbow samples from the stock driver's exit.
// Rendered residents override these with their actual animated joints.
const marks=[
  [.15,-.619,.969,.040,-.694,.741,.217],[.20,-.630,.971,.080,-.763,.732,.193],
  [.23,-.680,.970,.111,-.837,.722,.096],[.25,-.739,.965,.115,-.875,.715,.045],
  [.28,-.850,.954,.106,-.971,.702,.021],[.31,-.932,.964,.055,-1.064,.715,-.027],
  [.35,-1.036,.997,-.006,-1.154,.751,-.113],[.39,-1.117,1.050,-.069,-1.212,.808,-.208],
  [.43,-1.165,1.116,-.157,-1.247,.883,-.320],[.47,-1.202,1.160,-.229,-1.243,.932,-.415],
  [.49,-1.221,1.176,-.268,-1.224,.946,-.457],[.52,-1.250,1.196,-.343,-1.186,.960,-.510],
  [.55,-1.274,1.202,-.437,-1.170,.961,-.571],[.57,-1.286,1.163,-.531,-1.186,.917,-.657],
  [.59,-1.293,1.081,-.648,-1.216,.833,-.784],[.61,-1.287,.989,-.755,-1.261,.751,-.928],
  [.64,-1.271,.834,-.900,-1.245,.582,-1.045],[.66,-1.260,.730,-.979,-1.216,.460,-1.071]
]
function sample(t:number,index:number,out:Vector3,scratch:Vector3){
  let i=1
  while(i<marks.length-1&&marks[i][0]<t)i++
  const a=marks[i-1],b=marks[i]
  return out.fromArray(a,index).lerp(scratch.fromArray(b,index),clamp((t-a[0])/(b[0]-a[0])))
}

export function createDoorPull(actor:Body){
  const j=actor.joints,hip=j.pelvis!,frame=hip.parent!
  const limbs=(['L','R'] as const).map(side=>{
    const arm=new Arm(actor,frame,side)
    const leg=new Chain(frame,j[`thigh.${side}`]!,j[`knee.${side}`]!,j[`foot.${side}`]!)
    return {arm,leg,s:arm.s}
  })
  const saved:{bone:Bone;base:Quaternion;final:Quaternion;side:number}[]=[]
  const branches=new Map<Bone,number>()
  for(const side of ['L','R'] as const)j[`shoulder.${side}`]!.traverse(b=>branches.set(b as Bone,side==='L'?1:-1))
  hip.traverse(node=>{
    const bone=node as Bone
    if(bone.isBone)saved.push({bone,base:new Quaternion(),final:new Quaternion(),side:branches.get(bone)??0})
  })
  const start=new Vector3(),last=new Vector3(),scale=new Vector3(),pole=new Vector3(),q=new Quaternion()
  const target=new Vector3(),contact=new Vector3(),other=new Vector3(),step=new Vector3()
  let applied=false
  function reset(){
    if(!applied)return
    if(hip.position.equals(last))hip.position.copy(start)
    for(const v of saved)if(v.bone.quaternion.equals(v.final))v.bone.quaternion.copy(v.base)
    applied=false
  }
  function apply(time:number,driver?:Body,door=smooth(0,.2,time)){
    reset()
    const t=clamp(time)
    if(!(t>0&&t<1))return
    start.copy(hip.position)
    for(const v of saved)v.base.copy(v.bone.quaternion)
    for(const {leg} of limbs)leg.capture()
    frame.getWorldScale(scale)
    const pos=pullLocal(t),cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
    function toRig(v:Vector3){
      const x=v.x-pos.x,z=v.z-pos.z
      return v.set((cs*x-sn*z)/scale.x,v.y/scale.y,(sn*x+cs*z)/scale.z)
    }
    const open=smooth(0,.062,t)*(1-smooth(.115,.225,t))
    const lunge=smooth(.125,.248,t)*(1-smooth(.285,.57,t))
    const hold=smooth(.108,.254,t)*(1-smooth(.568,.655,t))
    const plant=smooth(.12,.247,t)*(1-smooth(.535,.66,t))
    const gather=smooth(.585,.751,t)*(1-smooth(.77,.973,t))
    const load=smooth(.38,.55,t)*(1-smooth(.55,.708,t))
    const right=smooth(-.005,.060,t)*(1-smooth(.615,.743,t)),left=smooth(.101,.219,t)*(1-smooth(.587,.746,t))
    hip.position.y-=(.148+.53*(scale.y-1))*open+(.154+.53*(scale.y-1))*plant+.142*gather+.041*lunge
    // Follow actual leaf travel. Keep reaching while the latch is still
    // closed and release the grip later when the leaf opens more slowly.
    const lag=clamp(smooth(0,.20,t)-door,0,.225)
    const latch=lag*(1-smooth(.076,.139,t))
    hip.position.z+=.049*open+.125*lunge+.10*load+.71*latch
    rotate(hip,.09*open+.108*lunge,-.107*open+.15*load,0)
    rotate(j.spine!,.249*open+.361*lunge+.093*plant+.156*load,.108*open-.173*hold,.056*open)
    rotate(j.chest!,.145*open+.184*lunge-.047*load,-.204*open+.163*hold,-.048*load)
    if(j['clavicle.L'])rotate(j['clavicle.L'],0,-.526*load-.25*lunge,0)
    if(j['clavicle.R'])rotate(j['clavicle.R'],0,.335*lunge,0)
    rotate(j.head!,-.171*open-.328*lunge+.173*load,.099*open-.125*hold,0)

    for(const {s,arm,leg} of limbs){
      // One shoe stays fixed in the car frame while its partner steps back.
      const travel=s<0?smooth(.207,.36,t)*(1-smooth(.765,.927,t)):
        smooth(.36,.518,t)*(1-smooth(.603,.765,t))
      const heading=mix(home.yaw,away.yaw,travel)
      step.copy(leg.point).multiply(scale).applyAxisAngle(up,heading)
      step.x+=mix(home.x,away.x,travel);step.z+=mix(home.z,away.z,travel)
      step.y+=.096*Math.sin(Math.PI*travel)**.72
      toRig(step)
      q.setFromAxisAngle(up,heading-pos.yaw).multiply(leg.rotation)
      leg.solve(step,q,pole.set(.054*s,0,1))

      // Catch the handle with the right hand, then sweep around the back
      // edge of the door rather than dragging the wrist through its panel.
      const handle=s<0?1-smooth(.089+.062*lag,.161+.04*lag,t):0
      target.set(s*.257,.962+.124*load,.147+.181*hold)
      if(handle){
        const angle=1.14*door,release=smooth(.068,.135+.027*lag,t)
        contact.set(-.113-.049*(scale.y-1)-.03*release,.803,-.792-(.312-.04*lag)*release).applyAxisAngle(up,angle)
        contact.x-=.875;contact.z+=.939
        target.lerp(toRig(contact),handle)
      }
      if(hold){
        const link=driver?.joints[s<0?'shoulder.R':'elbow.R']
        if(link)frame.worldToLocal(link.getWorldPosition(contact))
        else toRig(sample(t,s<0?1:4,contact,other))
        contact.z-=.033/scale.z
        target.lerp(contact,hold)
      }
      arm.reach(target,-.53*handle-(s>0?.401:.115)*hold-.87*(1-Math.max(handle,hold)),
        .28+.47*handle+.55*hold,.66+.38*open,-s*.17*hold)
      arm.chain.capture()
      // Preserve an elbow bend at full extension and steer the forearm
      // below the window, including during the turn away from the handle.
      const {point,start:shoulder,rotation}=arm.chain,d=point.distanceTo(shoulder)
      if(d>.481)point.lerp(shoulder,1-(.481+.034*Math.tanh((d-.481)/.034))/d)
      arm.chain.solve(point,rotation,pole.set(s*(.686+.28*hold),-.657-.19*hold,-1.99+.5*hold))
    }
    for(const v of saved){
      if(v.side)v.bone.quaternion.slerp(v.base,1-(v.side<0?right:left))
      v.final.copy(v.bone.quaternion)
    }
    last.copy(hip.position);applied=true
  }
  return {apply,reset}
}
