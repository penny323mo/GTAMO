import {Quaternion,Vector3} from 'three'
import type {Motion} from './locomotion.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import {moves,type EncounterPose,type StrikeContact} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body,type Chain} from './encounter-pose-ik.ts'

/** Use world metres for the other person's waist and local metres for the
 * actual linked leg. The rolling sole at impact is 21.3 cm ahead of the ankle.
 * Keep a small bend in the knee and reserve leg length for lateral balance. */
export function kickPlan(cue:Pick<StrikeContact,'gap'|'rise'>,size:number){
  const waist=clamp(.985*size,.948+cue.rise,1.087+cue.rise)
  const ankleY=waist/size+.011,ankleZ=(cue.gap-.104)/size-.213
  const along=Math.sqrt(Math.max(0,.792**2-(ankleY-.857)**2))
  const drive=Math.max(.045,ankleZ-along)
  const reachable=Number.isFinite(drive)&&size>0&&along>.34&&drive<=1.063&&ankleZ>.017
  return {waist,ankleY,ankleZ,drive,reachable}
}


// One pose curve drives the IK and the collision sweep. Sample in the rig
// frame, then apply the current heading and body scale only at the query.
function kickPath(plan:ReturnType<typeof kickPlan>,side:number,stage:EncounterPose['stage'],t:number){
  const loading=stage==='windup',contact=stage==='active'
  const wind=(start:number,end:number,a:number,b:number)=>
    loading?smooth(start,end,t):contact?1:1-smooth(a,b,t)
  const step=wind(0,.418,.65,.99)
  const stride=.426*wind(.01,.475,.52,.972)+.574*wind(.406,.891,.18,.613)
  const opening=wind(.405,.715,.34,.636)
  const snap=loading?smooth(.584,1,t):contact?1-.018*smooth(.23,1,t):.982*(1-smooth(0,.36,t))
  const travel=plan.drive*stride,stepLength=Math.max(0,plan.drive-.156+side*.064)
  return {wind,stride,opening,travel,stepLength,
    plant:stepLength*step,raise:Math.min(.113,stepLength*.33)*Math.sin(step*Math.PI),
    pitch:.59*opening-.98*snap,x:side*(.043*opening-.167*snap),
    y:.487*opening+(plan.ankleY-.0884-.487)*snap,
    z:mix((.173+travel*.84)*opening,plan.ankleZ,snap)-side*.064*opening}
}

const [lead,active,recovery]=moves.kick
const pathTimes=Array.from({length:lead+active+recovery+1},(_,i)=>{
  const stage:EncounterPose['stage']=i<lead?'windup':i<lead+active?'active':'recovery'
  const t=i<lead?i/lead:i<lead+active?(i-lead)/active:(i-lead-active)/recovery
  return {stage,t}
})

// Rig-local limits measured over the rotating, skinned Trainers, including
// heel counter, instep and toe. Project both ends of each segment onto the
// obstacle's axes. Intersect their moving intervals on one common time axis.
function sweepShoe(path:ReturnType<typeof kickPath>[],side:number,leadFoot:boolean,
    a:number,u:number,v:number,w:number,halfX:number,halfY:number,halfZ:number){
  const limb=leadFoot?-side:side
  const c=Math.cos(a),s=Math.sin(a),ca=Math.cos(a+limb*.073),sa=Math.sin(a+limb*.073)
  let x=0,y=0,z=0,dx=0,dy=0,dz=0,pitch=0,lo=0,hi=1
  function clip(atStart:number,atEnd:number){
    if(atStart<0){
      if(atEnd<0)return false
      lo=Math.max(lo,atStart/(atStart-atEnd))
    }else if(atEnd<0)hi=Math.min(hi,atStart/(atStart-atEnd))
    return lo<=hi
  }
  for(let i=0;i<path.length;i++){
    const f=path[i],angle=leadFoot?0:f.pitch,cp=Math.cos(angle),sp=Math.sin(angle)
    const ax=limb*.108+(leadFoot?0:f.x),az=limb*.064+(leadFoot?f.plant:f.z)
    const centre=.043*cp+.022*sp,extent=.16*Math.abs(cp)+.111*Math.abs(sp)
    const nx=u+ax*c+az*s+centre*sa,ny=v+.0883712+(leadFoot?f.raise:f.y)+.022*cp-.043*sp
    const nz=w-ax*s+az*c+centre*ca
    const ex=halfX+.062*Math.abs(ca)+extent*Math.abs(sa)
    const ey=halfY+.111*Math.abs(cp)+.16*Math.abs(sp)
    const ez=halfZ+.062*Math.abs(sa)+extent*Math.abs(ca)
    if(i){
      // Bound the deviation of a rotating corner from its chord (r θ²/8).
      const margin=.002+.25*(angle-pitch)**2/8
      lo=0;hi=1
      if(clip(dx+x+margin,ex+nx+margin)&&clip(dx-x+margin,ex-nx+margin)&&
         clip(dy+y+margin,ey+ny+margin)&&clip(dy-y+margin,ey-ny+margin)&&
         clip(dz+z+margin,ez+nz+margin)&&clip(dz-z+margin,ez-nz+margin))return true
    }
    x=nx;y=ny;z=nz;dx=ex;dy=ey;dz=ez;pitch=angle
  }
  return false
}

/** A measured step-in. The standing foot plants before the opposite knee
 * unfolds, then the heel gathers before the support shoe returns to rest. */
export function createKickMotion(actor:Body,arms:readonly {arm:Arm;leg:Chain;s:number}[],shoe:Vector3){
  const j=actor.joints,hips=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
  const point=new Vector3(),up=new Vector3(0,1,0)
  const planted=new Quaternion(),yaw=new Quaternion()
  const motion=actor.motion as Motion|undefined
  const result={side:0,pitch:0,advance:0,lift:0,plant:0,raise:0}
  return (p:EncounterPose,cue:StrikeContact,size:number,boundary:number,side:number)=>{
    const plan=kickPlan(cue,size),t=p.stagePhase,dir=-side
    const path=kickPath(plan,side,p.stage,t),loading=p.stage==='windup'
    const {wind,stride,opening,travel,stepLength}=path
    const coil=loading?smooth(0,.251,t)*(1-smooth(.25,.64,t)):0
    const shift=wind(.06,.46,.55,.979)
    const turn=wind(.32,.94,.025,.691)
    const ready=p.stage==='recovery'?smooth(.51,.813,t):0
    result.side=side;result.plant=path.plant;result.raise=path.raise;result.pitch=path.pitch
    const bend=.137*Math.sin(stride*Math.PI)*Math.min(1,stepLength*1.42)
    // Braking can leave a trailing foot 40 cm behind, even at zero speed.
    // Gather the pelvis and both captured ankles into the contact stance.
    // Never write to the underlying gait or to its world-space foot locks.
    hips.position.y=mix(hips.position.y,.977,wind(.1,.69,.45,.91))
    hips.position.x+=dir*.081*shift
    hips.position.y-=.041+.017*opening+.028*coil+bend
    hips.position.z+=travel-.023*coil
    rotate(hips,0,dir*(.332*turn-.126*coil)+.065*ready,0)
    rotate(spine,.081-.162*opening-.085*turn,-dir*(.238*turn-.105*coil),dir*.084*shift)
    rotate(chest,.043-.119*opening,-dir*(.32*turn-.118*coil)+.087*ready,-dir*.033*shift)
    rotate(head,-.066+.204*opening,dir*.242*turn-.13*ready,-dir*.054*shift)
    for(const {s,arm,leg} of arms){
      const brace=s===side?wind(.147,.689,.476,.916):wind(.081,.46,.6,.959)
      const floor=s===side?undefined:motion?.[s>0?'L':'R']
      planted.setFromUnitVectors(up,floor?.normal??up).multiply(yaw.setFromAxisAngle(up,s*.073))
      point.set(0,.0883712,0).applyQuaternion(planted)
      point.x+=s*.108;point.z+=s*.064
      if(floor)point.y+=floor.sole.y-floor.previousLift
      leg.point.lerp(point,brace)
      leg.rotation.slerp(planted,brace)
      const sweep=s===side?turn:0
      point.set(s*(.181+.227*sweep)+dir*.05*shift,1.442-.218*sweep-bend,
        Math.min(boundary,travel+.273+.071*sweep-.095*opening+(s<0?.071:-.012)*ready))
      arm.reach(point,1.18-.6*sweep,.98,.43+.52*sweep,-s*.22)
    }
    // Idle ankles start on opposite sides of the root in depth. Compensate
    // once and keep the toe line on the contact bearing for either leg.
    shoe.set(path.x,path.y,path.z)
    return result
  }
}

/** Check both the toe line and the lower advance. A single horizontal chest
 * ray misses seat backs, rails and narrow obstacles by the support leg. */
export function kickBarrier(scene:Pick<Physics,'sight'>&Partial<Pick<Physics,'visitSolids'>>,p:Vec3,
    cue:Pick<StrikeContact,'gap'|'rise'|'yaw'>,size:number,side=-1){
  const plan=kickPlan(cue,size)
  const s=Math.sin(cue.yaw),c=Math.cos(cue.yaw)
  let limit=Infinity
  if(scene.visitSolids){
    // Query the live district on every combat tick, but only construct the
    // trajectory when the broad phase finds a possible street obstruction.
    const mid=cue.gap/2,h=Math.max(plan.waist,1.12*size)+.23*size,pad=.42*size
    let path:ReturnType<typeof kickPath>[]|undefined
    scene.visitSolids({x:p.x+mid*s,y:p.y+h/2,z:p.z+mid*c},
      {x:mid*Math.abs(s)+pad,y:h/2,z:mid*Math.abs(c)+pad},box=>{
        const base=box.base??0,height=box.height??32
        if(base+height<=p.y+.004||base>=p.y+h)return
        const angle=cue.yaw-box.yaw,sb=Math.sin(box.yaw),cb=Math.cos(box.yaw)
        const x=p.x-box.x,z=p.z-box.z
        const u=(x*cb-z*sb)/size,w=(x*sb+z*cb)/size,v=(p.y-base-height/2)/size
        const hx=box.width/(2*size),hy=height/(2*size),hz=box.depth/(2*size)
        path??=pathTimes.map(({stage,t})=>kickPath(plan,side,stage,t))
        if(sweepShoe(path,side,false,angle,u,v,w,hx,hy,hz)||sweepShoe(path,side,true,angle,u,v,w,hx,hy,hz)){
          const ca=Math.cos(angle),sa=Math.sin(angle)
          const face=-(u*sa+w*ca+hx*Math.abs(sa)+hz*Math.abs(ca))*size
          limit=Math.min(limit,Math.max(0,face))
        }
      })
  }
  // Retain the existing low and high line checks for moving traffic,
  // torso clearance and sight-only implementations.
  const strip=(height:number,length:number,half:number)=>{
    for(let i=-1;i<=1;i++){
      const k=half*i,x=p.x+k*c,z=p.z-k*s,y=p.y+height
      const d=scene.sight({x,y,z},{x:x+length*s,y,z:z+length*c})
      if(d+.004<length)limit=Math.min(limit,d)
    }
  }
  strip(plan.waist,cue.gap,.071*size)
  strip((plan.waist+.854*size)*.5,cue.gap,.054*size)
  strip(.232*size,Math.min(cue.gap,(plan.drive+.214)*size),.12*size)
  return limit
}
