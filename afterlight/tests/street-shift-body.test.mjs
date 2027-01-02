import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {unpack} from '../src/actors/figure-pack.ts'
import {buildFigure,writeGait} from '../src/actors/figures.ts'
import {FigureGait,readMotions} from '../src/actors/figure-gait.ts'
import {FigureShift} from '../src/actors/figure-shift.ts'
import {StrideShift,StrollWatch,stroll} from '../src/sim/stride-shift.ts'
import {paceStep,paces} from '../src/sim/stride-pace.ts'
const asset=n=>{const b=readFileSync('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const {meta}=unpack(asset('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
const walk=readMotions(asset('people-motion.bin')),deeds=readMotions(asset('people-action.bin'))
const dt=1/60
/** Somebody runs under a plan of [ticks, heading, pace]; what the shoes did on the pavement. */
function run(plan,old=false){
  const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
  const gait=new FigureGait(walk,'m'),shift=new StrideShift(),show=new FigureShift(deeds,f.hip)
  const feet=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'].map(n=>f.bones.find(b=>b.name===n)),out=[]
  let vx=0,vz=0,x=0,z=0,yaw=0,t=0
  for(const [ticks,way,pace] of plan)for(let i=0;i<ticks;i++){
    const n=old?paceStep(vx,vz,yaw,Math.sin(way),Math.cos(way),pace,dt):shift.step(vx,vz,yaw,Math.sin(way),Math.cos(way),pace,dt)
    ;({vx,vz,yaw}=n);x+=vx*dt;z+=vz*dt;t+=dt
    gait.update({time:t,speed:Math.hypot(vx,vz),yaw})
    if(!old)show.apply(gait,shift.now,yaw,Math.hypot(vx,vz),dt)
    writeGait(f,gait);f.root.position.set(x,0,z);f.root.rotation.y=yaw;f.root.updateMatrixWorld(true)
    out.push({x,z,yaw,v:Math.hypot(vx,vz),kind:shift.now?.kind,shown:show.shown,hips:f.bones[0].position.y,turns:f.bones.slice(0,walk.body).map(b=>b.quaternion.clone()),feet:feet.map(b=>b.getWorldPosition(new Vector3()))})
  }
  return out
}
/** Metres that the stiller end of the stiller shoe slid between two ticks: with a foot down it is none. */
function slid(r,a,b){
  let sum=0
  for(let i=a+1;i<b;i++)sum+=Math.min(...r[i].feet.map((p,k)=>Math.hypot(p.x-r[i-1].feet[k].x,p.z-r[i-1].feet[k].z)))
  return sum
}
// The first four ticks are in the air or on the way from one recording to the other.
const back=[[70,0,paces.jog],[70,Math.PI,paces.jog]],halt=[[70,0,paces.jog],[70,0,0]],off=[[20,0,0],[70,0,paces.jog]]
test('a runner who turns back plants a foot and pushes off from it',()=>{
  const now=run(back),old=run(back,true)
  assert.ok(now.some(r=>r.kind==='turnback'&&r.v===0),'comes to rest over the foot')
  const a=slid(now,74,105),b=slid(old,74,105)
  assert.ok(a<b*.45,`slid ${a.toFixed(2)} m, before ${b.toFixed(2)} m`)
  assert.ok(now.findIndex((r,i)=>i>70&&r.v>paces.jog-.05)<70+45,'back at full pace within three quarters of a second')
  assert.ok(Math.abs(Math.cos(now.at(-1).yaw)+1)<.001)
})
test('a runner who pulls up or sets off does not skate',()=>{
  for(const [plan,from,to] of [[halt,74,95],[off,22,46]]){
    const a=slid(run(plan),from,to),b=slid(run(plan,true),from,to)
    assert.ok(a<b*.6,`slid ${a.toFixed(2)} m, before ${b.toFixed(2)} m`)
  }
})
test('no joint jumps when a recording takes over from the stride or hands it back',()=>{
  for(const [name,plan] of Object.entries({back,halt,off,sprint:[[90,0,paces.sprint],[80,2.6,paces.sprint]],fickle:[[60,0,paces.jog],[8,Math.PI,paces.jog],[9,0,paces.jog],[6,0,0],[7,Math.PI,paces.jog],[40,0,0]]})){
    const r=run(plan)
    for(let i=2;i<r.length;i++){
      assert.ok(Math.abs(r[i].hips-r[i-1].hips)<.042,`${name} ${i}: hips ${r[i].hips-r[i-1].hips}`)
      for(let j=1;j<walk.body;j++){const a=r[i].turns[j].angleTo(r[i-1].turns[j]);assert.ok(a<.6,`${name} ${i}: ${walk.bones[j]} turned ${a.toFixed(2)}`)}
    }
    assert.equal(r.at(-1).shown,0,name+' goes back to the stride')
  }
})
test('a wall, a new thought or a let-go stick ends the deed',()=>{
  const s=new StrideShift()
  for(let i=0;i<40;i++)s.step(0,0,0,0,1,paces.jog,dt)
  assert.equal(s.now===undefined||s.now.gone<1,true)
  const r=run([[70,0,paces.jog],[6,Math.PI,paces.jog],[30,0,paces.jog]])
  assert.ok(Math.abs(r.at(-1).yaw)<.05&&r.at(-1).v>3)
})
test('a runner who turns back sinks over bent knees and throws the weight to where the run goes next',async()=>{
 const {Bone,Quaternion,Vector3}=await import('three'),{FigureShift}=await import('../src/actors/figure-shift.ts')
 const names=['Hips','Spine','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'],at=[[0,.92,0],[0,.1,0],[.1,0,0],[0,-.42,0],[0,-.42,0],[-.1,0,0],[0,-.42,0],[0,-.42,0]],parent=[-1,0,0,2,3,0,5,6]
 const bones=names.map((n,i)=>{const b=new Bone();b.name=n;b.position.set(...at[i]);return b});bones.forEach((b,i)=>parent[i]>=0&&bones[parent[i]].add(b))
 const turn=Object.assign(Object.create(FigureShift.prototype),{hip:.92,dig:1,toward:0}),where=n=>bones[names.indexOf(n)].getWorldPosition(new Vector3())
 bones[0].updateMatrixWorld(true);const before=['LeftFoot','RightFoot'].map(where),hips=where('Hips')
 turn.settle(bones);bones[0].updateMatrixWorld(true)
 ;['LeftFoot','RightFoot'].forEach((n,i)=>assert.ok(where(n).distanceTo(before[i])<.01,n+' stays '+where(n).distanceTo(before[i]).toFixed(3)))
 const now=where('Hips');assert.ok(hips.y-now.y>.1,'sinks');assert.ok(now.z-hips.z>.07,'moves over')
 const back=new Vector3(0,1,0).applyQuaternion(bones[1].getWorldQuaternion(new Quaternion()));assert.ok(back.z>.15,'leans '+back.z.toFixed(2))
})
test('the throw of a turn is over within the first step out, not carried into the run',async()=>{
 const {FigureShift}=await import('../src/actors/figure-shift.ts'),{FigureGait,readMotions}=await import('../src/actors/figure-gait.ts'),{readFile}=await import('node:fs/promises')
 const open=async n=>{const b=await readFile('public/assets/'+n);return readMotions(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
 const gait=new FigureGait(await open('people-motion.bin'),'m'),show=new FigureShift(await open('people-action.bin'),.92)
 const s={kind:'turnback',serial:1,gone:0,left:1.3,rest:0,from:0,to:Math.PI,side:1};let time=0,most=0
 const go=n=>{for(let i=0;i<n;i++){time+=1/60;gait.update({time,speed:3,yaw:0});show.apply(gait,s,0,3,1/60);most=Math.max(most,show.dig)}}
 for(let i=0;i<24;i++){s.left=1.3*(1-i/24)**2;go(1)}s.left=0;go(4);assert.ok(most>.5)
 for(let i=0;i<20;i++){s.gone=.6*i/20;go(1)}assert.ok(show.dig<.25,'still thrown '+show.dig.toFixed(2))
})
test('a walker sets off and comes to rest over planted shoes, and no joint jumps',()=>{
  const plans={off:[[20,0,0],[90,0,paces.walk]],halt:[[80,0,paces.walk],[70,0,0]],quick:[[10,0,0],[14,0,paces.walk],[30,0,0],[50,1.5,paces.walk],[50,0,paces.jog],[60,0,0]]}
  for(const [name,from,to] of [['off',22,70],['halt',82,125]]){
    const a=slid(run(plans[name]),from,to),b=slid(run(plans[name],true),from,to)
    assert.ok(a<b*.6,`${name} slid ${a.toFixed(2)} m, before ${b.toFixed(2)} m`)
  }
  for(const [name,plan] of Object.entries(plans)){
    const r=run(plan);assert.equal(r.at(-1).shown,0)
    for(let i=2;i<r.length;i++)for(let j=1;j<walk.body;j++)assert.ok(r[i].turns[j].angleTo(r[i-1].turns[j])<.6,`${name} ${i}: ${walk.bones[j]}`)
  }
  assert.ok(run(plans.off).some(r=>r.kind==='walkoff')&&run(plans.halt).some(r=>r.kind==='walkstop'))
})
test('a passer-by is seen taking the first step and easing to a halt, and nothing else',()=>{
  const w=new StrollWatch(),seen=[];let v=0
  const go=(n,f)=>{for(let i=0;i<n;i++){v=f(v);const k=w.step(v,0,dt)?.kind;if(k!==seen.at(-1))seen.push(k)}}
  go(30,()=>0);go(120,v=>Math.min(1.3,v+3.4*dt));go(90,v=>Math.max(0,v-stroll.stop*dt));go(60,()=>0)
  assert.deepEqual(seen,['walkoff',undefined,'walkstop',undefined])
  // Stopped dead by a door or a car: no glide that never happened.
  go(40,()=>1.3);seen.length=0;go(30,()=>0);assert.ok(!seen.includes('walkstop'))
})
