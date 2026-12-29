import {Quaternion} from 'three'
import {mounts,steerControl} from '../../src/actors/mounts.ts'
import {car,deg,dt,project,wrap} from './common.mjs'
import {createCar} from './controllers.mjs'
import {cases,script} from './scripts.mjs'
export {cases}
export const columns=['s','x','z','kmh','yawDeg','steerDeg','spinRad','handwheelDeg','rollDeg','pitchDeg','y','lateralMS2','yawRateDegS','forward','right','brake','handbrake','contact','slipFrontDeg','slipRearDeg','lateralSpeedMS','bodyForwardMS','wheelCount','frontLoadPct','leftLoadPct','compressionMM','gripUse','impactNs','peerKmh','cameraReachM']
export const rounded=value=>+value.toFixed(5)
export function trial(id,event){
 const model=createCar(id,event),s=model.s,driver=script(event),q=new Quaternion(),axis=mounts.car.axis
 const {name,ticks,slot,lane}=event
 const points=[],stopping=['brake','wet-brake','still'].includes(name)
 const turning=['left','right','wet-turn','uturn'].includes(name)
 const unsupported=id==='A'&&['handbrake','wet-brake','wet-turn'].includes(name)
 const metrics={entryKmh:s.u*3.6,contact:false,peakZ:s.z,maxKmh:Math.abs(s.u)*3.6,
   peakYawDegS:0,peakLateralMS2:0,peakRollDeg:0,peakPitchDeg:0,peakDiveDeg:0,peakRiseM:s.y,
   peakWheelDeg:0,peakHandwheelDeg:0,peakLateralSpeedMS:0}
 let path=0,angle=0,arc=0,sweep=0,firstSteer,release,stopped,hit,closest=Infinity,far=-Infinity
 let after=0,drift=0
 const peak=(key,value)=>{metrics[key]=Math.max(metrics[key]??0,value)}
 const low=(key,value)=>{metrics[key]=Math.min(metrics[key]??Infinity,value)}
 const peakAbs=(key,value)=>peak(key,Math.abs(value))
 try{
  for(let i=0;i<ticks;i++){
   const t=i*dt,end=(i+1)*dt,cmd=driver.input(s,t,angle)
   const {x,z,yaw,u}=s,before=project(s),input=cmd.right??0
   if(Math.abs(input)>.01&&firstSteer===undefined)firstSteer=t
   if(firstSteer!==undefined&&input===0&&Math.abs(s.steer)>.01&&release===undefined)release=t
   model.step(cmd)
   const cam=driver.observe(s,end),afterV=project(s)
   const da=wrap(s.yaw-yaw),mid=yaw+da/2,d=Math.hypot(s.x-x,s.z-z)
   const lateral=((afterV.x-before.x)*Math.cos(mid)-(afterV.z-before.z)*Math.sin(mid))/dt
   path+=d;angle+=da
   const kmh=s.u*3.6
   if(name==='full'||name==='creep'){
    for(const v of [10,30,50])if(kmh>=v)metrics['to'+v+'S']??=end
    if(kmh>.15)metrics.driveResponseS??=end
   }
   if(firstSteer!==undefined){
    if(Math.abs(s.steer)>.001)metrics.steerResponseS??=end-firstSteer
    if(Math.abs(s.r)>.01)metrics.yawResponseS??=end-firstSteer
   }
   if(release!==undefined&&Math.abs(s.steer)<.005)metrics.recentreS??=end-release
   if(turning&&Math.abs(angle)*deg>=25&&Math.abs(angle)*deg<=80){arc+=d;sweep+=Math.abs(da)}
   if(stopping&&!stopped&&Math.hypot(s.u,s.v)<.05){
    stopped={x:s.x,z:s.z};metrics.stopS=end;metrics.stopM=path
   }
   if(stopped)drift=Math.max(drift,Math.hypot(s.x-stopped.x,s.z-stopped.z))
   if(s.contact&&!hit){
    hit={x:s.x,z:s.z,t:end}
    metrics.contact=true;metrics.hitS=end;metrics.beforeHitKmh=u*3.6;metrics.afterHitKmh=kmh
   }
   if(hit){
    if(end-hit.t<=1)after=Math.max(after,Math.abs(s.r)*deg)
    if(cmd.forward<0&&kmh< -1)metrics.reverseAtS??=end-hit.t
    peak('awayM',hit.z-s.z)
   }
   if(cam){peak('cameraErrorDeg',cam.error*deg);low('cameraMinReachM',cam.reach);if(!cam.safe)metrics.cameraFallback=true}
   const hw=steerControl('car',s.steer,q)
   const handwheel=2*Math.atan2(hw.x*axis.x+hw.y*axis.y+hw.z*axis.z,hw.w)*deg
   const edge=Math.abs(Math.cos(s.yaw))*car.width/2+Math.abs(Math.sin(s.yaw))*car.length/2
   closest=Math.min(closest,s.x-edge);far=Math.max(far,s.x+edge)
   peak('peakZ',s.z);peakAbs('maxKmh',kmh);peakAbs('peakYawDegS',s.r*deg)
   peakAbs('peakLateralMS2',lateral);peakAbs('peakRollDeg',s.roll*deg)
   peak('peakPitchDeg',-s.pitch*deg);peak('peakDiveDeg',s.pitch*deg);peak('peakRiseM',s.y)
   peakAbs('peakWheelDeg',s.steer*deg);peakAbs('peakHandwheelDeg',handwheel);peakAbs('peakLateralSpeedMS',s.v)
   if(id!=='A'){
    peakAbs('peakSlipDeg',Math.max(Math.abs(s.alphaF),Math.abs(s.alphaR))*deg)
    low('minWheels',s.wheelCount)
    if(s.loadFront!=null){low('minFrontPct',s.loadFront*100);peak('maxFrontPct',s.loadFront*100)}
    if(s.loadLeft!=null)peakAbs('peakLeftShiftPct',(s.loadLeft-.5)*100)
    peak('peakStrokeMM',s.compression*1000);peak('peakGripUse',s.gripUse)
    if(hit)peak('peakImpactNs',s.normalImpulse)
   }
   if(s.peerSpeed!=null)peak('peakPeerKmh',s.peerSpeed*3.6)
   points.push([end,s.x,s.z,kmh,angle*deg,s.steer*deg,s.spin,handwheel,s.roll*deg,s.pitch*deg,s.y,
    lateral,s.r*deg,cmd.forward??0,input,+!!cmd.brake,+!!cmd.handbrake,+s.contact,s.alphaF*deg,s.alphaR*deg,
    s.v,s.u,s.wheelCount,(s.loadFront??0)*100,(s.loadLeft??0)*100,(s.compression??0)*1000,s.gripUse??0,
    s.normalImpulse??0,(s.peerSpeed??0)*3.6,cam?.reach??0].map(rounded))
  }
  Object.assign(metrics,{distanceM:path,finalKmh:s.u*3.6,finalYawDeg:angle*deg,finalX:s.x,finalZ:s.z,spinRad:s.spin})
  if(hit)metrics.yawAfterHitDegS=after
  if(stopped)metrics.stillDriftM=drift
  const missed=[]
  if(stopping&&!stopped)missed.push('未停定')
  if(turning){
   if(sweep>0)metrics.turnRadiusM=arc/sweep
   const error=angle*deg-(name==='uturn'?180:name==='right'?-90:90)
   metrics.headingErrorDeg=error
   if(Math.abs(error)>8)missed.push('出彎角度')
  }
  if(lane){
   metrics.minLaneClearanceM=Math.min(closest-lane[0],lane[1]-far)
   if(metrics.minLaneClearanceM<0)missed.push('車身超出車道')
  }
  if(slot){
   const c=Math.abs(Math.cos(s.yaw)),w=Math.abs(Math.sin(s.yaw))
   metrics.slotMarginM=Math.min((slot.width-c*car.width-w*car.length)/2-Math.abs(s.x-slot.x),
    (slot.length-w*car.width-c*car.length)/2-Math.abs(s.z-slot.z))
   if(metrics.slotMarginM<0||Math.hypot(s.u,s.v)>.05)missed.push('未完整停入車位')
  }
  if((event.wall||event.peer)&&!hit)missed.push('未偵測到撞擊')
  if(name==='wall'&&(metrics.awayM<2||!metrics.reverseAtS||Math.abs(s.u)>.08))missed.push('未完成倒車脫離及煞停')
  if(name==='hill'&&s.z<57)missed.push('未通過接縫')
  const stats=Object.fromEntries(Object.entries(metrics).map(([key,v])=>[key,typeof v==='number'?rounded(v):v]))
  return {id,key:event.key,status:unsupported?'unsupported':missed.length?'miss':'measured',missed,stats,points}
 }finally{model.free()}
}
