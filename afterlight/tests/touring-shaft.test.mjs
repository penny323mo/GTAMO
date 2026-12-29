import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AxleBody,shaft,saloon} from '../src/sim/axle-dynamics.ts'

const dt=1/60,gas={forward:1},brake={brake:true}
function drive(touring,kph,mu,n,input){
  const b=new AxleBody(),rows=[]
  b.u=kph/3.6
  let distance=0
  for(let i=0;i<n;i++){
    const demand=shaft(b,input(i),dt,0,false,touring)
    b.advance(demand,mu,dt)
    distance+=b.u*dt
    assert.ok(b.gripUse<=1+1e-10)
    rows.push({kph:b.u*3.6,ax:b.ax,distance,...demand})
  }
  return rows
}

test('touring retains the parking converter, reverse, braking, handbrake and recovery gear',()=>{
  for(const u of [-5,-1,0,2.5,4.2,4.21,8,14,22])for(const throttle of [0,.8]){
    for(const cmd of [{},gas,{forward:.17},{forward:-1},brake,{...gas,handbrake:true}]){
      for(const [damage,limping] of [[0,false],[.7,false],[1,false],[1,true]]){
        if(u>4.2&&!limping&&damage<1&&!cmd.handbrake&&!cmd.brake&&(cmd.forward??0)>=0)continue
        const run=touring=>shaft({u,throttle},cmd,dt,damage,limping,touring)
        assert.deepEqual(run(true),run(false))
      }
    }
  }
})

test('wheel force falls with road speed under the same pedal, retaining the governor',()=>{
  for(const mu of [1.04,.55]){
    const full=touring=>drive(touring,0,mu,1200,()=>gas)
    const old=full(false),car=full(true)
    const seconds=v=>(car.findIndex(r=>r.kph>=v)+1)*dt
    assert.ok(seconds(50)>3.5&&seconds(50)<4.6)
    assert.ok(seconds(80)>8&&seconds(80)<11)
    assert.equal(car.at(-1).kph,old.at(-1).kph)
    assert.ok(car.at(-1).kph>saloon.top*3.6-1)
    for(let i=1;i<car.length;i++){
      const u=car[i-1].kph/3.6
      if(u>=8)assert.ok(car[i].torque*u<=50000+1e-8)
      if(u<=4.2)assert.deepEqual(car[i],old[i])
    }
  }
})

for(const kph of [10,30,50])test(kph+' km/h touring throttle, abrupt lift, coast and dry/wet stops',()=>{
  const distances=[]
  for(const mu of [1.04,.55]){
    const run=(touring,input,n=204)=>drive(touring,kph,mu,n,input)
    const pulse=i=>i<24?gas:{}
    const previous=run(false,pulse),car=run(true,pulse)
    assert.ok(car[0].ax>0&&car[23].kph>kph)
    assert.ok(car.slice(24).every((r,i)=>!r.braking&&!r.torque&&r.kph<car[i+23].kph))
    if(kph>=30){
      const jump=rows=>Math.abs(rows[24].ax-rows[23].ax)
      assert.ok(jump(car)<jump(previous)*.5)
      assert.ok(car[23].kph-kph<(previous[23].kph-kph)*.5)
      assert.ok(car[24].ax>car[30].ax&&car[30].ax<-.8)
      const loss=car[23].kph-car[59].kph
      assert.ok(loss>2&&loss<3.5)
    }
    const stop=run(true,()=>brake)
    assert.deepEqual(stop,run(false,()=>brake))
    const rest=stop.find(r=>r.kph===0)
    assert.ok(rest&&rest.distance>0)
    distances.push(rest.distance)
  }
  assert.ok(distances[1]>distances[0])
})

test('overrun changes continuously across ratio transitions and sheds no drive into a lift',()=>{
  let last
  for(let i=420;i<=2600;i++){
    const u=i/100
    const demand=shaft({u,throttle:0},{},dt,0,false,true)
    assert.ok(!demand.braking&&demand.torque===0&&demand.coast>0)
    if(last)assert.ok(Math.abs(demand.coast-last)<10)
    last=demand.coast
  }
  const b=new AxleBody()
  b.u=12
  for(let i=0;i<40;i++)shaft(b,gas,dt,0,false,true)
  const lift=shaft(b,{},dt,0,false,true)
  assert.ok(!lift.braking&&lift.torque===0)
  assert.ok(shaft(b,gas,dt,0,false,true).torque>0)
})
