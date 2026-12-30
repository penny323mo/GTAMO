import {Matrix4,Quaternion,Vector3,type SkinnedMesh} from 'three'
import {floorKeys,floorMeta} from './npc-floor-keys.ts'
import {clamp,mix,smooth,type Body} from './encounter-pose-ik.ts'
import type {ResponseOptions} from './npc-response.ts'
import type {ExchangeOptions} from './exchange.ts'
import type {StreetObstacle} from '../life/traffic.ts'
import type {GroundSample} from './locomotion.ts'

type Status='enabled'|'disabled'|'invalid'|'legacy'
export type NpcImpactOptions=ExchangeOptions&ResponseOptions&{
  floorTake?:true|false|'disabled'|'invalid'|'legacy'
  floorData?:Int16Array|null
  floorSupport?:boolean
  floorBrace?:boolean
  floorRise?:'prior'|'planted'|'extended'
  floorObstacles?:()=>readonly StreetObstacle[]
  onFloorStatus?:(status:Status)=>void
}
const {names,parents,stride,frames,check,clips}=floorMeta
function valid(data:Int16Array|null){
  if(!(data instanceof Int16Array)||data.length!==stride*frames)return false
  let hash=0
  for(const n of data)hash=(Math.imul(hash,31)+n)|0
  return hash===check
}
const verified=valid(floorKeys)

function plantedRise(mode:NpcImpactOptions['floorRise']){
  if(mode!==undefined||typeof location==='undefined')return mode==='planted'
  const query=new URLSearchParams(location.search)
  return query.get('diagnostics')==='1'&&query.get('rise')==='planted'
}

export function npcFloorTake(actor:Body,options?:NpcImpactOptions){
  const hip=actor.joints.pelvis!,frame=hip.parent! as SkinnedMesh
  const bones=frame.skeleton?.bones,mode=options?.floorTake
  const injected=options?.floorData
  const good=mode===true&&(injected===undefined?verified:valid(injected))&&
    bones?.length===names.length&&names.every((k,i)=>bones[i].name===k&&
      bones[i].parent===(parents[i]<0?frame:bones[parents[i]]))
  const status:Status=good?'enabled':mode===undefined||mode==='legacy'?'legacy':
    mode===false||mode==='disabled'?'disabled':'invalid'
  options?.onFloorStatus?.(status)
  if(!good)return {status}
  const data=injected?.slice()??floorKeys
  const entry=bones.map(()=>new Quaternion()),start=new Vector3()
  const q=new Quaternion(),r=new Quaternion(),target=new Vector3()
  let contact:ReturnType<typeof groundContact>|undefined
  const fitted=options?.floorSupport!==false
  const experimental=fitted&&plantedRise(options?.floorRise)
  const extended=fitted&&options?.floorRise==='extended'
  let fittedForLong=false
  // Hold the original pose clock through the palm push. The extra half
  // second belongs to the transfer onto both shoes, never to combat stun.
  function elapsedAt(t:number,u:number,long:boolean){
    if(!long)return t*110+u*60
    const age=t*110+u*90
    if(age<=134)return age
    if(age>=192)return age-30
    return 134+(age-134)*28/58
  }
  // The baked take spends most of its recovery sitting, then runs the last
  // 20 source frames in 24 ticks. Borrow from the seated draw-in so the
  // hips and knees have time to extend. Retiming pose and contacts together
  // keeps the ground fit, heading and culling sphere on the same sample.
  function clock(tick:number,planted:boolean,long:boolean){
    if(!planted||tick<=97||tick>=164)return tick
    // Keep the palm reachable through the first push. Advance the draw-in
    // after the shoulder clears the ground and spend that time in extension.
    const lead=3.4*smooth(long?110:97,129,tick)+5.1*smooth(133,142,tick)
    // Integral of a 4-tick linear velocity ramp into the slower phase.
    const ramp=(v:number)=>v<=-2?0:v<2?(v+2)*(v+2)/8:v
    return tick+lead-.425*(ramp(tick-142)-ramp(tick-162))
  }
  let captured=false,heading=0
  const offset=new Vector3()
  function reset(){captured=false}
  function sample(t:number,u:number,floor:(h:GroundSample|undefined,x:number,z:number)=>number,ground?:GroundSample,longPose=false,flinch?:(bone:typeof bones[number],target:Quaternion)=>void){
    const long=extended&&longPose,planted=experimental||long
    const elapsed=elapsedAt(t,u,long),tick=clock(elapsed,planted,long)
    if(long!==fittedForLong){
      contact=undefined;captured=false;fittedForLong=long
    }
    const support=contact??=groundContact(frame,fitted,planted,long,fitted&&!!options?.floorBrace)
    if(!captured||tick===0){
      start.copy(hip.position)
      for(let i=0;i<bones.length;i++)entry[i].copy(bones[i].quaternion)
      const plan=fitted?landing(frame,options?.floorObstacles?.(),planted):undefined
      heading=plan?.angle??0
      support.capture(heading,plan?.wall);captured=true
    }
    if(tick===0||tick>=170)return
    const f=clamp(tick/2,0,frames-1),j=Math.floor(f),v=f-j
    const a=j*stride,b=Math.min(j+1,frames-1)*stride
    const value=(k:number)=>mix(data[a+k],data[b+k],v)*.0001
    if(value(2)<1)options?.onSample?.(clips[0].name,mix(data[a],data[b],v)/100)
    if(value(2)>0)options?.onSample?.(clips[1].name,mix(data[a+1],data[b+1],v)/100)
    const enter=smooth(0,11,tick),out=smooth(151,170,tick)
    // Elbow and palm use their original cadence while supporting the
    // torso. Do not compress the free-arm swing to match the knee curve.
    const swing=planted?elapsed-3.6*smooth(130,145,elapsed)*(1-smooth(145,165,elapsed)):tick
    target.set(value(3),value(4),value(5))
    if(enter<1)target.lerp(start,1-enter)
    hip.position.lerp(target,1-out)
    for(let i=0;i<bones.length;i++){
      const k=6+i*4
      const at=planted&&i>=14?elapsed/2:i>=7&&i<=10?swing/2:f
      const first=Math.floor(at),last=Math.min(first+1,frames-1)
      q.fromArray(data,first*stride+k).normalize()
      q.slerp(r.fromArray(data,last*stride+k).normalize(),at-first)
      const blend=i<4?enter:smooth(0,17,tick)
      if(blend<1)q.slerp(entry[i],1-blend)
      if(i>0&&i<4)flinch?.(bones[i],q)
      bones[i].quaternion.slerp(q,1-out)
    }
    const angle=heading*weight(tick)
    if(angle){
      q.setFromAxisAngle(up,angle)
      hip.position.applyQuaternion(q);hip.quaternion.premultiply(q)
    }
    hip.position.y+=support.fit(tick,floor,ground,offset.set(0,0,0),elapsed)
    return true
  }
  return {status,sample,reset,offset,angle:(t:number,u:number)=>heading*weight(clock(elapsedAt(t,u,fittedForLong),experimental||fittedForLong,fittedForLong))}
}

const up=new Vector3(0,1,0)
// Both resident LODs share the .092 m ankle and the -.09 m rear tread.
const heelOffset=new Vector3(0,-.092,-.09)
const weight=(t:number)=>smooth(4,23,t)*(1-smooth(135,163,t))
// Each confirmed knockdown has one heading, independent of redraws and
// skipped ticks. Build a swept volume from the two verified takes without
// touching the live bones or advancing their animation callbacks.
function sweep(frame:SkinnedMesh){
  const local=frame.skeleton.bones.map(()=>new Matrix4()),q=new Quaternion()
  const p=new Vector3(),unit=new Vector3(1,1,1),parts=[]
  const radius=[.19,.17,.21,.17,.11,.09,.14,.09,.087,.065,.081,.11,.09,.14,.09,.087,.065,.081]
  for(let t=10;t<=158;t+=2){
    const k=t/2*stride,balls=[]
    let bottom=Infinity
    for(let i=0;i<names.length;i++){
      q.fromArray(floorKeys,k+6+4*i).normalize()
      if(i)p.copy(frame.skeleton.bones[i].position)
      else p.fromArray(floorKeys,k+3).multiplyScalar(.0001)
      local[i].compose(p,q,unit)
      if(i)local[i].premultiply(local[parents[i]])
      p.set(0,i===3?.13:0,i===6||i===13?.049:0).applyMatrix4(local[i])
      balls.push({x:p.x,y:p.y,z:p.z,r:radius[i]})
      bottom=Math.min(bottom,p.y-radius[i])
    }
    for(const ball of balls)ball.y-=bottom
    parts.push({t,amount:weight(t),balls})
  }
  return parts
}
let travel:ReturnType<typeof sweep>|undefined
type Wall={normal:Vector3;limit:number;edge:Float64Array;rise?:true}
function landing(frame:SkinnedMesh,items?:readonly StreetObstacle[],planted=false):{angle:number;wall?:Wall}|undefined{
  if(!items?.length)return
  const root=frame.parent!,build=frame.scale.x,height=frame.scale.y
  const obstacles=[]
  let wall:Wall|undefined
  for(const b of items){
    const base=(b.base??0)-root.position.y,top=base+(b.height??32)
    if(base>=1.95||top<=0||!(top>base&&b.width>0&&b.depth>0))continue
    const x=root.position.x-b.x,z=root.position.z-b.z,w=b.width/2,d=b.depth/2
    if(Math.abs(x)>w+d+2||Math.abs(z)>w+d+2)continue
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw),u=x*c-z*s,v=x*s+z*c
    if(Math.abs(u)>w+1.8||Math.abs(v)>d+1.8)continue
    const angle=root.rotation.y-b.yaw
    obstacles.push({u,v,w,d,base,top,angle})
    // Only a continuous wall at this height can support the fall.
    // A narrow post must be cleared at its side instead.
    if(base>.05||top<1.7)continue
    const side=d-Math.abs(v)>1.8,span=w-Math.abs(u)>1.8
    if(!side&&!span)continue
    const clear=side?Math.abs(u)-w:Math.abs(v)-d
    if(clear<.35||clear>.85||wall&&wall.limit<(clear-.02)/build)continue
    const normal=side?new Vector3(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(-Math.sign(u)):
      new Vector3(-Math.sin(angle),0,Math.cos(angle)).multiplyScalar(-Math.sign(v))
    if(normal.z<-.1)wall={normal,limit:(clear-.02)/build,edge:new Float64Array(names.length)}
  }
  if(!obstacles.length)return
  const path=travel??=sweep(frame)
  // Try the smallest glancing deflection first. Never reverse the strike,
  // displace the route or change its facing. If both sides are confined,
  // prefer the least overlap across the whole fall and return.
  let best=Infinity,turn=0
  for(let i=0;i<=36;i++){
    const angle=Math.ceil(i/2)*(i%2?1:-1)*Math.PI/36
    let cost=0
    for(const b of obstacles)for(const part of path){
      const a=b.angle+angle*part.amount,c=Math.cos(a)*build,s=Math.sin(a)*build
      for(const p of part.balls){
        if((p.y+p.r)*height<b.base||(p.y-p.r)*height>b.top)continue
        const dx=Math.abs(b.u+c*p.x+s*p.z)-b.w,dz=Math.abs(b.v+c*p.z-s*p.x)-b.d
        const overlap=p.r*build+.055-Math.max(dx,dz)
        if(overlap>0)cost+=overlap*overlap
      }
    }
    if(cost===0){turn=angle;break}
    if(cost<best){best=cost;turn=angle}
  }
  // The two takes share a landing, but the retimed forearms pass wider
  // as the body turns upright. A nearby post can be clear on the way
  // down and catch the wrist on the way up. Reserve a separating plane
  // only on the open side of the chosen fall. A real wall takes priority.
  if(planted&&!wall)for(const b of obstacles){
    if(b.base>.05||b.top<.35||Math.abs(b.u)>b.w+.9||Math.abs(b.v)>b.d+.9)continue
    const distance=Math.hypot(b.u,b.v)
    if(!distance)continue
    // Subtract the box support radius along the centre line, including
    // both half extents when the resident approaches a rotated corner.
    const clear=distance-(Math.abs(b.u)*b.w+Math.abs(b.v)*b.d)/distance
    const limit=(clear-.02)/build
    if(clear<.35||clear>.9||wall&&wall.limit<=limit)continue
    const normal=new Vector3(-b.u/distance,0,-b.v/distance).applyAxisAngle(up,-b.angle)
    if(normal.x*Math.sin(turn)+normal.z*Math.cos(turn)<-.15)continue
    wall={normal,limit,rise:true,edge:new Float64Array(names.length)}
  }
  return {angle:turn,wall}
}

// Evaluate skin height after a seek. Only a nearby wall needs both
// horizontal rows as well. The caller owns culling and GroundSample.
// The resident surface spans 24 mm. A former driver's floor accepts
// heights up to 14 cm either side of its actual street position.
function groundContact(frame:SkinnedMesh,fitted:boolean,planted:boolean,long:boolean,brace:boolean){
  const {bones,boneInverses}=frame.skeleton
  const local=bones.map(()=>new Matrix4()),rows=bones.map(()=>new Matrix4())
  const unit=new Vector3(1,1,1),right=new Vector3(),tilt=new Quaternion()
  const low=new Float64Array(bones.length),limbs=[4,7,11,14].map(i=>contactLimb(frame,i,fitted,planted,long))
  let heights=new Float32Array(0),heading=0,wall:Wall|undefined,rise:Wall|undefined
  function update(){
    for(let i=0;i<bones.length;i++){
      local[i].compose(bones[i].position,bones[i].quaternion,unit)
      if(parents[i]>=0)local[i].premultiply(local[parents[i]])
      rows[i].multiplyMatrices(local[i],boneInverses[i])
    }
  }
  let catchHeel=false
  function capture(angle:number,plane?:Wall){
    // A close wall may move the whole body to clear an elbow. Keep
    // that solve and wide deflections in charge of their own contacts.
    catchHeel=brace&&(!plane||!!plane.rise)&&Math.abs(angle)<=Math.PI/4
    heading=angle
    rise=plane?.rise?plane:undefined
    wall=rise?undefined:plane
    update()
    for(const limb of limbs)limb.capture(local,angle,wall,catchHeel)
  }
  function measure(){
    update()
    const {position:p,skinIndex:ids,skinWeight:w}=frame.geometry.attributes
    if(heights.length<p.count)heights=new Float32Array(p.count)
    low.fill(Infinity);wall?.edge.fill(-Infinity)
    let min=Infinity
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),m=rows[ids.getX(i)].elements
      let h=w.getX(i)*(m[1]*x+m[5]*y+m[9]*z+m[13])
      if(w.getY(i)){
        const n=rows[ids.getY(i)].elements
        h+=w.getY(i)*(n[1]*x+n[5]*y+n[9]*z+n[13])
      }
      const k=ids.getX(i)
      if(wall){
        let px=w.getX(i)*(m[0]*x+m[4]*y+m[8]*z+m[12])
        let pz=w.getX(i)*(m[2]*x+m[6]*y+m[10]*z+m[14])
        if(w.getY(i)){
          const n=rows[ids.getY(i)].elements
          px+=w.getY(i)*(n[0]*x+n[4]*y+n[8]*z+n[12])
          pz+=w.getY(i)*(n[2]*x+n[6]*y+n[10]*z+n[14])
        }
        wall.edge[k]=Math.max(wall.edge[k],px*wall.normal.x+pz*wall.normal.z)
      }
      low[k]=Math.min(low[k],h);heights[i]=h;min=Math.min(min,h)
    }
    return min
  }
  function fit(t:number,floor:(h:GroundSample|undefined,x:number,z:number)=>number,ground:GroundSample|undefined,offset:Vector3,elapsed:number){
    const {position:p,skinIndex:ids,skinWeight:w}=frame.geometry.attributes
    // The free hand can lead the motion, but the supporting hand carries
    // weight until the original contact ends on the simulation clock.
    const hand=planted?elapsed:t
    if(rise)wall=elapsed>130?rise:undefined
    if(fitted&&(t>=68||catchHeel&&t<12)){
      update()
      for(let i=0;i<limbs.length;i++)limbs[i].orient(local,i%2?hand:t)
    }
    let min=measure()
    // The captured mannequin has no hood or sling. Bring the nape down
    // against the road after the bounce, using this resident's own hair.
    const settle=smooth(43,57,t)*(1-smooth(94,108,t))
    if(settle&&low[3]>min+.018){
      const angle=settle*clamp((low[3]-min-.018)/.57,0,.265)
      right.set(1,0,0).applyAxisAngle(up,heading).applyQuaternion(tilt.copy(bones[0].quaternion).invert())
      bones[1].quaternion.premultiply(tilt.setFromAxisAngle(right,-angle))
      min=measure()
    }
    if(t<(catchHeel?32:20)||t>37||wall){
      for(let i=0;i<limbs.length;i++)limbs[i].fit(local,low,min,i%2?hand:t,rise?undefined:wall)
      min=measure()
    }
    // After fitting the limbs, only the residual penetration of the
    // actual skin can displace the pelvis. Keep the loaded shoe on its
    // original patch and remeasure the surface under the changed pose.
    if(wall){
      // Ease in only the skin constraint after the palm push. Giving a
      // post the wall's arm pin would fold the elbow during the release.
      const {normal}=wall,edge=Math.max(...wall.edge)
      const limit=wall.limit+(rise?.4*(1-smooth(130,142,elapsed)):0)
      if(edge>limit){
        const shift=edge-limit
        bones[0].position.add(offset.copy(normal).multiplyScalar(-shift))
        update()
        if(t>=124)limbs[2].holdSole(local,normal,shift*smooth(124,135,t))
        if(planted&&t>=119&&t<160)limbs[0].holdSole(local,normal,shift*(1-smooth(144,160,t)))
        min=measure()
      }
    }
    if(!ground)return .001-min
    const resident=frame.parent?.userData.role==='resident'
    const above=(resident?.024:.14)/frame.scale.y
    const limit=min+(resident?.025:.281)/frame.scale.y
    let gap=Infinity
    for(let i=0;i<p.count;i++)if(heights[i]<=limit&&heights[i]<=gap+above){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),m=rows[ids.getX(i)].elements
      let px=w.getX(i)*(m[0]*x+m[4]*y+m[8]*z+m[12])
      let pz=w.getX(i)*(m[2]*x+m[6]*y+m[10]*z+m[14])
      if(w.getY(i)){
        const n=rows[ids.getY(i)].elements
        px+=w.getY(i)*(n[0]*x+n[4]*y+n[8]*z+n[12])
        pz+=w.getY(i)*(n[2]*x+n[6]*y+n[10]*z+n[14])
      }
      gap=Math.min(gap,heights[i]-floor(ground,px,pz))
    }
    return .001-gap
  }
  return {fit,capture}
}

// Preserve the recorded bend plane and axial roll while fitting the end of
// a limb. Rotating from the bind direction alone erases the turned forearms.
function contactLimb(frame:SkinnedMesh,upper:number,fitted:boolean,planted:boolean,long:boolean){
  const rear=planted&&upper===4
  const bones=frame.skeleton.bones
  const a=bones[upper],b=bones[upper+1],c=bones[upper+2]
  const first=b.position.length(),second=c.position.length()
  const point=new Vector3(),joint=new Vector3(),end=new Vector3(),goal=new Vector3()
  const axis=new Vector3(),bend=new Vector3(),part=new Vector3(),mid=new Vector3(),across=new Vector3()
  const swing=new Quaternion(),one=new Quaternion(),two=new Quaternion(),tip=new Quaternion()
  const arm=a.name.startsWith('shoulder'),left=a.name.endsWith('.L'),s=left?1:-1
  const entry=new Vector3(),place=new Vector3(),flat=new Quaternion(),open=new Quaternion()
  const heel=new Vector3(),rest=new Quaternion(),depart=new Vector3()
  const pivot=new Vector3(),stamp=new Vector3()
  let fall=false
  const palm=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
    new Vector3(0,s,0),new Vector3(0,0,-1),new Vector3(-s,0,0)))
  // A neutral wrist rests only on the thumb. The measured palm plane
  // passes through the heel of the hand, thumb pad and open fingertips.
  palm.multiply(new Quaternion().setFromAxisAngle(up,s*.21))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-s*.216))
  let pinned=0
  function capture(local:Matrix4[],angle:number,wall:Wall|undefined,carry:boolean){
    fall=carry&&!arm
    pinned=0
    // The free arm sweeps widest between the first impact and the
    // clip bridge. Anticipate the pinch before the elbow hits the wall.
    if(wall&&arm&&!left&&travel){
      const n=part.copy(wall.normal).applyAxisAngle(up,-angle)
      for(const step of travel)if(step.t>=38&&step.t<=94){
        const hand=step.balls[upper+3]
        const peak=hand.x*n.x+hand.z*n.z+hand.r-wall.limit
        pinned=Math.max(pinned,smooth(.04,.22,peak))
      }
    }
    entry.setFromMatrixPosition(local[upper+2])
    if(arm){
      place.set(left?.345:-.397,0,left?-.617:-.735).applyAxisAngle(up,angle)
      flat.setFromAxisAngle(up,angle+s*.55).multiply(palm)
    }else{
      flat.setFromRotationMatrix(local[upper+2])
      if(fall)pivot.copy(heelOffset).applyMatrix4(local[upper+2])
      // Read the resting heel and the outside step from the exact poses
      // either side of the clip bridge. A seek can skip these frames.
      for(const tick of fall?[left?12:20,74,122]:[74,122]){
        const k=tick/2*stride
        one.setFromAxisAngle(up,angle)
        goal.fromArray(floorKeys,k+3).multiplyScalar(.0001).applyQuaternion(one)
        for(const i of [0,upper,upper+1,upper+2]){
          if(i)goal.add(part.copy(bones[i].position).applyQuaternion(one))
          one.multiply(tip.fromArray(floorKeys,k+6+i*4).normalize())
        }
        if(tick<=20){stamp.copy(heelOffset).applyQuaternion(one).add(goal)}
        else if(tick===74){heel.copy(goal);rest.copy(one)}
        else if(rear){
          // Put the heel under the seated hip, behind the front shoe.
          // The source ankle splays out beside the body on the street rig.
          depart.copy(goal)
          place.set(-.245,0,-.285).applyAxisAngle(up,angle)
        }else place.copy(goal)
      }
    }
  }
  // Carry an open palm and the entire sole, not just the wrist or ankle.
  // Resolve the surface height again with this orientation before IK.
  function orient(local:Matrix4[],t:number){
    if(fall&&t<12){
      // Start the heel roll without twisting the tread across the road.
      // Keep the measured normal as the toe comes off the ground.
      const pressure=1-smooth(5,12,t)
      tip.setFromRotationMatrix(local[upper+2])
      point.copy(up).applyQuaternion(flat)
      axis.copy(up).applyQuaternion(tip)
      tip.slerp(one.setFromUnitVectors(point,axis).multiply(flat),pressure)
      c.quaternion.setFromRotationMatrix(local[upper+1]).invert().multiply(tip)
      return
    }
    const amount=arm?smooth(100,116,t)*(1-smooth(left?137:122,left?149:132,t)):
      smooth(left?108:98,left?128:117,t)*(1-smooth(164,170,t))
    const held=hold(t)
    if(!amount&&!held)return
    tip.setFromRotationMatrix(local[upper+2]).slerp(rest,held).slerp(flat,amount)
    c.quaternion.setFromRotationMatrix(local[upper+1]).invert().multiply(tip)
    if(arm)bones[upper+3].quaternion.slerp(open,amount)
  }
  function hold(t:number){
    return fitted&&!arm?smooth(68,74,t)*(1-smooth(left?103:88,left?120:106,t)):0
  }
  function fit(local:Matrix4[],low:Float64Array,min:number,t:number,wall?:Wall){
    const anchor=arm?Math.min(low[upper+2],low[upper+3]):low[upper+2]
    const contact=arm?smooth(40,51,t)*(1-smooth(left?135:122,left?142:130,t)):
      smooth(left?49:55,left?56:63,t)*(1-smooth(left||rear?164:131,left||rear?169:139,t))
    const release=left?(planted?134:fitted?137:135):122
    const brace=arm?smooth(107,119,t)*(1-smooth(release,left?(planted?147:143):129,t)):0
    const pin=arm?0:1-smooth(left?4:8,left?17:20,t)+smooth(left?124:rear?146:149,left?135:161,t)
    // Keep the rear sole loaded through the palm release. Lift it before
    // the closing step and land directly on the stance used by the pivot.
    const step=fitted&&!arm&&!left?smooth(100,119,t)*(rear?1:1-smooth(143,157,t)):0
    const air=!fitted?0:arm?(left?.165:.12)*smooth(77,left?90:87,t)*(1-smooth(102,116,t))+
        (left?.069*smooth(134,141,t)*(1-smooth(144,153,t)):0):
      left?.08*smooth(103,116,t)*(1-smooth(119,134,t)):
      .071*smooth(88,101,t)*(1-smooth(106,119,t))+.066*smooth(rear?146:134,rear?151:144,t)*(1-smooth(rear?151:150,161,t))
    const load=!fall?0:1-smooth(left?20:21,left?32:30,t)
    if(!wall&&contact===0&&pin===0&&!air&&!step&&!load)return
    point.setFromMatrixPosition(local[upper])
    joint.setFromMatrixPosition(local[upper+1])
    end.setFromMatrixPosition(local[upper+2])
    goal.copy(end)
    goal.y-=(anchor-min-.002)*contact
    if(air)goal.y+=air
    if(arm){
      goal.x=mix(end.x,place.x,brace)
      goal.z=mix(end.z,place.z,brace)
    }else{
      const held=hold(t)
      // The extended option preserves the fall. Redirect the ankle only
      // while the shin is returning under the seated body, before landing.
      const landing=long&&rear&&t<119?across.copy(depart).lerp(place,smooth(110,119,t)):place
      goal.x=mix(mix(mix(end.x,heel.x,held),landing.x,step),entry.x,pin)
      goal.z=mix(mix(mix(end.z,heel.z,held),landing.z,step),entry.z,pin)
      if(load){
        // Follow the same material point through each heel roll, even
        // when seeking. Transfer between anchors while the shoe is up.
        const dot=part.copy(heelOffset).applyMatrix4(local[upper+2])
        const hold=across.copy(pivot).lerp(stamp,left?smooth(5,12,t):smooth(12,20,t))
        goal.x=mix(goal.x,end.x+hold.x-dot.x,load)
        goal.z=mix(goal.z,end.z+hold.z-dot.z,load)
      }
    }
    const pressure=pinned*smooth(30,41,t)*(1-smooth(94,113,t))
    if(wall){
      const {edge,normal,limit}=wall
      const extent=arm?Math.max(edge[upper+2],edge[upper+3]):edge[upper+2]
      const overlap=extent+normal.dot(goal)-normal.dot(end)-limit
      const shift=overlap>.04?overlap:Math.max(0,overlap+.04)**2/.16
      if(!pressure&&!shift&&!contact&&!pin&&!air&&!step&&edge[upper+1]<=limit)return
      goal.addScaledVector(normal,-shift)
      if(pressure)goal.y+=.355*pressure*smooth(74,86,t)*(1-smooth(87,101,t))
    }
    if(pressure){
      // The hand crosses above the elbow. Ease out the last 42 mm of
      // extension to keep the bend plane defined near a straight arm.
      const d=goal.distanceTo(point),max=first+second-.042
      if(d>max)goal.lerp(point,(d-max-.042*Math.tanh((d-max)/.042))/d*pressure*smooth(70,82,t)*(1-smooth(92,96,t)))
    }
    solve(local,min,wall,pressure,load*smooth(12,19,t))
  }
  function holdSole(local:Matrix4[],normal:Vector3,shift:number){
    point.setFromMatrixPosition(local[upper])
    joint.setFromMatrixPosition(local[upper+1])
    end.setFromMatrixPosition(local[upper+2])
    goal.copy(end).addScaledVector(normal,shift)
    solve(local,0)
  }
  function solve(local:Matrix4[],min:number,wall?:Wall,pressure=0,kneel=0){
    axis.subVectors(goal,point)
    const distance=clamp(axis.length(),Math.abs(first-second)+.0001,first+second-.0001)
    axis.normalize()
    const along=(first*first-second*second+distance*distance)/(2*distance)
    const height=Math.sqrt(Math.max(0,first*first-along*along))
    part.subVectors(end,point).normalize()
    bend.subVectors(joint,point).projectOnPlane(part)
    bend.applyQuaternion(swing.setFromUnitVectors(part,axis)).normalize()
    if(kneel){
      // Keep a folding knee above its heel. The recorded pole points
      // outwards near full extension on the longer original stride.
      part.copy(up).projectOnPlane(axis).normalize()
      bend.lerp(part,kneel*.65).normalize()
    }
    if(arm){
      // The elbow may need to open to keep the cuff off the pavement.
      const floor=min+.073
      const y=(floor-point.y-axis.y*along)/height
      if(bend.y<y&&Math.abs(axis.y)<.9999){
        part.set(0,1,0).projectOnPlane(axis).normalize()
        across.crossVectors(axis,part)
        const u=clamp(y/part.y,-1,1),side=across.dot(bend)<0?-1:1
        bend.copy(part).multiplyScalar(u).addScaledVector(across,side*Math.sqrt(1-u*u))
      }
    }
    if(wall&&pressure){
      // Interpolate the bend angle relative to the pavement, so a
      // folding forearm cannot flip through the ground at a pole change.
      part.copy(up).projectOnPlane(axis).normalize()
      across.crossVectors(axis,part)
      const from=Math.atan2(bend.dot(across),bend.dot(part))
      mid.copy(up).addScaledVector(wall.normal,-.61)
      const to=Math.atan2(mid.dot(across),mid.dot(part))
      bend.copy(part).applyAxisAngle(axis,mix(from,to,pressure))
    }
    mid.copy(point).addScaledVector(axis,along).addScaledVector(bend,height)
    goal.copy(point).addScaledVector(axis,distance)
    one.setFromRotationMatrix(local[upper])
    two.setFromRotationMatrix(local[upper+1])
    tip.setFromRotationMatrix(local[upper+2])
    one.premultiply(swing.setFromUnitVectors(part.subVectors(joint,point).normalize(),axis.subVectors(mid,point).normalize()))
    two.premultiply(swing.setFromUnitVectors(part.subVectors(end,joint).normalize(),axis.subVectors(goal,mid).normalize()))
    a.quaternion.setFromRotationMatrix(local[arm?2:0]).invert().multiply(one)
    b.quaternion.copy(one).invert().multiply(two)
    c.quaternion.copy(two).invert().multiply(tip)
  }
  return {capture,fit,orient,holdSole}
}
