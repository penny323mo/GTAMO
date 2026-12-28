import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ExitCamera} from '../src/render/exit-camera.ts'
import {ChaseCamera,indexSolids,intersects} from '../src/render/chase.ts'
import {setup} from './hail-world.mjs'

const dt=1/60,yaw=Math.PI/2
// Two real stops from continuous play. Keep the driving camera and street
// geometry identical while checking intervening and neighbouring positions.
function walk(zone,boxes,x,aspect,scale){
 const car={x,y:0,z:-1.457,yaw}
 const p={x,y:0,z:.073,yaw,ground:0,speed:0}
 const camera=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
 const aim=new Vector3(x,1.5289,car.z),eye=camera.position.set(x-7.7114350864232,3.358901166087388,car.z)
 const view=new ExitCamera(camera,aim,car),chase=new ChaseCamera()
 const prev=eye.clone(),last=aim.clone(),to=new Vector3(),target=new Vector3()
 const direction=new Vector3(),old=new Vector3().subVectors(aim,eye)
 let step=0,turn=0,arrival=0,blocked=0,reversals=0,velocity=0
 for(let k=1;k<=98;k++){
  chase.update(camera,aim,p,{yaw,pitch:.18},scale,zone.obstacles,dt)
  assert.ok(chase.safe)
  to.copy(eye);target.copy(aim)
  if(k<94)view.update(k*dt/1.56,camera,aim,zone.obstacles,zone.roma.cameraBounds)
  if(k===93)arrival=Math.max(eye.distanceTo(to),aim.distanceTo(target))
  if(boxes.some(b=>intersects(b,eye,prev,prev.y,prev.y,.13)||
   intersects(b,eye,aim,aim.y-.1,aim.y+.1,.125)))blocked++
  const rise=eye.y-prev.y
  if(rise*velocity<-.0036)reversals++
  step=Math.max(step,eye.distanceTo(prev))
  turn=Math.max(turn,direction.subVectors(aim,eye).angleTo(old))
  assert.ok(aim.distanceTo(last)<.18)
  velocity=rise;prev.copy(eye);last.copy(aim);old.copy(direction)
 }
 return {x,aspect,scale,step,turn,arrival,blocked,reversals}
}

test('Roma parking row keeps the view clear to the shoulder as well as the planted body',t=>{
 const {zone,close}=setup();t.after(close)
 const boxes=indexSolids([...zone.obstacles,...zone.roma.cameraBounds]).filter(b=>Math.abs(b.x-36)<b.reachX+12&&Math.abs(b.z)<b.reachZ+9)
 const results=[]
 const positions=[35.89648724786062,36.53942691950185,35.77,36,36.25,36.45,36.7,36.9,37.12]
 for(const aspect of [669/867,390/844,844/390])for(const scale of [proportions(baseLook).scale,1.55/1.785669,1.98/1.785669]){
  for(const x of positions)results.push(walk(zone,boxes,x,aspect,scale))
 }
 const bad=results.filter(r=>r.step>=.39||r.turn>=.15||r.arrival>=.2||r.blocked||r.reversals)
 t.diagnostic(JSON.stringify({runs:results.length,bad:bad.length,first:bad.slice(0,2),peak:Math.max(...results.map(r=>r.step))}))
 assert.equal(results.length,81)
 assert.equal(bad.length,0)
})
