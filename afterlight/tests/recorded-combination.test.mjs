import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'

const position=b=>b.getWorldPosition(new Vector3())
const rotation=b=>b.getWorldQuaternion(new Quaternion()).normalize()
function body(j){
 return {hip:position(j.pelvis),chest:rotation(j.chest),neck:rotation(j.head),head:position(j.head),
   left:position(j['hand.L']),right:position(j['hand.R']),leftElbow:position(j['elbow.L']),rightElbow:position(j['elbow.R']),
   support:position(j['foot.L']),rear:position(j['foot.R'])}
}
function run(configuration={},counter=false){
 const {root,rig,controls}=actor(baseHeight),resident=createPerson({variant:3,lod:'high'})
 let tick=0
 const hero=[],other=[],samples=[],damage=[]
 const options={...configuration,onSequenceSample:(name,frame)=>samples.push({tick,name,frame})}
 const a=createEncounterPose(rig,options),b=createNpcEncounterPose(resident,options)
 const game=createEncounters({physics:{sight:()=>1e3}})
 const p={x:0,y:0,z:0,yaw:0},n={id:32,x:0,y:0,z:1.08,yaw:Math.PI,visible:true,variant:3}
 resident.root.position.z=n.z;resident.root.rotation.y=n.yaw
 try{
  for(;tick<(counter?76:90);tick++){
   const input=counter?{punch:tick===0||tick===50,guard:tick>=40&&tick<=49}:{punch:tick===0||tick===19||tick===49}
   game.step(1/60,p,[n],input)
   if(game.impactFrame)damage.push([tick,game.hud.targetHp,game.hud.hp])
   rig.pose({time:(tick+24)/60,action:'idle',speed:0})
   resident.pose({time:(tick+24)/60,action:'idle',speed:0})
   a.apply(1/60,game.playerPose);b.apply(1/60,game.npcPose(n.id))
   root.updateMatrixWorld(true);resident.root.updateMatrixWorld(true)
   hero.push({...body(rig.joints),heel:controls.R.contact()[0],
    ground:['L','R'].map(s=>Math.min(...controls[s].outsole().map(v=>v.y)))})
   other.push(body(resident.joints))
  }
  return {hero,other,samples,damage}
 }finally{a.reset();b.dispose();rig.dispose();resident.dispose()}
}
const peak=(a,b,first,last,k)=>Math.max(...a.slice(first,last+1).map((r,j)=>
 r[k].isQuaternion?r[k].angleTo(b[first+j][k]):r[k].distanceTo(b[first+j][k])))
const difference=(a,b,i,j,keys)=>Object.fromEntries(keys.map(k=>[k,peak(a,b,i,j,k)]))
const prior={sequence:'prior'}
for(const [name,at,frame,side] of [['Male2_E4_CrossRight',40,21,'left'],['Male2_E5_HookLeft',70,29,'right'],['Male2_E7_UppercutLeft',56,28,'left']]){
 test(name+' changes the resolved load, hand path, rear-leg drive and recovery while preserving contact',t=>{
  const counter=at===56,first=at-(counter?6:10)
  const a=run({},counter),b=run(prior,counter)
  const changed=difference(a.hero,b.hero,first,at+19,['hip','chest',side,side+'Elbow','heel','support'])
  const recovery=peak(a.hero,b.hero,at+5,at+17,side)
  t.diagnostic(JSON.stringify({name,changed,recovery,samples:a.samples.filter(q=>q.name===name).length}))
  assert.deepEqual(a.damage,counter?[[10,46,100],[49,46,100],[56,16,100]]:[[10,46,100],[40,32,100],[70,18,100]])
  assert.deepEqual(a.damage,b.damage)
  assert.ok(changed[side]>.065&&changed.hip>.025&&changed.chest>.16,'strike must load and unwind')
  assert.ok(changed[side+'Elbow']>.06&&recovery>.05,'guard must return on its own arc')
  assert.ok(changed.heel>.012&&changed.support<.005,'pivot on one forefoot, keep the other foot planted')
  const play=a.samples.filter(s=>s.name===name)
  assert.equal(play.length,counter?26:30)
  assert.equal(play.find(q=>q.tick===at).frame,frame)
  assert.ok(play.every((q,k)=>!k||q.frame>play[k-1].frame))
  assert.ok(a.hero[at][side].distanceTo(b.hero[at][side])<.01)
  for(const r of a.hero.slice(first,at+20))assert.ok(r.ground.every(h=>Math.abs(h)<.004))
 })
}
for(const [name,at] of [['Hit_to_the_head',40],['Hit_to_the_chest',70]]){
 test(name+' moves the struck resident without advancing an impact or displacing the feet',t=>{
  const a=run(),b=run(prior)
  const changed=difference(a.other,b.other,at+1,at+16,['hip','head','neck','chest','right','left','support','rear'])
  const play=a.samples.filter(q=>q.name===name&&q.tick>=at&&q.tick<at+17)
  t.diagnostic(JSON.stringify({name,changed,frames:play.length}))
  assert.ok(changed.head>.045&&changed.chest>.09&&Math.max(changed.left,changed.right)>.055)
  assert.ok(changed.support<.005&&changed.rear<.005)
  assert.deepEqual(a.other[at],b.other[at]);assert.deepEqual(a.other[at+17],b.other[at+17])
  assert.equal(play.length,16)
  assert.ok(play.every((q,k)=>!k||q.frame>play[k-1].frame))
 })
}

test('the counter coils below guard, then rises into the existing impact without a downward snap',t=>{
 const {hero}=run({},true)
 const low=Math.min(...hero.slice(51,55).map(v=>v.left.y))
 const last=hero.slice(54,57).map(v=>v.left.y)
 const jump=Math.max(...hero.slice(51,57).map((v,j)=>v.left.distanceTo(hero[50+j].left)))
 t.diagnostic(JSON.stringify({low,last,jump}))
 assert.ok(hero[56].left.y-low>.18)
 assert.ok(last[0]<last[1]&&last[1]<last[2],'do not overshoot the chin before contact')
 assert.ok(jump<.265,'smooth the release even on the shorter counter window')
})

test('the prior sequence, disabled or damaged data never report a recorded contribution',async()=>{
 const {sequenceKeys:clips}=await import('../src/actors/exchange-sequence-keys.ts')
 const data=Object.fromEntries(Object.entries(clips).map(([key,clip])=>[key,clip.data.slice()]))
 const old=run(prior)
 assert.deepEqual(old.samples,[])
 const recorded=run({sequence:'recorded',sequenceData:data})
 assert.deepEqual(recorded,run())
 assert.deepEqual([...new Set(recorded.samples.map(q=>q.name))].sort(),
  ['Hit_to_the_head','Male2_E4_CrossRight','Male2_E5_HookLeft','Hit_to_the_chest'].sort())
 data.hook[40]^=1
 for(const sequenceData of [data,{}, {...data,hook:new Int16Array()}]){
  assert.deepEqual(run({sequenceData}),old)
 }
 for(const mode of ['legacy','disabled']){
  const silent=run({mode})
  assert.deepEqual(silent.samples,[])
  assert.deepEqual(silent.damage,old.damage)
  assert.deepEqual(silent,run({mode,sequence:'prior'}))
 }
 const broken=run({data:{jab:new Int16Array(),knockback:new Int16Array()}})
 assert.deepEqual(broken.samples,[])
 assert.deepEqual(broken,run({mode:'legacy'}))
})

test('a missing, filtered, prior or broken sequence is distinguishable from the verified clip',async()=>{
 const {exchange}=await import('../src/actors/exchange.ts')
 for(const [o,status] of [[{},'recorded'],[{sequence:'prior'},'prior'],[{sequenceData:{}},'invalid'],
   [{data:{}},'invalid'],[{mode:'legacy'},'legacy'],[{mode:'disabled'},'disabled']]){
  const source=exchange(o)
  assert.equal(source.sequenceStatus,status)
  assert.equal(!!source.sequence,status==='recorded')
 }
})
