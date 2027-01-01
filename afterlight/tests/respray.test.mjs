import test from 'node:test'
import assert from 'node:assert/strict'
import {coats,fee,Respray} from '../src/life/respray.ts'
import {stationAt,stations} from '../src/world/stations.ts'
import {Police} from '../src/life/police.ts'
import {Patrol} from '../src/life/patrol.ts'
import {Traffic} from '../src/life/traffic.ts'
import {islands} from '../src/city/fuel-stations.ts'
import {createVehicle} from '../src/actors/vehicle.ts'

const pump=stations[3]
function shop(more={}){
  const s={cash:500,stars:2,seen:false,forgot:0,shut:[],altered:0,...more},body={paint:0x15181c,style:'taxi',repaint(c,as){this.paint=c;this.style=as}}
  const r=new Respray({cash:()=>s.cash,pay:n=>{s.cash-=n},body:()=>body,police:{get stars(){return s.stars},get seen(){return s.seen},forget(){s.forgot++;s.stars=0}},
    curtain:v=>s.shut.push(v),altered:()=>{s.altered++},note(){}})
  return {s,body,r,car:{kind:'car',x:pump.x+3,z:pump.z,speed:0,damage:.5,limping:true}}
}
test('a stop at the pumps, unseen and paid for, changes the car and ends the search',()=>{
  const {s,body,r,car}=shop(),price=fee(.5)
  assert.equal(r.offer({...car,x:car.x+80}),undefined);assert.equal(r.offer({...car,speed:9}).ready,false);assert.equal(r.offer(car).ready,true)
  assert.ok(r.start(car));for(let i=0;i<180;i++)r.step(1/60,car)
  assert.equal(s.cash,500-price);assert.equal(s.forgot,1);assert.equal(car.damage,0);assert.equal(car.limping,false)
  assert.ok(coats.includes(body.paint)&&body.style==='saloon'&&s.altered===1);assert.deepEqual([s.shut[0],s.shut.at(-1),r.busy],[true,false,false])
})
test('no paint in front of an officer, or without the money',()=>{
  for(const more of [{seen:true},{cash:20}]){const {s,body,r,car}=shop(more);assert.equal(r.offer(car).ready,false);r.start(car);for(let i=0;i<180;i++)r.step(1/60,car);assert.equal(s.forgot,0);assert.equal(body.paint,0x15181c);assert.equal(s.cash,more.cash??500)}
})
test('a repainted model keeps its root and gets another skin',()=>{
  const car=createVehicle('car',0x123456),root=car.root,body=root.getObjectByName('body'),before=body.geometry
  car.repaint(0x654321);assert.equal(car.paint,0x654321);assert.equal(car.root,root);assert.notEqual(body.geometry,before);assert.ok(body.skeleton)
  car.pose({distance:1,steer:.1});car.repaint(0x123456);car.dispose()
})
test('the description that went out names a car: out of sight, another one throws them off',()=>{
  const n=(i,j)=>1+i*10+j,roads=[]
  for(let j=0;j<5;j++)for(const across of [true,false])roads.push({id:1000+j*2+(across?0:1),zh:'',pt:'',kind:'residential',width:9,lanes:2,
    points:[0,1,2,3,4].map(i=>across?[i*60,j*60]:[j*60,i*60]),nodes:[0,1,2,3,4].map(i=>across?n(i,j):n(j,i)),oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50})
  let clear=true
  const district={id:'grid',roads,paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[]}
  const sim=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:0,crossing:0})
  const police=new Police({traffic:sim,floor:()=>0,open:()=>true,clear:()=>clear,damage:()=>0,ram(){}})
  const old={},other={},me={x:120,y:0,z:120,yaw:0,speed:0,driving:true,ride:old}
  police.want(1,me,0);for(let i=0;i<60*14;i++){if(police.cars[0])Object.assign(police.cars[0],{x:240,z:240});police.step(1/60,me,0)}
  const unit=police.cars[0];assert.ok(unit instanceof Patrol);Object.assign(unit,{x:160,z:120});police.step(1/60,me,0);assert.equal(police.seen,true)
  clear=false;police.step(1/60,me,0);assert.equal(police.disguised,false)
  me.ride=other;police.step(1/60,me,0);assert.equal(police.disguised,true);assert.equal(police.switched,1)
  clear=true;police.step(1/60,me,0);assert.equal(police.seen,false,'forty metres off they drive past')
  Object.assign(unit,{x:130,z:120});police.step(1/60,me,0);assert.equal(police.seen,true,'close by they know the face');assert.equal(police.disguised,false)
})
test('pumps stand under the roof and out of the lanes',()=>{
  const ring=[[0,0],[0,16],[24,16],[24,0]],lane={points:[[-20,4],[50,4]],width:3.8},rows=islands(ring,[lane])
  assert.ok(rows.length>=1);for(const q of rows)assert.ok(Math.abs(q.z-4)>2.8&&q.x>0&&q.x<24&&q.z>0&&q.z<16)
})
test('every station is found from its own forecourt',()=>{for(const s of stations)assert.ok(stationAt(s))})
