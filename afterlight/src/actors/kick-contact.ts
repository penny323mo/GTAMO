import {Quaternion,Vector3} from 'three'
import {kickSupport,kickTake} from './kick-take.ts'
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
function kickPhase(stage:EncounterPose['stage'],t:number){
  const loading=stage==='windup',contact=stage==='active'
  const wind=(start:number,end:number,a:number,b:number)=>
    loading?smooth(start,end,t):contact?1:1-smooth(a,b,t)
  const step=wind(0,kickSupport.planted,kickSupport.returning,.99)
  const stride=.426*wind(.01,.475,.52,.972)+.574*wind(.406,.891,.18,.613)
  const opening=wind(.405,.715,.34,.636)
  return {wind,stride,opening,step,lift:Math.sin(step*Math.PI),take:kickTake(stage,t,true)}
}

function shoePoint(){
  return {travel:0,stepLength:0,plant:0,raise:0,pitch:0,x:0,y:0,z:0}
}
type ShoePoint=ReturnType<typeof shoePoint>
type KickPlan=ReturnType<typeof kickPlan>

function kickPath(out:ShoePoint,plan:KickPlan,side:number,phase:ReturnType<typeof kickPhase>){
  const {stride,step,lift,take}=phase
  out.travel=plan.drive*stride
  out.stepLength=Math.max(0,plan.drive-.156+side*.064)
  out.plant=out.stepLength*step
  out.raise=Math.min(.113,out.stepLength*.33)*lift
  out.x=-side*(.124*take.reach+take.lateral)
  out.y=(plan.ankleY-.0884)*take.height
  out.z=(plan.ankleZ-side*.064)*take.reach+out.travel*(take.knee-take.reach)
  out.pitch=Math.min(take.pitch,out.y/.23)
}

// Only these normalized samples are shared. Scale into one query-local point,
// so a moving target cannot allocate a new table or invalidate an outer sweep.
function samplePhases(){
  const [lead,active,recovery]=moves.kick
  return Object.freeze(Array.from({length:lead+active+recovery+1},(_,i)=>{
    const stage:EncounterPose['stage']=i<lead?'windup':i<lead+active?'active':'recovery'
    const t=i<lead?i/lead:i<lead+active?(i-lead)/active:(i-lead-active)/recovery
    const phase=kickPhase(stage,t)
    const {pitch}=Object.freeze(phase.take)
    return Object.freeze({...phase,cp:Math.cos(pitch),sp:Math.sin(pitch)})
  }))
}
type ShoePath=ReturnType<typeof samplePhases>
let phases:ShoePath|undefined
function sweepPath(){
  return phases??=samplePhases()
}

// Rig-local limits measured over the rotating, skinned Trainers, including
// heel counter, instep and toe. Project both ends of each segment onto the
// obstacle's axes. Intersect their moving intervals on one common time axis.
function sweepShoe(path:ShoePath,f:ShoePoint,plan:KickPlan,side:number,leadFoot:boolean,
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
    const phase=path[i]
    kickPath(f,plan,side,phase)
    const angle=leadFoot?0:f.pitch,unclipped=angle===phase.take.pitch
    const cp=leadFoot?1:unclipped?phase.cp:Math.cos(angle)
    const sp=leadFoot?0:unclipped?phase.sp:Math.sin(angle)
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
  const planted=new Quaternion(),yaw=new Quaternion(),path=shoePoint()
  const motion=actor.motion as Motion|undefined
  const result={side:0,pitch:0,advance:0,lift:0,plant:0,raise:0}
  // Preserve the existing guard and balance of the untargeted stance.
  function free(p:EncounterPose,boundary:number,side:number){
    const t=p.stagePhase,loading=p.stage==='windup',contact=p.stage==='active',dir=-side
    const anchor=1-smooth(.08,.46,actor.motion?.speed??0)
    const ready=p.stage==='recovery'?smooth(.5,.8,t):0
    const coil=loading?smooth(0,.34,t)*(1-smooth(.4,.88,t)):0
    const drive=loading?smooth(.29,.83,t):contact?1-.025*t:.975*(1-smooth(.06,.72,t))
    const turn=loading?smooth(.34,.96,t):contact?1-.047*smooth(.3,1,t):.953*(1-smooth(0,.64,t))
    const shift=loading?smooth(0,.42,t):contact?1:1-smooth(.48,.98,t)
    const lift=loading?smooth(.105,.575,t):contact?1:1-smooth(.42,.91,t)
    hips.position.x+=dir*.091*shift*anchor
    hips.position.y-=anchor*(.042+.037*coil+.013*lift)
    hips.position.z+=anchor*(.07*drive-.024*coil)
    rotate(hips,0,(dir*(.226*drive-.119*coil)+.065*ready)*anchor,0)
    rotate(spine,.091-.186*lift-.07*turn,-dir*(.21*turn-.117*coil),dir*.092*shift)
    rotate(chest,.04-.119*lift,-dir*(.286*turn-.116*coil)+.087*ready,-dir*.037*shift)
    rotate(head,-.061+.205*lift,dir*.216*turn-.13*ready,-dir*.062*shift)
    for(const {s,arm} of arms){
      const sweep=s===side?turn:0
      point.set(s*(.177+.221*sweep)+dir*.043*shift,1.441-.215*sweep,.276+.061*sweep-.083*lift)
      point.z+=(s<0?.071:-.012)*ready
      point.z=Math.min(point.z,boundary)
      arm.reach(point,1.18-.6*sweep,.98,.43+.52*sweep,-s*.22)
    }
    const take=kickTake(p.stage,t,false)
    // Cancel the idle ankle stagger as the knee comes up. The amount of
    // heel tuck follows the captured lead of the knee over the ankle.
    const tuck=.285*(take.knee-take.reach)
    shoe.set(-side*take.lateral,(.985-.0883712)*take.height,.845*take.reach-side*.064*take.knee-tuck)
    result.side=side;result.plant=result.raise=0
    result.pitch=Math.min(take.pitch,shoe.y/.23)
    if(Number.isFinite(boundary)){
      const room=Math.max(0,boundary-.206)
      const fraction=clamp(room/Math.max(.02,shoe.z))
      shoe.z*=fraction
      shoe.y*=.23+.77*fraction
      result.pitch*=fraction
    }
    return result
  }
  return (p:EncounterPose,cue:StrikeContact|undefined,size:number,boundary:number,side:number)=>{
    if(!cue)return free(p,boundary,side)
    const plan=kickPlan(cue,size),t=p.stagePhase,dir=-side
    const phase=kickPhase(p.stage,t),loading=p.stage==='windup'
    kickPath(path,plan,side,phase)
    const {wind,stride,opening}=phase,{travel,stepLength}=path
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
    let point:ShoePoint|undefined
    scene.visitSolids({x:p.x+mid*s,y:p.y+h/2,z:p.z+mid*c},
      {x:mid*Math.abs(s)+pad,y:h/2,z:mid*Math.abs(c)+pad},box=>{
        const base=box.base??0,height=box.height??32
        if(base+height<=p.y+.004||base>=p.y+h)return
        const angle=cue.yaw-box.yaw,sb=Math.sin(box.yaw),cb=Math.cos(box.yaw)
        const x=p.x-box.x,z=p.z-box.z
        const u=(x*cb-z*sb)/size,w=(x*sb+z*cb)/size,v=(p.y-base-height/2)/size
        const hx=box.width/(2*size),hy=height/(2*size),hz=box.depth/(2*size)
        const path=sweepPath()
        point??=shoePoint()
        if(sweepShoe(path,point,plan,side,false,angle,u,v,w,hx,hy,hz)||
           sweepShoe(path,point,plan,side,true,angle,u,v,w,hx,hy,hz)){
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
