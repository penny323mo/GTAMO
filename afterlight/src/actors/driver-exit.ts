import {Euler,Quaternion,Vector3} from 'three'
import {Chain,clamp,mix,smooth} from './encounter-pose-ik.ts'
import {mounts} from './mounts.ts'
import {resetMotion} from './locomotion.ts'
import type {createPerson} from './person.ts'

type Person=ReturnType<typeof createPerson>
type Track=readonly (readonly number[])[]
// Monotone cubic tangents preserve a planted interval and do not brake at
// every intermediate waypoint. Each column has its own changes of direction.
export function sample(keys:Track,t:number,k:number){
  let i=0
  while(i<keys.length-1&&t>keys[i+1][0])i++
  const a=keys[i],b=keys[i+1]
  if(!b||t<=a[0])return a[k]
  const h=b[0]-a[0],u=(t-a[0])/h,d=(b[k]-a[k])/h
  function tangent(p:readonly number[],q:readonly number[]){
    const r=(q[k]-p[k])/(q[0]-p[0])
    return r*d>0?2*r*d/(r+d):0
  }
  const m=i?tangent(keys[i-1],a):0,n=keys[i+2]?tangent(b,keys[i+2]):0
  return a[k]+h*u*(m+u*(3*d-2*m-n+u*(m+n-2*d)))
}

// Phase, local X/Z, heading, unscaled hip height and spinal flexion.
// The head ducks under the roof before the hips pass the door jamb.
const seat=mounts.car.seat
const route=[
  [.13,seat[0],seat[2],0,.514,mounts.car.lean],
  [.20,-.424,.123,-.085,.511,.096],[.245,-.488,.161,-.55,.523,.38],
  [.30,-.635,.202,-1.077,.558,.667],[.365,-.875,.193,-1.48,.608,.615],
  [.43,-1.106,.086,-1.855,.683,.38],[.49,-1.288,-.053,-2.25,.731,.219],
  [.55,-1.407,-.237,-2.652,.767,.30],[.61,-1.476,-.461,-2.899,.658,.769],
  [.69,-1.514,-.752,-3.037,.509,1.458],[.745,-1.527,-.899,-3.065,.564,1.298],
  [.824,-1.548,-1.115,-3.112,.693,.729],[.919,-1.57,-1.415,-Math.PI,.855,.272],
  [1,-1.58,-1.65,-Math.PI,.922,.026]
]
export function driverLocal(t:number){
  if(!Number.isFinite(t))t=0
  return {x:sample(route,t,1),y:0,z:sample(route,t,2),yaw:sample(route,t,3)}
}

// Car-local ankle paths. The foot nearer the door goes over the sill first.
// Columns are phase, X, Z, sole clearance, heading and toe-down pitch.
const right=[
  [.17,-.51,.70,.396,0,0],[.238,-.596,.544,.45,-.471,0],
  [.294,-.834,.342,.451,-1.038,0],[.355,-1.108,.197,.363,-1.486,0],
  [.42,-1.282,-.074,.164,-2.17,0],[.492,-1.342,-.289,0,-2.633,0],
  [.574,-1.342,-.289,0,-2.633,0],[.695,-1.342,-.289,0,-2.88,1.044],
  [.755,-1.342,-.289,0,-2.91,1.025],[.825,-1.385,-.823,.139,-3,.562],
  [.895,-1.465,-1.495,.012,-3.064,.071],[.926,-1.47,-1.585,0,-3.067,0],
  [1,-1.47,-1.585,0,-3.067,0]
]
const left=[
  [.17,-.31,.7,.396,0,0],[.247,-.368,.636,.435,-.236,0],
  [.311,-.73,.487,.456,-.809,0],[.382,-1.117,.374,.449,-1.257,0],
  [.444,-1.309,.241,.352,-1.667,0],[.51,-1.492,.01,.227,-2.126,0],
  [.571,-1.612,-.511,.13,-2.755,.042],[.642,-1.669,-1.032,0,-3.103,0],
  [.894,-1.669,-1.032,0,-3.103,0],[.94,-1.701,-1.37,.097,-3.129,.176],
  [1,-1.69,-1.716,0,-3.19,0]
]

// Wrist offsets from the pelvis in skeleton space. The trailing hand
// reaches down to take the fall while the free arm counterbalances.
const brace=[
  [.12,-.171,.413,.292],[.23,-.223,.351,.283],[.323,-.211,.291,.456],
  [.43,-.256,.254,.485],[.545,-.313,.153,.42],[.622,-.329,-.161,.517],
  [.696,-.287,-.375,.397],[.741,-.3,-.354,.314],[.849,-.274,-.026,.21],
  [1,-.265,-.035,.071]
]
const balance=[
  [.16,.171,.413,.292],[.294,.16,.331,.352],[.386,.159,.184,.313],
  [.455,.248,.183,.229],[.56,.487,.294,.129],[.671,.567,.192,.231],
  [.769,.489,.15,.384],[.897,.364,.021,.254],[1,.264,-.034,.07]
]

/** Reparent the same driver's root from car.seat to car.root before applying.
 * The first pose retains steering, and reset prepares the driver for the seat. */
export function createDriverExit(person:Person){
  const {root,joints:j}=person,frame=j.pelvis.parent!,scale=frame.scale
  if(Math.abs(j.pelvis.position.y-.514)>.0001)
    person.pose({action:'drive',vehicle:'car',speed:0,time:0})
  const bones=Object.values(j),seated=bones.map(b=>b.quaternion.clone()),hip=j.pelvis.position.clone()
  person.pose({action:'idle',speed:0,time:0,phase:0})
  const upright=bones.map(b=>b.quaternion.clone()),end=j.pelvis.position.clone()
  resetMotion(person.motion)
  const sides=(['R','L'] as const).map(side=>({
    s:side==='R'?-1:1,foot:side==='R'?right:left,wrist:side==='R'?brace:balance,
    leg:new Chain(frame,j['thigh.'+side],j['knee.'+side],j['foot.'+side]),
    arm:new Chain(frame,j['shoulder.'+side],j['elbow.'+side],j['hand.'+side]),
    grip:j['grip.'+side],thigh:j['thigh.'+side],knee:j['knee.'+side]
  }))
  const target=new Vector3(),pole=new Vector3(),rotation=new Quaternion(),angles=new Euler()
  function reset(){
    root.position.set(0,0,0);root.rotation.set(0,0,0)
    j.pelvis.position.copy(hip)
    bones.forEach((b,i)=>b.quaternion.copy(seated[i]))
  }
  function apply(time:number){
    const t=clamp(Number.isFinite(time)?time:0),p=driverLocal(t)
    reset()
    root.position.set(p.x,0,p.z);root.rotation.y=p.yaw
    if(t<=.13)return
    const h=sample(route,t,4),lean=sample(route,t,5)
    const braceWeight=smooth(.536,.687,t)*(1-smooth(.72,.85,t))
    const twist=smooth(.13,.246,t)*(1-smooth(.31,.505,t))
    j.pelvis.position.y=h
    j.spine.rotation.set(lean,-.17*twist,.155*braceWeight,'YXZ')
    j.chest.rotation.set(0,-.121*twist,.229*braceWeight,'YXZ')
    j.head.rotation.set(-lean*.574,-.523*twist,.07*braceWeight)
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(const {s,leg,arm,grip,foot,wrist} of sides){
      const dx=sample(foot,t,1)-p.x,dz=sample(foot,t,2)-p.z
      const toe=sample(foot,t,5),sole=sample(foot,t,3)
      const ankle=.092*Math.cos(toe)+.185*Math.sin(toe)
      target.set((cos*dx-sin*dz)/scale.x,sole/scale.y+ankle,(sin*dx+cos*dz)/scale.z)
      rotation.setFromEuler(angles.set(toe,sample(foot,t,4)-p.yaw,0,'YXZ'))
      leg.solve(target,rotation,pole.set(s*.077,.92*(1-smooth(.347,.476,t)),1))
      target.set(sample(wrist,t,1),h+sample(wrist,t,2),sample(wrist,t,3))
      const plant=s<0?braceWeight:0
      rotation.setFromEuler(angles.set(-.96+.72*plant+.76*smooth(.715,.964,t),0,s*.109))
      arm.solve(target,rotation,pole.set(s*.69,-1,-.45))
      grip.rotation.z=-s*.65*(1-smooth(.208,.444,t))
    }
    if(t<.245){
      const amount=smooth(.13,.245,t)
      bones.forEach((b,i)=>b.quaternion.slerp(seated[i],1-amount))
      j.pelvis.position.y=mix(hip.y,h,amount)
    }else if(t>.97){
      const amount=smooth(.97,1,t)
      bones.forEach((b,i)=>b.quaternion.slerp(upright[i],amount))
      j.pelvis.position.lerp(end,amount)
      // Joint-space blending can put a planted shoe slightly below grade.
      // Replant only that ankle, preserving the current knee bend plane.
      for(const {leg,thigh,knee} of sides){
        leg.capture()
        const normal=target.set(0,1,0).applyQuaternion(rotation.copy(leg.rotation).invert())
        const depth=normal.z<0?.191:.096
        const contact=.092*normal.y+.067*Math.abs(normal.x)+depth*Math.abs(normal.z)
        if(leg.point.y<contact){
          leg.point.y=contact
          pole.copy(knee.position).applyQuaternion(thigh.quaternion).applyQuaternion(j.pelvis.quaternion)
          leg.solve(leg.point,leg.rotation,pole)
        }
      }
    }
  }
  reset()
  return {apply,reset}
}
