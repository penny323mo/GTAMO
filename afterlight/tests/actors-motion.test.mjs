import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {createPerson} from '../src/actors/index.ts'

const tau=Math.PI*2
const world=(who,name)=>who.root.getObjectByName(name).getWorldPosition(new Vector3())
const rotation=(who,name)=>who.root.getObjectByName(name).getWorldQuaternion(new Quaternion())
const sole=(actor,s='L')=>new Vector3(0,-.092,0).applyQuaternion(rotation(actor,'foot.'+s)).add(world(actor,'foot.'+s))

test('hip and shoulder counter-rotation, elbow flexion and ankle recovery survive a loop seam',()=>{
 const a=createPerson({hero:true})
 const s={action:'run',time:0,speed:5.4}
 let minElbow=Infinity,maxElbow=-Infinity,peakPitch=0,maxLift=0,opposed=0
 for(let i=0;i<120;i++){
    a.pose({...s,phase:i/120})
    const hip=world(a,'thigh.L').z-world(a,'thigh.R').z
    const shoulders=world(a,'shoulder.L').z-world(a,'shoulder.R').z
    if(hip*shoulders<-.00063)opposed++
    const elbow=-a.root.getObjectByName('elbow.L').rotation.x
    minElbow=Math.min(minElbow,elbow);maxElbow=Math.max(maxElbow,elbow)
    const pitch=new Vector3(0,0,1).applyQuaternion(rotation(a,'foot.L'))
    peakPitch=Math.max(peakPitch,-pitch.y)
    maxLift=Math.max(maxLift,world(a,'foot.L').y-.092)
 }
 assert.ok(opposed>62,'hip and shoulder oppose on '+opposed+'/120 frames')
 assert.ok(minElbow>.77 && maxElbow<1.95 && maxElbow-minElbow>.23,'elbow range '+[minElbow,maxElbow])
 assert.ok(peakPitch>.55 && maxLift>.272,'ankle recovery '+[peakPitch,maxLift])
 for(const phase of [0,.25,.52,.81]){
   a.pose({...s,phase});const p=world(a,'foot.L')
   a.pose({...s,phase:phase+1});assert.ok(world(a,'foot.L').distanceTo(p)<1e-5)
 }
 a.dispose()
})

for(const mode of ['straight','uphill','left','right']){
 test('stance locks in world space with a measured sole tangent on '+mode,()=>{
  const a=createPerson({hero:true})
  const v=5.4,fps=120,w=mode==='left'?1.93:mode==='right'?-1.93:0
  const ground=(x,z)=>mode==='uphill'?.105*z+.027*x:0
  let maximum=0,low=Infinity,support=0,tilt=0,maxHeight=0
  const locked={}
  for(let i=0;i<fps*3;i++){
    const time=i/fps,yaw=w*time
    const x=w?v*(1-Math.cos(yaw))/w:0,z=w?v*Math.sin(yaw)/w:v*time
    a.root.position.set(x,ground(x,z),z)
    a.root.rotation.y=yaw
    a.pose({time,speed:v,action:'run',ground,turnRate:w})
    const shoulder=world(a,'chest').sub(world(a,'pelvis')).applyAxisAngle(new Vector3(0,1,0),-yaw)
    if(i>60)tilt+=shoulder.x
    for(const s of ['L','R']){
      const p=sole(a,s),height=p.y-ground(p.x,p.z)
      assert.ok(Number.isFinite(height))
      low=Math.min(low,height);maxHeight=Math.max(maxHeight,height)
      if(!a.motion?.[s].planted){locked[s]=null;continue}
      support++
      if(!locked[s])locked[s]=p
      maximum=Math.max(maximum,p.distanceTo(locked[s]))
      const end=new Vector3(0,-.092,.173).applyQuaternion(rotation(a,'foot.'+s)).add(world(a,'foot.'+s))
      assert.ok(Math.abs(end.y-ground(end.x,end.z))<.0025,'toe does not match grade')
    }
  }
  assert.ok(support>155,'recorded support samples '+support)
  assert.ok(maximum<.006,'planted sole moved '+maximum+' m')
  assert.ok(low>-.009 && maxHeight>.26,'foot height '+[low,maxHeight])
  if(w)assert.ok(Math.sign(w)*tilt/(fps*3-61)>.034,'failed to lean into the turn')
  a.dispose()
 })
}

test('a tight 0.58 m walking arc keeps planted feet out of the crossover snap',()=>{
 const a=createPerson({hero:true})
 const anchors={}
 let drift=0,peak=0
 const previous={}
 for(let i=0;i<360;i++){
   const time=i/120,yaw=time*3.82,r=2.2/3.82
   a.root.position.set(r*(1-Math.cos(yaw)),0,r*Math.sin(yaw))
   a.root.rotation.y=yaw
   a.pose({time,action:'walk',speed:2.2})
   for(const s of ['L','R']){
     const f=sole(a,s)
     if(previous[s])peak=Math.max(peak,previous[s].distanceTo(f)*120)
     previous[s]=f
     if(!a.motion[s].planted){anchors[s]=undefined;continue}
     anchors[s]??=f.clone()
     drift=Math.max(drift,f.distanceTo(anchors[s]))
   }
 }
 assert.ok(drift<.006,'lateral foot lock slipped '+drift)
 assert.ok(peak<11,'peak foot speed '+peak)
 a.dispose()
})
