import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Traffic} from '../src/life/traffic.ts'
import {westFurniture,westParking} from '../src/roma/roma-west-layout.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {westGround} from '../src/roma/roma-west-profile.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const ix=new CityIndex(city),alt=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const fixtures=[
 ...westParking().map(p=>({...p,width:dimensions[p.kind][0],depth:dimensions[p.kind][1],height:1.5})),
 ...westFurniture().map(p=>({...p,width:.48,depth:.48,height:2.3}))
]
function crowd(x,z){
 const sim=new Traffic(ix.select(x,z,220),circuit,alt,fixtures,{x,z})
 return sim
}

test('western shops have two active walks above the kerbs and both pedestrian crossings reach actual paving',()=>{
 const sim=crowd(-85,-12)
 const across=sim.people.filter(p=>p.crossingId===4212647113||p.crossingId===14055962199)
 assert.equal(across.length,2)
 for(const {plan} of across)for(const s of [0,plan.length]){
   const x=plan.x+s*plan.ux,z=plan.z+s*plan.uz
   assert.equal(westGround(x,z),.105,'western zebra endpoint on the wrong surface '+[x,z])
 }
 const west=sim.people.filter(p=>p.plan.kind==='walk'&&p.x> -133&&p.x< -28&&p.z<9&&p.z> -16)
 assert.ok(west.some(p=>p.z< -12)&&west.some(p=>p.z>5.8),'both rows should have residents')
 for(let i=0;i<360;i++){
   sim.step(1/30,{x:-80,y:0,z:-1,yaw:0,speed:0,driving:false})
   for(const p of west){
     assert.equal(p.y,westGround(p.x,p.z))
     if(p.x> -65||p.x< -94){
       assert.ok(p.z< -12.34||p.z>5.95,'walk detoured into the parking belt')
       assert.equal(p.y,.105,'stepped off the west walk')
     }
   }
 }
})
