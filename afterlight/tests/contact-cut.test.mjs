import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {figure} from './figure-ground-sample.mjs'
import {AuthorGround,authorClock} from '../src/actors/author-ground.ts'
import {newMotion} from '../src/actors/locomotion.ts'
import {Walker} from '../src/sim/walk.ts'

const axis=new Vector3(0,1,0)
function closest(mesh,knee){
 const pos=mesh.geometry.attributes.position,p=new Vector3()
 let index=-1,best=Infinity
 for(let i=0;i<pos.count;i++){
  const d=p.fromBufferAttribute(pos,i).distanceTo(knee)
  if(d<best){index=i;best=d}
 }
 return index
}
async function trial(name,mode,hz=60,angle=90,run=false,pressure=1,seconds=1.66){
 const a=await figure(name,1.785669),w=new Walker({move:(_,d)=>d},0,0)
 const mesh=a.root.getObjectByName(name==='natural'?'Trousers':'StreetBody')
 const marks=['L','R'].map(s=>closest(mesh,a.hero.joints['knee.'+s].getWorldPosition(new Vector3())))
 const ground=()=>0,old=AuthorGround.prototype.apply,last=[],seen=new Set(),before={}
 ground.step=()=>0
 let source=0,start=0,cut=0,entry=0,knee=0,min=1,drift=0,anchors=0
 AuthorGround.prototype.apply=function(...args){
  old.apply(this,args)
  source=Math.max(...this.feet.map(f=>f.load?f.raw.distanceTo(f.ankle):0))
 }
 const point=new Vector3()
 try{
  w.yaw=0;a.hero.setLocomotion(mode)
  for(let i=0;i<seconds*hz;i++){
   w.step({yaw:i<hz?0:angle*Math.PI/180,forward:pressure,run,groundResponse:'capture'},1/hz)
   a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
   a.hero.pose({time:(i+1)/hz,action:w.action,speed:w.speed,ground,groundTravel:w.travel})
   a.root.updateMatrixWorld(true)
   seen.add(a.hero.capture.clip)
   if(i<.85*hz)start=Math.max(start,source)
   if(i>=hz){
    cut=Math.max(cut,source)
    if(i<1.25*hz)entry=Math.max(entry,source)
   }
   for(const [j,index] of marks.entries()){
    const p=mesh.getVertexPosition(index,new Vector3()).applyMatrix4(mesh.matrixWorld).sub(a.root.position).applyAxisAngle(axis,-w.yaw)
    if(last[j]&&i>=hz)knee=Math.max(knee,p.distanceTo(last[j]))
    last[j]=p
   }
   for(const s of ['L','R']){
    const locked=a.hero.motion[s].locked,foot=a.mesh,state=before[s]
    const vertices=[]
    if(locked&&state?.locked)anchors++
    for(const index of a.ids[s]){
     foot.getVertexPosition(index,point).applyMatrix4(foot.matrixWorld)
     min=Math.min(min,point.y)
     if(locked){
       if(state?.locked)drift=Math.max(drift,state.vertices[vertices.length].distanceTo(point))
       vertices.push(point.clone())
     }
    }
    before[s]={locked,vertices}
   }
  }
  return {start,entry,cut,knee,min,drift,anchors,seen:[...seen],end:[w.x,w.y,w.z]}
 }finally{a.hero.dispose();AuthorGround.prototype.apply=old}
}

for(const name of ['natural','tee','casual'])test('the visible rig keeps a contact-synchronized cut on '+name,async t=>{
 const base=await trial(name,'K'),after=await trial(name,'L')
 t.diagnostic(JSON.stringify({name,base,after}))
 assert.deepEqual(after.end,base.end)
 assert.ok(after.seen.some(k=>k.startsWith('CurveWalk')))
 assert.ok(after.start<base.start*.70,'loaded start ankle overshoot')
 assert.ok(after.entry<base.entry*.70,'entry ankle correction')
 assert.ok(after.cut<base.cut*.70,'exit ankle correction')
 assert.ok(after.knee<base.knee*.75,'peak near-knee vertex displacement')
 assert.ok(after.min>=-.003&&after.anchors>10&&after.drift<=.001)
})

for(const angle of [-90,90])for(const [pressure,take] of [[.642,'CurveJog'],[1,'CurveRun']])
test(take+' is active at '+angle+' degrees without displacing the planted leg',async()=>{
 const read=mode=>trial('natural',mode,60,angle,true,pressure,1.86)
 const base=await read('K'),next=await read('L')
 assert.equal(base.seen.some(x=>x.startsWith('Curve')),false)
 assert.ok(next.seen.includes(take+(angle<0?'R':'L')))
 assert.deepEqual(next.end,base.end)
 assert.ok(next.min>=-.003&&next.anchors>10&&next.drift<.001)
 if(pressure===1){
  // The sprint layer preserves the original leg track. Using the jog
  // retarget on a sprint doubled the worst ankle correction.
  assert.ok(next.cut<=base.cut+1e-5&&next.knee<=base.knee+1e-5)
 }else assert.ok(next.cut<base.cut*.8&&next.knee<base.knee*.85)
})

test('seeking across an interrupted curve cannot aim at the previous root sample',()=>{
 const m=newMotion(),root=new Group()
 root.position.set(4,0,1)
 root.rotation.y=-.83
 authorClock(m,{time:2,speed:2,action:'walk',phase:.6,groundTravel:{clip:'B9'}},root,1,true,true,true,true)
 assert.equal(m.elapsed,0)
 assert.ok(Math.abs(m.yaw+.83)<1e-7)
})
