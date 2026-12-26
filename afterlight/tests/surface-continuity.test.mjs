import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {leftLane} from '../src/world/network.ts'
import {distance,projectToSegment} from '../src/world/types.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'
import {Motor} from '../src/sim/motor.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'
import {walkFloor} from '../src/world/walks.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads),index=new CityIndex({...city,roads})
const tunnel=[138191485,5547036404,5547036405],ramp=[404003672,13965334106,518263786]
function route([way,from,to]){
  const r=roads.find(v=>v.id===way),i=r.nodes.indexOf(from),j=r.nodes.indexOf(to)
  assert.ok(i>=0&&i<j)
  return r.points.slice(i,j+1).map(([x,z],k)=>({x,z,y:alt.get(r.nodes[i+k])}))
}
function scan(path,side,speed,reverseOrder=false){
  const nodes=route(path),{x,z}=nodes[0]
  const {district,altitude}=selectView(index,alt,{x,z,id:1})
  if(reverseOrder)district.roads.reverse()
  let level=nodes[0].y,peak=0,error=0,count=0,lost=0,where
  for(let k=1;k<nodes.length;k++){
    const a=nodes[k-1],b=nodes[k],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    const steps=Math.ceil(length*60/speed)
    for(let j=1;j<=steps;j++){
      const t=j/steps,x=a.x+t*dx+side*dz/length,z=a.z+t*dz-side*dx/length
      const g=surface(district,altitude,x,z,level)
      const delta=Math.abs(level-g.y)
      if(delta>peak){peak=delta;where={x,z,previous:level,next:g.y,road:g.road?.id}}
      if(g.kind!=='road')lost++
      error=Math.max(error,Math.abs(a.y+(b.y-a.y)*t-g.y))
      level=g.y
      count++
    }
  }
  return {way:path[0],side,speed,reverseOrder,count,peak,error,lost,where}
}
test('the descending tunnel and the rising Friendship slip keep their grade through overlapping roads',()=>{
  const checks=[]
  for(const path of [tunnel,ramp])for(const side of path===tunnel?[0,.8,1.63]:[0]){
    for(const speed of [5.4,2.2,17,23,26])for(const reverse of [false,true]){
      checks.push(scan(path,side,speed,reverse))
    }
  }
  const failed=checks.filter(c=>c.lost||c.peak>.14||c.error>.09)
  console.log('Approach samples',checks.reduce((n,c)=>n+c.count,0),'failed runs',failed.length,
    'peak',Math.max(...checks.map(c=>c.peak)),'max error',Math.max(...checks.map(c=>c.error)))
  assert.equal(failed.length,0,JSON.stringify([failed.find(c=>c.way===tunnel[0]),failed.find(c=>c.way===ramp[0])]))
})
test('left-hand traffic stays on its own flyover, tunnel and ordinary street at each crossing',()=>{
  const paths=[
    [1231146593,2027443782,2027443820], // Avenida da Amizade over the tunnel
    [297728945,3016308844,9529856824], // Avenida Dr. Sun Yat-Sen and a diverging service lane
    [754969007,9776827818,10773375234], // Estrada do Reservatório below the street
    [548115218,12916320933,5295497029], // separate slip crossing the same layer
  ]
  for(const path of paths){
    const road=roads.find(r=>r.id===path[0]),[a,b]=route(path).map(({x,z})=>[x,z])
    const [x,z]=leftLane({road,a,b,length:distance(a,b)},0)
    for(const speed of [2.2,5.4,17,23,26])for(const order of [false,true]){
      const c=scan(path,Math.hypot(x-a[0],z-a[1]),speed,order)
      assert.ok(!c.lost&&c.peak<=.14&&c.error<.09,JSON.stringify(c))
    }
  }
})

await Physics.init()
const motion=new MarineMotion(roads.filter(isMarineRoad),alt)
function run(t,path,kind){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const nodes=route(path),[p,q]=nodes
  const yaw=Math.atan2(q.x-p.x,q.z-p.z),drive=kind!=='walker',dt=1/60
  const body=drive?new Motor(physics,kind,p.x,p.z,yaw):new Walker(physics,p.x,p.z)
  if(drive){body.seated=true;body.y=p.y}
  else body.place(p.x,p.z,p.y)
  let current,id=0,steps=0,peak=0,error=0,drift=0,jumps=0,lost=0,k=1
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  while(k<nodes.length&&steps<3500){
    const a=nodes[k-1],b=nodes[k],start=[a.x,a.z],end=[b.x,b.z]
    const u=projectToSegment(body.x,body.z,start,end)
    if(u.t>=1||dist(b,body)<(drive?.25:.095)){k++;continue}
    if(!current||dist(body,current)>=82){
      current=selectView(index,alt,{id:++id,x:body.x,z:body.z})
      physics.replace(motion.near(body.x,body.z))
    }
    let target=b,look=drive?5:0
    for(let i=k;i<nodes.length&&look>0;i++){
      const w=i===k?body:nodes[i-1],v=nodes[i],length=dist(w,v)
      if(length>=look){
        target={x:w.x+(v.x-w.x)*look/length,z:w.z+(v.z-w.z)*look/length}
        break
      }
      look-=length;target=v
    }
    const angle=Math.atan2(target.x-body.x,target.z-body.z)
    const {x,z}=body,prev=drive?body.y:body.ground
    if(drive)body.step({forward:body.speed<10?1:0,right:-Math.max(-1,Math.min(1,wrap(angle-body.yaw)*2))},dt)
    else body.step({forward:1,run:true,yaw:angle},dt)
    const raw=surface(current.district,current.altitude,body.x,body.z,drive?body.y:body.ground)
    const ground=motion.settle(body,x,z,raw)
    if(ground.kind!=='road')lost++
    if(ground.kind==='sea')break
    if(drive)body.y=ground.y
    else body.followGround(walkFloor(body.x,body.z)??ground.y)
    const pos=projectToSegment(body.x,body.z,start,end)
    peak=Math.max(peak,Math.abs((drive?body.y:body.ground)-prev))
    error=Math.max(error,Math.abs(body.y-(a.y+(b.y-a.y)*pos.t)))
    drift=Math.max(drift,pos.distance)
    if(!drive&&body.action==='jump')jumps++
    steps++
  }
  return {way:path[0],kind,steps,id,peak,error,lost,jumps,drift,arrived:k===nodes.length,damage:body.damage}
}
test('60 Hz Rapier movement keeps the selected grade for people and vehicles without a false jump',t=>{
  const paths=[
    [138191485,594810558,9097206453],ramp,
    [983838950,5547036404,9097206454],
    [704915610,6620680886,12763429791],
    [139012869,1523899168,247812465],
  ]
  const trips=paths.flatMap(path=>(path[0]===983838950?['walker','bike']:['walker','car']).map(kind=>run(t,path,kind)))
  const failures=trips.filter(c=>!c.arrived||c.peak>.14||c.error>.14||c.lost||c.jumps||c.damage||c.drift>.95)
  console.log('Live approach trips',JSON.stringify(trips))
  assert.ok(trips[0].id>=2)
  assert.equal(failures.length,0,JSON.stringify(failures))
})
test('a level left lane remains level up to its exact shared node beside a rising exit',()=>{
  const path=[548115169,6026199904,5295497026]
  const road=roads.find(r=>r.id===path[0]),[a,b]=route(path).map(({x,z})=>[x,z])
  const [x,z]=leftLane({road,a,b,length:distance(a,b)},1)
  const {district,altitude}=selectView(index,alt,{x,z,id:1})
  for(const order of [false,true]){
    if(order)district.roads.reverse()
    const g=surface(district,altitude,x,z,0)
    assert.equal(g.kind,'road')
    assert.equal(g.y,0)
  }
})
test('coincident roads retain the active level, strict capture boundary and original tie order',()=>{
  const a=Object.freeze({id:1,nodes:[1,2],points:[[-3,0],[3,0]],width:7})
  const b=Object.freeze({...a,id:2,nodes:[3,4]})
  const h=new Map([[1,0],[2,0],[3,.9],[4,.9]])
  for(const items of [[a,b],[b,a]]){
    const d={roads:Object.freeze(items),land:[],water:[]}
    assert.equal(surface(d,h,0,0,0).road,a)
    assert.equal(surface(d,h,0,0,.9).road,b)
    assert.equal(surface(d,h,0,0,-1.25).kind,'sea')
    assert.equal(surface(d,new Map(),0,0,0).road,items[0])
  }
})
test('a half-metre sample still follows a steep tunnel without falling through to ground level',()=>{
  // Deliberately coarser than any single 60 Hz drive tick.
  for(const side of [0,.8,1.63]){
    const c=scan(tunnel,side,30)
    assert.ok(!c.lost&&c.peak<=.14&&c.error<.09,JSON.stringify(c))
  }
})
