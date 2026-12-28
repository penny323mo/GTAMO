import {Vector3} from 'three'
import {MotorCamera} from '../../src/render/motor-camera.ts'
import {createVehicle} from '../../src/actors/vehicle.ts'
import {Motor} from '../../src/sim/motor.ts'
import {Physics} from '../../src/sim/physics.ts'
import {VehicleSupport} from '../../src/sim/vehicle-support.ts'
import {surface} from '../../src/world/street.ts'
import {projectToSegment,distance} from '../../src/world/types.ts'

export const surveyOrigin=[-655,-458],dt=1/60
function lane(roads){
  const [incoming,turn,leaving]=[206824315,1125564093,192182431].map(id=>roads.find(r=>r.id===id))
  if(turn.nodes.length!==38||incoming.nodes.at(-1)!==turn.nodes[0]||leaving.nodes[0]!==turn.nodes.at(-1))throw Error('Ground way topology changed')
  const points=[incoming.points.at(-2),...turn.points,leaving.points[1]]
  let length=0
  const parts=points.slice(1).map((b,i)=>{
    const a=points[i],d=distance(a,b),yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    const part={a,b,d,yaw,s:length}
    length+=d
    return part
  })
  const at=s=>{
    const q=parts.find(r=>s<=r.s+r.d)??parts.at(-1)
    return [q.a[0]+(s-q.s)*Math.sin(q.yaw),q.a[1]+(s-q.s)*Math.cos(q.yaw),q.yaw]
  }
  function from(x,z){
    let s=0,best=Infinity
    for(const part of parts){
      const q=projectToSegment(x,z,part.a,part.b)
      if(q.distance<best){s=part.s+part.d*q.t;best=q.distance}
    }
    return {s,offset:best}
  }
  return {at,from,end:length-18}
}

// Local diagnostic fixture. One spawn, no post-spawn writes to the motor
// other than the running game's surface update. Feed steering and throttle.
export function coachRun(zone,camera,speed=2.4,lookAhead=2.75){
  const view=zone.data,road=lane(view.district.roads)
  const [x,z,yaw]=road.at(0)
  const world=new Physics(),bus=createVehicle('bus'),support=new VehicleSupport()
  world.replace(zone.obstacles)
  const v=new Motor(world,'bus',x,z,yaw)
  v.seated=true;v.speed=speed
  const eye=new MotorCamera(),focus=new Vector3()
  const update=()=>{
    const q=road.from(v.x,v.z),[a,b]=road.at(q.s+lookAhead)
    const steer=Math.atan(2*v.spec.wheelbase*Math.sin(Math.atan2(a-v.x,b-v.z)-v.yaw)/Math.hypot(a-v.x,b-v.z))
    const right=-steer/(v.spec.steer/(1+Math.abs(v.speed)*.071))
    const oldX=v.x,oldZ=v.z
    v.step({forward:v.speed<speed?1:.000001,right},dt,view)
    const h=surface(view.district,view.altitude,v.x,v.z,v.y)
    const g=zone.waterfront.motion.settle(v,oldX,oldZ,h)
    if(g.kind!=='road')throw Error('Bus left its road')
    v.y=g.y
    const axle=v.support(view,v.yaw)
    const pose=support.update(v,view,dt,bus.root)
    bus.root.position.set(v.x,v.y,v.z);bus.root.rotation.y=v.yaw
    bus.pose({distance:v.distance,steer:v.steer,damage:v.damage})
    support.apply(v,bus.root)
    eye.follow(camera,focus,v,zone.obstacles,zone.roma?.cameraBounds,dt)
    return {x:v.x,z:v.z,y:v.y,yaw:v.yaw,steer:v.steer,speed:v.speed,distance:v.distance,damage:v.damage,
      level:axle?.y===0&&axle.grade===0,ground:pose.grounded,pitch:pose.pitch,roll:pose.roll,
      safe:eye.safe,eye:camera.position.toArray(),target:focus.toArray(),way:g.road?.id,
      offset:q.offset,end:q.s>=road.end}
  }
  const dispose=()=>{world.dispose();bus.dispose()}
  return {update,dispose,bus,v,focus}
}
