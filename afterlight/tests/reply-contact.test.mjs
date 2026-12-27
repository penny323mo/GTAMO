import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Physics} from '../src/sim/physics.ts'

const point=o=>o.getWorldPosition(new Vector3())
function vertices(mesh,pattern){
 const list=[],id=mesh.geometry.attributes.skinIndex
 for(let i=0;i<id.count;i++){
  if(!pattern.test(mesh.skeleton.bones[id.getX(i)].name))continue
  list.push(mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
 }
 return list
}
function distance(a,b){
 let d=Infinity
 for(const v of a)for(const w of b)d=Math.min(d,v.distanceToSquared(w))
 return Math.sqrt(d)
}

function trace({height=baseHeight,variant=1,guard=false,back=.43,initial=1.15,rise=0,hz=60,block,turn=0,face=0,guardAt=18,changeAt,changeBy=0,jump=0,pressure=false,track=false}={}){
 const hero=actor(height).rig,npc=createPerson({variant})
 const heroOverlay=createEncounterPose(hero),npcOverlay=createNpcEncounterPose(npc)
 const physics=block?new Physics():{sight:()=>100}
 if(block)physics.replace([])
 const g=createEncounters({physics,kickScale:()=>hero.root.scale.y})
 const p={x:0,y:.105+rise,z:0,yaw:turn},n={id:11,x:initial*Math.sin(turn),y:.105,z:initial*Math.cos(turn),yaw:Math.PI+turn,variant,visible:true}
 const start={...n},dt=1/hz,samples=[]
 let gap=Infinity,limb=Infinity,hp=100,arm,pose,frame,through=-Infinity,counter=false,checked=0
 try{
  for(let k=0;k<95*hz/60;k++){
   const i=Math.floor((k+1)*60/hz)-1
   if(i>=18)p.yaw=turn+face
   if(i>=changeAt)p.y=.105+rise+jump
   const retreat=(i>=changeAt?changeBy:0)+back*Math.min(1,Math.max(0,(i-18)/23))
   p.z=-retreat*Math.cos(turn);p.x=-retreat*Math.sin(turn)
   if(block&&i===block.tick)physics.replace([block])
   g.step(dt,p,[n],{punch:k===0||pressure&&i===19,guard:guard&&i>=guardAt})
   const a=g.playerPose,b=g.npcPose(n.id)
   hero.root.position.set(p.x,p.y,p.z);hero.root.rotation.y=g.turns.hero??a?.yaw??p.yaw
   npc.root.position.set(n.x,n.y,n.z);npc.root.rotation.y=g.turns.other(n)??b?.yaw??n.yaw
   const moving=i>=18&&i<=41&&back>0
   hero.pose({time:k*dt,action:moving?'walk':'idle',speed:moving?back*60/23:0})
   npc.pose({time:k*dt,action:'idle',speed:0})
   heroOverlay.apply(dt,a);npcOverlay.apply(dt,b)
   hero.root.updateMatrixWorld(true);npc.root.updateMatrixWorld(true)
   const bones=npc.joints,skin=bones.pelvis.parent
   if(i>=24&&i<=85){
    const sample={i}
    for(const key of ['pelvis','grip.R','grip.L','shoulder.R','elbow.R','hand.R','foot.R','foot.L','head']){
      sample[key]=npc.root.worldToLocal(point(bones[key]))
    }
    if(track&&i>=39&&i<=69){
     const hand=vertices(skin,/^(hand|grip)\.R$/)
     const target=guard?vertices(hero.root.getObjectByName('BodySkin'),/^(Left|Right)(Arm|ForeArm|Hand)/):
       vertices(hero.root.getObjectByName('Polo'),/^(Spine|Neck|Chest)/i)
     sample.surface=distance(hand,target)
    }
    samples.push(sample)
    if(block&&i>=block.tick){
     for(const v of vertices(skin,/^(hand|grip|foot|knee|thigh)\.[LR]$/)){
      if(v.y>=block.base&&v.y<=block.base+block.height){checked++;through=Math.max(through,block.z+block.depth/2-v.z)}
     }
    }
   }
   if(!pose&&b?.stage==='active'&&b.action==='strike'){
    pose=b;frame=i;hp=g.hud.hp;counter=g.hud.canCounter;arm=a?.action
    const fist=vertices(skin,/^(hand|grip)\.R$/)
    const body=hero.root.getObjectByName('BodySkin')
    const target=guard?vertices(body,/^(Left|Right)(Arm|ForeArm|Hand)/):vertices(hero.root.getObjectByName('Polo'),/^(Spine|Neck|Chest)/i)
    assert.ok(fist.length>100&&target.length>100)
    gap=distance(fist,target)
    limb=distance(fist,vertices(body,guard?/^(Left|Right)(Arm|ForeArm|Hand)/:/^(Spine|Neck|Head)/i))
   }
   assert.equal(n.x,start.x);assert.equal(n.z,start.z);assert.equal(n.yaw,start.yaw)
   assert.equal(npc.root.scale.x,1)
  }
 }finally{hero.dispose();npc.dispose();physics.dispose?.()}
 return {gap,limb,hp,arm,frame,counter,through,checked,finalHP:g.hud.hp,samples}
}

for(const options of [
 {},{guard:true},{back:0},{back:0,guard:true},{height:1.55,variant:4},{height:1.98,variant:1},
 {height:1.55,variant:6,guard:true},{height:1.98,variant:0,guard:true},{variant:5,back:.45,turn:1.07},
 {variant:7,rise:.12,guard:true},{variant:2,rise:-.13},{hz:30},{hz:120},
 {guard:true,face:.42},{guard:true,face:-.99},{guard:true,guardAt:45},{guard:true,guardAt:47},
 {height:1.98,guard:true,rise:.12,variant:1},{height:1.55,variant:6,rise:-.13},
]){
 test('an advancing reply touches the actual '+(options.guard?'forearm':'shirt')+' on the damage tick '+JSON.stringify(options),()=>{
   const {samples,...r}=trace(options)
   const label=JSON.stringify(r)
   assert.equal(r.frame,49);assert.equal(r.hp,options.guard?100:88);assert.equal(r.finalHP,r.hp)
   assert.equal(r.arm,options.guard?'guard':'hit');assert.equal(r.counter,!!options.guard)
   assert.ok(r.gap<.043,label)
   assert.ok(r.limb<.082,label)
 })
}

await Physics.init()
for(const tick of [25,42,48]){
 test('an upper obstruction above the original sight ray suppresses damage and clips the fist at '+tick,()=>{
   const block={x:0,z:.46,width:2.5,depth:.04,height:.31,base:1.363,yaw:0,tick}
   const {samples,...r}=trace({block})
   assert.equal(r.finalHP,100,JSON.stringify(r));assert.ok(!r.counter)
   assert.ok(r.checked>100);assert.ok(r.through<=.005,JSON.stringify(r))
 })
}

test('a knee-height divider also prevents a lunge and keeps both soles on the near side',()=>{
 const block={x:0,z:.46,width:2.5,depth:.04,height:.48,base:0,yaw:0,tick:28}
 const {samples,...r}=trace({block})
 assert.equal(r.finalHP,100,JSON.stringify(r))
 assert.ok(r.checked>100);assert.ok(r.through<=.005,JSON.stringify(r))
})

const jump=(samples,bone)=>Math.max(...samples.slice(1).map((s,i)=>s[bone].distanceTo(samples[i][bone])))
for(const options of [{back:.48},{back:0,changeAt:45,changeBy:.4},{changeAt:45,jump:.58}]){
 test('no damage or snapping after leaving the support or height range '+JSON.stringify(options),()=>{
  const {samples,...r}=trace(options)
  assert.equal(r.frame,49);assert.equal(r.finalHP,100);assert.equal(r.counter,false)
  assert.ok(jump(samples,'pelvis')<.108);assert.ok(jump(samples,'grip.R')<.19)
 })
}

test('a buffered second punch that misses cannot start the return step halfway through',()=>{
 const {samples,...r}=trace({back:0,pressure:true,changeAt:34,changeBy:.33})
 assert.equal(r.finalHP,88);assert.ok(r.frame>49)
 assert.ok(r.gap<.043);assert.ok(jump(samples,'pelvis')<.108)
 assert.ok(jump(samples,'foot.L')<.157)
})

for(const variant of [1,4,6])for(const hz of [30,60,120]){
 test('plant, transfer, close and recover on alternating supports '+variant+' at '+hz+' Hz',()=>{
  const {samples:r}=trace({variant,hz})
  const at=t=>r.find(a=>a.i>=t),rate=60/Math.min(hz,60)
  const base=at(26),across=at(38),landed=at(49),back=at(66),end=at(83)
  assert.ok(across['foot.L'].z-base['foot.L'].z>.53)
  assert.ok(Math.abs(across['foot.R'].z-base['foot.R'].z)<.024)
  assert.ok(landed['foot.R'].z-base['foot.R'].z>.28)
  assert.ok(landed.pelvis.z>.57&&landed['grip.R'].z>1.4)
  assert.ok(Math.abs(back['foot.R'].z-base['foot.R'].z)<.014)
  assert.ok(back['foot.L'].z>.55)
  assert.ok(Math.abs(end.pelvis.z)<.012&&end['grip.R'].z<.37)
  for(const k of ['foot.L','foot.R']){
   assert.ok(end[k].distanceTo(base[k])<.012,k)
   assert.ok(jump(r,k)<.157*rate,k)
   for(let i=1;i<r.length;i++){
    const a=r[i][k],b=r[i-1][k]
    if(Math.max(a.y,b.y)<=base[k].y+.003)
     assert.ok(Math.hypot(a.z-b.z,a.x-b.x)<.006*rate,'plant slipped '+k+' '+r[i].i)
   }
  }
  for(const a of r){
   const low=Math.min(a['foot.L'].y,a['foot.R'].y)
   assert.ok(Math.abs(low-base['foot.L'].y)<.004,'no supporting foot '+a.i)
  }
  assert.ok(jump(r,'pelvis')<.108*rate)
  assert.ok(jump(r,'grip.R')<.19*rate)
  assert.ok(jump(r,'head')<.108*rate)
 })
}

for(const guard of [false,true]){
 test('the moving fist closes on the deformed '+(guard?'arm':'shirt')+' once, then withdraws',()=>{
  const {samples}=trace({track:true,guard})
  const arc=samples.filter(row=>row.surface!==undefined)
  const at=i=>arc.find(a=>a.i===i).surface
  assert.equal(arc.length,31)
  assert.ok(at(39)>.42&&at(44)>.08&&at(49)<.018)
  assert.ok(at(60)>.09&&at(69)>.58)
  for(const [i,a] of arc.entries()){
   if(!i)continue
   const delta=a.surface-arc[i-1].surface
   if(a.i<=48)assert.ok(delta<.005)
   if(a.i>=58)assert.ok(delta>0)
  }
 })
}

test('actual mesh sweep across all eight resident builds, three player heights and kerb levels',t=>{
 let cases=0,widest=0
 for(let variant=0;variant<8;variant++)for(const height of [1.55,baseHeight,1.98]){
  for(const guard of [false,true])for(const back of [0,.43])for(const rise of [-.13,0,.12]){
   const options={variant,height,guard,back,rise}
   const {samples,...r}=trace(options)
   assert.equal(r.frame,49)
   assert.equal(r.hp,guard?100:88)
   assert.equal(r.hp,r.finalHP)
   assert.ok(r.gap<.043,JSON.stringify({options,...r}))
   widest=Math.max(widest,r.gap)
   cases++
  }
 }
 assert.equal(cases,288)
 t.diagnostic(JSON.stringify({cases,maximumMillimetres:Math.round(widest*10000)/10}))
})
