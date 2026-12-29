import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {StreetLife} from '../src/life/street-life.ts'
import {contacts} from '../src/life/contacts.ts'
import {createParked} from '../src/roma/parked.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {separation} from '../src/sim/parking-impact.ts'

await Physics.init()
const dt=1/60
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}

// A straight corridor exists for the whole car. A short arc clears the
// closest flank but can leave the rear quarter aimed at a second corner.
function backOut(t,mode,kph,side,kind){
  const physics=new Physics(),support=new VehicleSupport(),pedals=new Pedals()
  const drive=mode==='stock'?undefined:new StreetDrive(support,mode)
  const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
  const model=fleet.take(6601),m=new Motor(physics,'car',600,230,0,model.target)
  const wall={x:600,z:233.55,width:10,depth:1,height:5,yaw:0}
  const angle=.4,offset=.935+.935*Math.cos(angle)+2.25*Math.sin(angle)+.074
  const flanks=[-1,1].map(i=>({kind:'car',x:600+i*side*offset,z:230-(i<0?1.6:2.8),
    y:2,yaw:i*side*angle,speed:0,stoppedFor:'signal'}))
  const statics=kind==='solid'?[{x:600-side*1.868,z:226,width:1.87,depth:4.5,height:3,yaw:0}]:
    kind==='deep'||kind==='clearing'?[{x:600-side*1.94,z:230+(kind==='deep'?-4.8:4.8),
      width:1.87,depth:4.5,height:3,yaw:0}]:[]
  const parked=kind==='parked'?flanks:[],cars=kind==='traffic'?flanks:[]
  const life=new StreetLife(new Group(),[],parked)
  life.traffic={cars,people:[]}
  const bodies=[...parked,...cars].map(c=>({...c,width:1.87,depth:4.5}))
  const margin=(x,z,yaw)=>{
    const a={x,z,yaw,width:m.width,depth:m.length}
    return Math.min(separation(a,wall),...statics.map(b=>separation(a,b)),
      ...bodies.map(b=>separation({...a,width:1.87},b)-.024))
  }
  try{
    physics.replace([wall,...statics])
    m.y=2;m.seated=true;m.speed=kph/3.6
    support.update(m,deck,dt,model.root)
    let hit=-1,reverse=-1,start=0,damage=0,gap=Infinity
    for(let i=0;i<205;i++){
      const braking=hit>=0&&i>=hit+15,key=braking?'BrakeReverse':'ShiftLeft'
      const cmd=pedals.command({right:braking?side:0,forward:0,down:(...keys)=>keys.includes(key)},m.speed,dt)
      const {x,z}=m
      if(reverse<0&&cmd.forward===-1){
        reverse=i;start=z
        for(let j=0;j<=80;j++)assert.ok(margin(x,z-j*.05,0)>.01,'straight exit must exist')
      }
      m.step(cmd,dt,deck,life.clearTurn,drive)
      contacts(life.traffic,parked,{},m,{x,z})
      support.update(m,deck,dt,model.root)
      if(hit<0&&m.damage){hit=i;damage=m.damage}
      gap=Math.min(gap,margin(m.x,m.z,m.yaw))
      if(reverse>=0&&i===reverse+135)break
    }
    const retreat=start-m.z
    t.diagnostic(JSON.stringify({hit,reverse,retreat,gap,speed:m.speed}))
    assert.ok(hit>0&&reverse>=hit+30)
    assert.ok(gap>0&&damage===m.damage)
    assert.ok(retreat>3&&m.speed< -2,'jammed in a clear reverse lane')
    if(kind==='clearing')assert.ok(side*m.yaw>.9,'a departing front corner must retain steering')
  }finally{life.dispose();fleet.dispose();physics.dispose()}
}

for(const [mode,kph,kind] of [['stock',10,'solid'],['compliant',50,'traffic'],['rack',30,'parked'],
  ['compliant',50,'deep'],['rack',50,'deep'],['stock',50,'clearing'],['rack',50,'clearing']])
for(const side of [-1,1])test(mode+' full lock after '+kph+' km/h impact clears '+kind+' side '+side,
  t=>backOut(t,mode,kph,side,kind))
