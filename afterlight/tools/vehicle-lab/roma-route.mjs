// Deterministic 60 Hz reproduction of two street-controls captures. Only the
// player inputs are replayed. No placement, velocity or traffic overrides.
import {mkdir,writeFile} from 'node:fs/promises'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {Scene,Texture,Vector3} from 'three'
import {createPerson} from '../../src/actors/index.ts'
import {arrivalFixtures,resolveArrival} from '../../src/life/arrival.ts'
import {StreetFleet} from '../../src/life/player-fleet.ts'
import {StreetLife} from '../../src/life/street-life.ts'
import {StreetPlay} from '../../src/life/street-play.ts'
import {vehicleFootprint} from '../../src/life/traffic.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Physics} from '../../src/sim/physics.ts'
import {StreetDrive,driveFloor} from '../../src/sim/street-drive.ts'
import {VehicleSupport} from '../../src/sim/vehicle-support.ts'
import {Walker} from '../../src/sim/walk.ts'
import {Controls} from '../../src/ui/input.ts'
import {Pedals} from '../../src/ui/pedals.ts'
import {napePreload,selectView} from '../../src/world/district.ts'
import {CityIndex} from '../../src/world/index.ts'
import {isMarineRoad,refineMarineRoads} from '../../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../../src/world/network.ts'
import {gradedRoads,makeKernel,surface} from '../../src/world/street.ts'
import {walks,walkFloor} from '../../src/world/walks.ts'

const dt=1/60
// Half-open tick ranges seen on the pilot's speed and steering keys.
const gas=[[781,813],[821,825],[829,833],[837,841],[853,857],[861,873],[881,893],[897,905],
 [909,917],[941,945],[961,965],[977,981],[1005,1009],[1025,1029],[1041,1045],[1061,1065],
 [1081,1085],[1097,1101],[1117,1121],[1137,1141],[1153,1157],[1169,1173],[1189,1193]]
const left=[[813,989],[1001,1005]],right=[[1133,1137],[1153,1157],[1185,1189]]
export const runs=[{name:'hybridRide1',impactTick:1417,corner:true},{name:'hybridCrash1',impactTick:1375,corner:false}]
function input(name,active,pad){
 if(active){
  if(!pad.held.has(name))pad.pressed.add(name)
  pad.held.add(name)
 }else pad.held.delete(name)
}
function capture(pad,t,scenario){
 const {corner,impactTick}=scenario,start=corner?5:4
 const within=ranges=>ranges.some(([a,b])=>a<=t&&t<b)
 pad.axis.y=+(t>=start&&t<start+265)
 // The rightward nudge was 8.832 CSS px on a 128 px pad in the recording.
 pad.axis.x=t>=272&&t<395?1:corner&&t>=1302&&t<1318?(102.83200073242188-94)/(128*.345):0
 input('Space',t>=401&&t<781,pad)
 input('KeyW',within(gas),pad)
 input('KeyA',within(left),pad)
 input('KeyD',within(right),pad)
 input('ShiftLeft',t>=1195&&t<impactTick+2&&(!corner||t<1302+16||t>=1327),pad)
}

async function load(mode){
 await Physics.init()
 const asset=name=>readFileSync(new URL('../../public/'+name,import.meta.url))
 const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
 data.roads=refineMarineRoads(data.roads)
 const index=new CityIndex(data),alt=gradedRoads(data.roads),kernel=await makeKernel(asset('ribbon.wasm'))
 const {resident,scenery}=napePreload(index,alt,data.roads.filter(isMarineRoad))
 const start=walks[0],[x,z]=start.point,view=selectView(index,alt,{id:1,x,z})
 const scene=new Scene(),hero=createPerson({variant:0}),physics=new Physics(),support=new VehicleSupport()
 const driver=new StreetDrive(support,mode),player=new Walker(physics,x,z)
 const life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit))
 life.support=support
 const play=new StreetPlay(physics,player,life,hero,scene,(x,z,y)=>surface(view.district,view.altitude,x,z,y).kind==='sea',()=>{})
 // Rendering is excluded. Use actual streamed solids, parking, traffic and doors.
 const texture=new Texture();texture.userData.sharedSurface=true
 const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
 const city=new Waterfront(scenery,kernel,mats,new Set(play.props.items.map(p=>p.id)))
 const zone=new Zone(view,kernel,mats,true,resident,city),parked=city.roma.parked
 const refresh=()=>physics.replace(zone.obstacles)
 const fleet=play.fleet=new StreetFleet(physics,player,hero.root,scene,[],parked,refresh)
 fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
 scene.add(hero.root,zone)
 refresh()
 const fixed=[...zone.street.obstacles,...(zone.roma?.colliders??parked.colliders),...city.yards.colliders,...city.gates.colliders]
 life.updateDistrict(view,arrivalFixtures(start,fixed.filter(o=>Math.abs(o.x-x)<235&&Math.abs(o.z-z)<235&&o.height!==0)))
 const at=resolveArrival(start,view,physics,(x,y,z)=>life.doorFree(x,y,z),[...parked.colliders,...city.yards.buses.map(b=>b.solid)])
 if(!at)throw Error('No safe arrival')
 player.place(at.x,at.z,at.y);player.yaw=start.yaw
 const keys={yaw:start.yaw,pitch:start.pitch,down:()=>false,take:key=>key==='KeyE'&&keys.use,reset:()=>{}}
 let drive
 const wheels=[],foot=new Vector3(),nose=new Vector3()
 return {
  body(m){
   const {root}=fleet.curb.model
   const patches=wheels.map(({hub,rest})=>{
    foot.set(0,-rest,0).applyMatrix4(hub.matrixWorld)
    const height=walkFloor(foot.x,foot.z)??surface(view.district,view.altitude,foot.x,foot.z,m.y).y
    return {extension:rest-hub.position.y,gap:foot.y-height,spin:hub.children[0].rotation.x}
   })
   return {pitch:root.rotation.x,roll:root.rotation.z,y:root.position.y,
     nose:nose.set(0,.18,.47*m.length).applyMatrix4(root.matrixWorld).y-m.y,patches}
  },
  physics,life,fleet,
  advance(cmd,t){
   keys.use=t===400
   drive=play.input(keys,drive)
   const a=drive??player,{x,z}=a
   if(!drive)player.step({...cmd,yaw:start.yaw},dt)
   fleet.curb?.motor.step(cmd,dt,view,life.clearTurn,driver)
   const ground=surface(view.district,view.altitude,a.x,a.z,drive?a.y:player.ground)
   const h=city.motion.settle(a,x,z,ground)
   if(h.kind==='sea'){a.x=x;a.z=z;if(drive)drive.speed=0}
   else if(drive)drive.y=driveFloor(a.x,a.z,h.y)
   else player.followGround(walkFloor(a.x,a.z)??h.y)
   life.step(dt,player,drive,{x,z})
   if(drive){
    const {model}=fleet.curb
    if(!wheels.length)model.root.traverse(hub=>{
     if(hub.name.endsWith('-knuckle'))wheels.push({hub,rest:hub.position.y})
    })
    support.update(drive,view,dt,model.root)
    model.sync(drive,cmd.brake)
    support.apply(drive,model.root)
    model.root.updateMatrixWorld(true)
   }
   play.advance(dt,drive)
   return drive
  },
  close(){play.dispose();life.dispose();hero.dispose();zone.dispose();city.dispose();physics.dispose();texture.dispose()}
 }
}

// Independent signed separation along the four oriented-box axes. Positive
// means a separating axis exists. Use traffic's wider protective envelope.
function gap(a,b,dynamic){
 const x=a.x-b.x,z=a.z-b.z,A=dynamic?vehicleFootprint(a):{side:a.width/2,half:a.length/2}
 const B=dynamic?vehicleFootprint(b):{side:b.width/2,half:b.depth/2}
 const c=Math.abs(Math.cos(a.yaw-b.yaw)),s=Math.abs(Math.sin(a.yaw-b.yaw))
 return Math.max(Math.abs(x*Math.cos(a.yaw)-z*Math.sin(a.yaw))-A.side-B.side*c-B.half*s,
  Math.abs(x*Math.sin(a.yaw)+z*Math.cos(a.yaw))-A.half-B.half*c-B.side*s,
  Math.abs(x*Math.cos(b.yaw)-z*Math.sin(b.yaw))-B.side-A.side*c-A.half*s,
  Math.abs(x*Math.sin(b.yaw)+z*Math.cos(b.yaw))-B.half-A.half*c-A.side*s)
}
function record(f,m,pad,cmd,tick){
 const b=m.ride,solids=[]
 f.physics.visitSolids({x:m.x,y:m.y+.8,z:m.z},{x:10,y:.32,z:10},box=>{
  const separation=gap(m,box,false)
  if(separation<5)solids.push({separation,...box})
 })
 solids.sort((a,b)=>a.separation-b.separation)
 const traffic=f.life.traffic.cars.filter(c=>Math.hypot(c.x-m.x,c.z-m.z)<14&&Math.abs(c.y-m.y)<1.5)
  .map(c=>({id:c.id,kind:c.kind,x:c.x,z:c.z,yaw:c.yaw,speed:c.speed,separation:gap(m,c,true)}))
  .sort((a,b)=>a.separation-b.separation)
 return {tick,x:m.x,z:m.z,speed:m.speed,yaw:m.yaw,v:b.v,r:b.r,steer:b.steer,damage:m.damage,impulse:b.normalImpulse,
  body:f.body(m),roll:b.roll,pitch:b.pitch,heights:[...b.heights],loads:[...b.loads],samples:b.sampleCount,wheels:b.wheelCount,
  keys:[...pad.held],cmd,solids:solids.slice(0,3),traffic}
}

export async function replay(scenario,mode){
 const f=await load(mode),pad=Object.assign(Object.create(Controls.prototype),{held:new Set(),pressed:new Set(),axis:{x:0,y:0}})
 const pedals=new Pedals(),rows=[]
 const end=scenario.impactTick+300
 let m,impact,stopped,back,finish,restart
 try{
  for(let t=0;t<end;t++){
   capture(pad,t,scenario)
   const press=stopped?stopped.tick+9:Infinity
   input('BrakeReverse',t>=press&&t<press+117,pad)
   if(finish)input('ShiftLeft',t>=finish.tick+6&&t<finish.tick+54,pad)
   const cmd=m?pedals.command(pad,m.speed,dt):{forward:pad.forward,right:pad.right}
   m=f.advance(cmd,t)
   if(t+1<scenario.impactTick-300)continue
   if(!m||f.fleet.curb?.model.target.seed!==6601)throw Error('Driver did not board the owner car')
   const row=record(f,m,pad,cmd,t+1)
   rows.push(row)
   if(!impact&&m.damage>0)impact=row
   if(impact&&!stopped&&row.tick>=impact.tick+2&&m.speed===0)stopped=row
   if(row.tick===press+109)back=row
   if(!finish&&row.tick>=press+117&&m.speed===0)finish=row
   if(finish&&row.tick===finish.tick+54)restart=row
  }
  const retreat=finish?(stopped.x-finish.x)*Math.sin(stopped.yaw)+(stopped.z-finish.z)*Math.cos(stopped.yaw):null
  const relaunch=restart?Math.hypot(restart.x-finish.x,restart.z-finish.z):null
  const summary={scenario,retreat,relaunch,impact:impact?.tick,stop:stopped?.tick,reverse:back?.speed,
   recovered:finish?.speed,restart:restart?.speed,
   maxYawToStop:stopped?Math.abs(stopped.yaw-impact.yaw):null,
   minStaticGap:Math.min(...rows.flatMap(r=>r.solids.map(s=>s.separation))),
   minTrafficGap:Math.min(...rows.flatMap(r=>r.traffic.map(s=>s.separation)))}
  return {summary,rows}
 }finally{f.close()}
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 if(!process.argv[2])throw Error('請提供全新輸出目錄')
 await mkdir(process.argv[2],{recursive:false})
 for(const scenario of runs){
  const result=await replay(scenario,process.argv[3])
  console.log(JSON.stringify(result.summary))
  await writeFile(join(process.argv[2],scenario.name+'.json'),JSON.stringify(result),{flag:'wx'})
 }
}
