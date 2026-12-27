import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {createReclaimedGates} from '../src/roma/reclaimed-gates.ts'
import {publicLot,southLayout} from '../src/roma/south-layout.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const {bays,lamps}=southLayout(scenery.roads)
// Envelope intentionally larger than the 0.57 m square foundation.
const bases=lamps.map((p,i)=>({...p,width:.75,depth:.75,yaw:0,height:7.9,seed:'lamp-'+i}))
const distance={bus:7.8,car:4.1,scooter:2.1}
const canDrive=b=>b.kind!=='bus'||b.lot===publicLot

function rect(p){
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
 return {...p,axes:[[c,-s],[s,c]],radius:Math.hypot(p.width,p.depth)/2}
}
function half(r,u,v){
 const [[x,z],[dx,dz]]=r.axes
 return (r.width*Math.abs(x*u+z*v)+r.depth*Math.abs(dx*u+dz*v))/2
}
// Separating axes on both rectangles. A shared bay line is legal, positive
// overlap is not. Checking corners alone misses crossed and nested rows.
function overlap(a,b){
 const x=b.x-a.x,z=b.z-a.z
 if(x*x+z*z>(a.radius+b.radius)**2)return false
 for(const r of [a,b])for(const [u,v] of r.axes){
   if(Math.abs(x*u+z*v)>=half(a,u,v)+half(b,u,v)-1e-7)return false
 }
 return true
}

test('the coach and scooter rows cannot share even a narrow strip of paving',()=>{
 const bus=rect({x:0,z:396,width:3.86,depth:11.6,yaw:Math.PI})
 const bike=rect({x:0,z:389,width:1.24,depth:2.45,yaw:0})
 assert.equal(overlap(bus,bike),true,'former 25 mm incursion')
 assert.equal(overlap(bus,rect({...bike,z:388})),false)
 assert.equal(overlap(bus,rect({...bus,x:3.86})),false,'shared edge')
 assert.equal(overlap(bus,rect({...bus,yaw:Math.PI/2})),true,'crossed centre lines')
 const plots=bays.map(rect),poles=bases.map(rect)
 assert.equal(plots.length,1450)
 assert.equal(poles.length,67)
 for(const [i,a] of plots.entries()){
   for(let j=i+1;j<plots.length;j++)if(overlap(a,plots[j]))assert.fail('overlap '+a.seed+' / '+plots[j].seed)
   for(const p of poles)if(overlap(a,p))assert.fail('lamp in bay '+a.seed+' / '+p.seed)
 }
})

test('every drivable Zone B vehicle has a continuous pull-out past lamps, gates and other vehicles',async()=>{
 await Physics.init()
 const physics=new Physics(),gates=createReclaimedGates(scenery)
 try{
   const bus=new Motor(physics,'bus',0,0,0)
   const fleet=bays.filter(b=>b.occupied).map(b=>{
     const [width,depth,height]=b.kind==='bus'?[bus.width,bus.length,3.08]:dimensions[b.kind]
     return rect({...b,width,depth,height})
   })
   const solids=[...fleet,...bases.map(rect),...gates.colliders.map((p,i)=>rect({...p,seed:'gate-'+i}))]
   const count={bus:0,scooter:0,car:0}
   for(const a of fleet){
     if(!canDrive(a))continue
     count[a.kind]++
     const d=distance[a.kind],dx=Math.sin(a.yaw)*d,dz=Math.cos(a.yaw)*d
     // A straight swept rectangle covers the whole motion, with 5 cm
     // reserve on both sides, including the instant the vehicle leaves its bay.
     const sweep=rect({...a,x:a.x+dx/2,z:a.z+dz/2,depth:a.depth+d,width:a.width+.1})
     const nearby=[]
     for(const b of solids){
       if(b===a)continue
       if(overlap(sweep,b))assert.fail('blocked pull-out '+a.seed+' / '+b.seed)
       if((sweep.x-b.x)**2+(sweep.z-b.z)**2<(sweep.radius+b.radius+1)**2)nearby.push(b)
     }
     physics.replace(nearby)
     const q=physics.move({x:a.x,y:0,z:a.z},{x:dx,y:0,z:dz},undefined,
       {width:a.width,length:a.depth,yaw:a.yaw})
     assert.ok(Math.hypot(q.x-dx,q.z-dz)<.004&&q.normalLoss<.001,'swept collision '+a.seed)
   }
   assert.deepEqual(count,{bus:86,scooter:56,car:162})
 }finally{gates.dispose();physics.dispose()}
})
