import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {setup} from './hail-world.mjs'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

function observe(car,zone,aspect,hz,traffic){
 const rig=new MotorCamera(),focus=new Vector3()
 const cam=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
 const dt=1/hz,eye=new Vector3()
 let jump=0,late=0
 for(let i=0;i<=2*hz;i++){
  rig.follow(cam,focus,car,zone.obstacles,zone.roma.cameraBounds,dt,traffic)
  assert.ok(rig.safe)
  const delta=eye.distanceTo(cam.position)
  if(i>0)jump=Math.max(jump,delta)
  if(i>hz)late=Math.max(late,delta)
  eye.copy(cam.position)
 }
 return {jump,late}
}

test('Rua de Roma B1 keeps a stable chase view in neutral even when the low boom hits the street edge',t=>{
 const {waterfront,zone,life,close}=setup()
 t.after(close)
 const fleet=waterfront.roma.parked
 const {target}=fleet.take(6601)
 const car={...target,kind:target.motorKind,speed:0}
 const cases=[]
 for(const hz of [30,60,120])for(const aspect of [2854/2008,951/585,594/368,382/580,932/348]){
  cases.push({hz,aspect,...observe(car,zone,aspect,hz,life.traffic.cars)})
 }
 t.diagnostic(JSON.stringify(cases.filter(x=>x.aspect===2854/2008)))
 assert.ok(cases.every(x=>x.jump<.002),JSON.stringify(cases.filter(x=>x.jump>=.002)))
 assert.ok(fleet.park(car))
})

test('all occupied Roma bays settle while parked with the chassis camera',t=>{
 const {waterfront,zone,close}=setup()
 t.after(close)
 const fleet=waterfront.roma.parked,failed=[]
 for(const p of romaParking(romaCurb)){
  const {target}=fleet.take(p.seed)
  const car={...target,kind:target.motorKind,speed:0}
  for(const aspect of [2854/2008,669/951,932/348]){
   const {late}=observe(car,zone,aspect,60)
   if(late>.002)failed.push([p.seed,aspect,late])
  }
  assert.ok(fleet.park(car))
 }
 assert.deepEqual(failed,[])
})
