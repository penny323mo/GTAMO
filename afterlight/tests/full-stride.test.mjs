import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

for(const speed of [2.2,5.4])test('dressed courier drives both hands through the full stride at '+speed,t=>{
 const {root,rig}=actor(baseHeight),running=speed>3
 t.after(()=>rig.dispose())
 const points=[[],[]],leans=[],chest=[]
 const at=name=>rig.joints[name].getWorldPosition(new Vector3())
 for(let i=0;i<=240;i++){
  root.position.z=speed*i/60
  rig.pose({time:i/60,speed,action:running?'run':'walk'})
  if(i<60)continue
  const hips=at('pelvis'),neck=at('neck')
  leans.push(neck.clone().sub(hips).normalize().z)
  chest.push(neck.x)
  for(const [j,s] of ['L','R'].entries())points[j].push(at('hand.'+s).sub(hips))
 }
 const span=data=>Math.max(...data)-Math.min(...data)
 const arms=points.map(points=>({
  sweep:span(points.map(p=>p.z)),across:span(points.map(p=>p.x)),
  rise:Math.max(...points.filter(p=>p.z>.18).map(p=>p.y))
 }))
 const lean=leans.reduce((a,b)=>a+b)/leans.length
 t.diagnostic(JSON.stringify({arms,lean,shift:span(chest)}))
 for(const arm of arms){
  assert.ok(arm.sweep>(running?.5:.34),'fore-aft arm swing')
  assert.ok(arm.across>(running?.12:.055),'side to centre')
  if(running)assert.ok(arm.rise>.25,'wrist lift')
 }
 assert.ok(lean>(running?.215:.095),'forward drive')
})
