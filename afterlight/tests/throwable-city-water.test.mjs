import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {selectView} from '../src/world/district.ts'

await Physics.init()
function setup(t,options){
  const physics=new Physics()
  const props=createThrowables({physics,city:true,...options})
  t.after(()=>{props.dispose();physics.dispose()})
  return props
}
function origin(id){
  const {point:[x,z],yaw}=walks.find(w=>w.id===id)
  return {x,y:walkFloor(x,z)??0,z,yaw,speed:0}
}
const tick=1/120
test('the Lotus causeway supports a dropped drink, a lateral throw clears the water before splash recovery',t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  data.roads=refineMarineRoads(data.roads)
  const p=origin('lotus')
  const v=selectView(new CityIndex(data),gradedRoads(data.roads),p)
  const classify=(x,z,y)=>surface(v.district,v.altitude,x,z,y).kind
  assert.equal(classify(p.x,p.z,p.y),'land')
  assert.equal(classify(p.x+12,p.z,0),'sea')
  const calls=[]
  const props=setup(t,{ground:walkFloor,isWater:(x,z,y)=>{
    assert.equal(Number.isFinite(y),true)
    const water=classify(x,z,y)==='sea'
    calls.push({x,z,y,water})
    return water
  }})
  const drink=props.nearest(p),home=drink.position.clone()
  assert.equal(drink.kind,'can')
  assert.ok(props.pickup(p));assert.ok(props.drop())
  for(let k=0;k<720;k++)props.step(tick,p)
  assert.equal(drink.state,'rest')
  assert.ok(drink.position.distanceTo(home)>.35)
  assert.ok(drink.position.y>.04)
  assert.ok(!calls.some(b=>b.water))
  assert.ok(props.pickup(p));assert.ok(props.throw(Math.PI/2))
  let high=false
  for(let k=0;k<600;k++){
    props.step(tick,p)
    if(drink.position.x>p.x+8&&drink.position.y>1)high=true
  }
  assert.ok(high,'premature reset while crossing water')
  const wet=calls.filter(b=>b.water)
  assert.equal(wet.length,1,'single water contact')
  assert.ok(wet[0].y<.08)
  assert.ok(drink.position.equals(home));assert.equal(drink.state,'rest')
  assert.ok(drink.velocity.length()===0)
  const count=calls.length
  for(let k=0;k<600;k++)props.step(tick,p)
  assert.equal(calls.length,count,'asleep shoreline queries')
  assert.ok(props.pickup(p))
  console.log(JSON.stringify({lotus:wet[0],samples:count}))
})

test('a bridge deck accepts its own height at the same XZ where a lower water level would recover',t=>{
  const p=origin('art'),height=5.2
  let calls=0
  const props=setup(t,{ground:(x,z)=>x>135&&z>75?height:walkFloor(x,z),
    isWater:(x,z,y)=>{calls++;return x>135&&z>75&&y<height-.25}})
  const item=props.nearest(p),home=item.position.clone()
  assert.ok(props.pickup(p))
  const raised={...p,x:140,z:80,y:height}
  props.step(tick,raised);assert.ok(props.drop())
  for(let k=0;k<720;k++)props.step(tick,raised)
  assert.equal(item.state,'rest');assert.ok(item.position.distanceTo(home)>6)
  assert.ok(Math.abs(item.position.y-item.half.y-height)<.004)
  assert.ok(calls<20,'repeated water queries on a high bridge')
  assert.ok(props.pickup(raised))
})
