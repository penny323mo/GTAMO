import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const span=a=>Math.max(...a)-Math.min(...a)
function correlation(a,b){
 const x=mean(a),y=mean(b)
 let ab=0,aa=0,bb=0
 for(let i=0;i<a.length;i++){
  const u=a[i]-x,v=b[i]-y
  ab+=u*v;aa+=u*u;bb+=v*v
 }
 return ab/Math.sqrt(aa*bb)
}
function measure(mode,speed,hz){
 const {rig,root,controls}=actor(baseHeight)
 try{
  rig.setLocomotion(mode)
  const clips=new Set(),belt=[],shoulder=[],arms=[],legs=[],hip=[],rise=[]
  const at=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position)
  const axis=name=>at(name+'.L').sub(at(name+'.R'))
  const yaw=v=>Math.atan2(v.z,v.x)*180/Math.PI
  const ground=()=>0,previous={}
  let cadence=0,low=Infinity,gap=-Infinity,air=0,both=0,slip=0,handSpeed=0,knees=1
  for(let i=0;i<4*hz;i++){
   root.position.z=i*speed/hz
   rig.pose({time:i/hz,action:speed>2.2?'run':'walk',speed,ground})
   if(i<hz)continue
   root.updateMatrixWorld(true)
   clips.add(rig.capture.clip)
   cadence+=rig.motion.cadence
   belt.push(yaw(axis('thigh')));shoulder.push(yaw(axis('shoulder')))
   arms.push(axis('hand').z);legs.push(axis('foot').z)
   hip.push(at('pelvis').x);rise.push(at('pelvis').y)
   knees=Math.min(knees,axis('knee').x)
   let n=0
   for(const s of ['L','R']){
    const vs=controls[s].outsole(),hand=at('hand.'+s),load=rig.capture.contact[s]===1,prev=previous[s]
    let j=0
    for(let k=1;k<vs.length;k++)if(vs[k].y<vs[j].y)j=k
    if(vs[j].y<.003)n++
    low=Math.min(low,vs[j].y)
    if(load)gap=Math.max(gap,vs[j].y)
    if(prev){
     handSpeed=Math.max(handSpeed,hand.distanceTo(prev.hand)*hz)
     if(prev.load&&load)slip=Math.max(slip,Math.hypot(vs[j].x-prev.vs[j].x,vs[j].z-prev.vs[j].z))
    }
    previous[s]={vs,hand,load}
   }
   if(!n)air++
   if(n===2)both++
  }
  return {stepsPerMinute:cadence*120/hip.length,clips:[...clips].sort(),shoulder:span(shoulder),hip:span(hip),rise:span(rise),
   opposition:correlation(shoulder,belt),alternation:correlation(arms,legs),
   slip,knees,handSpeed,low,gap,air:air/hip.length,both:both/hip.length}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])for(const speed of [2.2,5.4]){
 test('R changes the full-body stride on long.glb, '+speed+' m/s at '+hz+' Hz',t=>{
  const walk=speed===2.2,now=measure('R',speed,hz)
  // The basketball sprint left the game. These are its recorded figures.
  const old=walk?measure('N',speed,hz):{stepsPerMinute:201.9,shoulder:54.79,handSpeed:{30:9.85,60:11.59,120:12.7}[hz],
   opposition:.548,clips:['CMUSprint1','CMUSprint2']}
  t.diagnostic(JSON.stringify({old,now},(_,v)=>typeof v==='number'?+v.toFixed(5):v))
  const key=walk?'CMUBrisk':'CMUSprint'
  assert.deepEqual(old.clips,[key+'1',key+'2'])
  if(!walk){
   const game=measure('N',speed,hz)
   assert.deepEqual(game.clips,now.clips)
   assert.ok(game.opposition<-.7&&game.alternation<-.8&&game.shoulder<40,'the game must sprint like a runner, not a dribbling player')
  }
  assert.deepEqual(now.clips,[key+'R1',key+'R2'])
  assert.ok(now.knees>.09&&now.low>-.002&&now.gap<.002&&now.slip<.004)
  assert.ok(now.alternation<-.8&&now.opposition<-.25)
  if(walk){
   assert.ok(now.hip>old.hip*1.3&&now.rise<old.rise*.85)
   assert.ok(now.air===0&&now.both>.01&&now.both<.13)
  }else{
   assert.ok(Math.abs(now.stepsPerMinute-old.stepsPerMinute)<1,'distance clock must survive the change of take')
   assert.ok(now.shoulder<old.shoulder*.6&&now.handSpeed<old.handSpeed*.82)
   assert.ok(now.air>.35&&now.air<.64&&now.both===0)
  }
 })
}

for(const hz of [30,60,120]){
 test('R uses both CMU 09 runs at the original jog cadence at '+hz+' Hz',t=>{
  const old=measure('N',2.7,hz),now=measure('R',2.7,hz)
  t.diagnostic(JSON.stringify({old,now},(_,v)=>typeof v==='number'?+v.toFixed(5):v))
  assert.deepEqual(old.clips,['CMUJog1','CMUJog2'])
  assert.deepEqual(now.clips,['CMUJogR1','CMUJogR2'])
  assert.ok(Math.abs(now.stepsPerMinute-old.stepsPerMinute)<1)
  assert.ok(now.knees>.12&&now.low>-.002&&now.gap<.002&&now.slip<.004)
  assert.ok(now.shoulder<old.shoulder*.7&&now.alternation<-.73)
  assert.ok(now.air>.22&&now.air<.45&&now.both===0)
 })
}

// Keep the high heel recovery and forward knee drive of the straight
// sprint, without bringing back the ball carrier's wide lateral throw.
for(const hz of [30,60,120])test('R sprint keeps the recovery leg high and the arm drive sagittal at '+hz+' Hz',t=>{
 const {root,rig}=actor(baseHeight)
 t.after(()=>rig.dispose())
 rig.setLocomotion('R')
 const samples=['L','R'].map(()=>({knee:[],heel:[],width:[],drive:[]}))
 const at=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position)
 const ground=()=>0
 for(let i=0;i<hz*4;i++){
  root.position.z=i*5.4/hz
  rig.pose({time:i/hz,action:'run',speed:5.4,ground})
  if(i<hz)continue
  root.updateMatrixWorld(true)
  for(const [j,side] of ['L','R'].entries()){
   const s=samples[j],thigh=at('knee.'+side).sub(at('thigh.'+side)),hand=at('hand.'+side).sub(at('pelvis'))
   s.knee.push(Math.atan2(thigh.z,-thigh.y)*180/Math.PI)
   s.heel.push(at('foot.'+side).y)
   s.width.push(hand.x);s.drive.push(hand.z)
  }
 }
 for(const s of samples){
  const knee=Math.max(...s.knee),heel=Math.max(...s.heel),width=span(s.width),drive=span(s.drive)
  t.diagnostic(JSON.stringify({knee,heel,width,drive}))
  assert.ok(knee>45&&heel>.54,'each leg must recover as a run, including the trailing side')
  assert.ok(width<.23&&drive>.46&&drive>2*width,'arm drive must stay mostly fore and aft')
 }
})
