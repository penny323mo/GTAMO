import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,PerspectiveCamera} from 'three'
import {ExitCamera} from '../src/render/exit-camera.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {ChaseCamera,indexSolids,intersects} from '../src/render/chase.ts'

const dt=1/60
function take(post,drag,scale=1,aspect=669/867,extraOnly=false){
  const [u,v,height,width=.18,depth=.18,base=0]=post
  const yaw=extraOnly?.85:0,c=Math.cos(yaw),s=Math.sin(yaw),x=37.4,z=-12
  const items=[{x:x+c*u+s*v,z:z-s*u+c*v,width,depth,base,height,yaw}]
  const walk=extraOnly?[]:items,extra=extraOnly?items:[],[box]=indexSolids(items)
  const car={x,z,y:0,speed:0,width:1.82,length:4.48,yaw,kind:'car'}
  const person={x:x-1.53*c,z:z+1.53*s,y:0,ground:0,speed:0,yaw}
  const camera=new PerspectiveCamera(63,aspect,.05,200),aim=new Vector3(),eye=camera.position
  const motor=new MotorCamera(),chase=new ChaseCamera()
  motor.follow(camera,aim,car,items,[],dt)
  assert.ok(motor.safe)
  const view=new ExitCamera(camera,aim,car),prev=eye.clone(),prevAim=aim.clone()
  const dir=new Vector3(),old=new Vector3().subVectors(aim,eye)
  const to=new Vector3(),focus=new Vector3()
  let peak=0,maxTurn=0,maxAim=0,arrival=0
  for(let k=1;k<=98;k++){
    const t=Math.min(1,k*dt/1.56),a=Math.max(0,Math.min(1,(t-.07)/.8))
    const swing=drag===2?1.32*Math.sin(2*Math.PI*a):drag*2.71*a
    chase.update(camera,aim,person,{yaw:yaw+swing,pitch:.18+(drag?.19*Math.sin(a*Math.PI):0)},scale,walk,dt)
    to.copy(eye);focus.copy(aim)
    if(t<1)view.update(t,camera,aim,walk,extra)
    const delta=eye.distanceTo(prev)
    peak=Math.max(peak,delta)
    maxAim=Math.max(maxAim,aim.distanceTo(prevAim))
    dir.subVectors(aim,eye)
    maxTurn=Math.max(maxTurn,dir.angleTo(old))
    if(k===93)arrival=Math.max(eye.distanceTo(to),aim.distanceTo(focus))
    if(!chase.safe||dir.length()<=1.9||k===1&&delta>=.25||peak>=.39||maxAim>=.18||maxTurn>=.15||arrival>=.2||
      t<1&&intersects(box,eye,eye,eye.y,eye.y,.18)||intersects(box,eye,prev,prev.y,prev.y,.13)||
      intersects(box,eye,aim,aim.y-.1,aim.y+.1,.125)){
      assert.fail(JSON.stringify({post,drag,scale,aspect,extraOnly,k,peak,maxAim,maxTurn,arrival,eye,aim}))
    }
    prev.copy(eye);prevAim.copy(aim);old.copy(dir)
  }
  return {peak,maxTurn,maxAim,arrival}
}

function batch(t,routes,expected){
  const maxima={peak:0,maxTurn:0,maxAim:0,arrival:0}
  for(const args of routes){
    const sample=take(...args)
    for(const key of Object.keys(maxima))maxima[key]=Math.max(maxima[key],sample[key])
  }
  assert.equal(routes.length,expected)
  t.diagnostic(JSON.stringify({routes:routes.length,...maxima}))
}

test('exit camera · tall posts and tight inside passes during live orbits',t=>{
  const routes=[]
  for(const x of [-1.56,-1.34,-1.12,-.9,-.68,-.46])for(const z of [-6.3,-5.8,-5.2,-4.6,-4.15,-3.8,-3.5,-3.2,-2.9]){
    for(const height of [1.5,2.17,2.9,3.53,5.5])for(const drag of [0,-1,1,2])routes.push([[x,z,height],drag])
  }
  batch(t,routes,1080)
})

for(const extra of [false,true])test('exit camera · body scale and aspect · '+(extra?'camera bounds on diagonal':'street obstacles'),t=>{
  const posts=[[-.83,-5.8,3],[-.96,-3.2,2.2],[-1.07,-5,3.2],[.08,-4.6,2.3],[-.9,-4.5,3.4],[-1.01,-5.68,2.2,.42,.43,2.66]]
  const routes=[]
  for(const post of posts)for(const scale of [1.55/1.785669,1,1.98/1.785669]){
    for(const aspect of [320/568,669/867,844/390])for(const drag of [0,-1,1,2])routes.push([post,drag,scale,aspect,extra])
  }
  batch(t,routes,216)
})
