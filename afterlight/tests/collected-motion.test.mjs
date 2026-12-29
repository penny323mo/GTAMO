import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createPerson} from '../src/actors/person.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {jabKeys,knockbackKeys} from '../src/actors/exchange-keys.ts'
import {sample} from '../src/life/encounters-pose.ts'

const position=bone=>bone.getWorldPosition(new Vector3())
const rotation=bone=>bone.getWorldQuaternion(new Quaternion()).normalize()
function poseFrame(j){
 return {
  hip:position(j.pelvis),chest:rotation(j.chest),head:rotation(j.head),
  right:position(j['hand.R']),left:position(j['hand.L']),arm:rotation(j['shoulder.R']),
  support:position(j['foot.R']),other:position(j['foot.L'])
 }
}
function jab(options){
 const {root,rig}=actor(baseHeight)
 const played=[],rows=[]
 const layer=createEncounterPose(rig,{...options,onSample:(clip,frame)=>played.push({clip,frame})})
 try{
  for(let age=0;age<30;age++){
   const p=sample({name:'strike',age,yaw:0})
   p.contact={gap:1.08,rise:0,engaged:false,yaw:0,variant:1}
   rig.pose({action:'idle',time:age/60,speed:0})
   layer.apply(1/60,p);root.updateMatrixWorld(true)
   rows.push(poseFrame(rig.joints))
  }
  return {rows,played,status:layer.takes}
 }finally{rig.dispose()}
}
function difference(rows,reference,key){
 return Math.max(...rows.map((o,i)=>o[key].isQuaternion?
  o[key].angleTo(reference[i][key]):o[key].distanceTo(reference[i][key])))
}
test('the dressed opening jab plays the mirrored E1 sweep, pivots and recovers while holding its support',t=>{
 const old=jab({mode:'legacy'}),current=jab()
 const peak=Object.fromEntries(Object.keys(current.rows[0]).map(k=>[k,difference(current.rows,old.rows,k)]))
 t.diagnostic(JSON.stringify(peak))
 assert.ok(peak.right>.055&&peak.chest>.08&&peak.arm>.13&&peak.hip>.012,'new take was not visible in the resolved body')
 assert.ok(peak.support<.008&&peak.other<.008,'same floor contacts')
 assert.ok(current.rows[10].right.distanceTo(old.rows[10].right)<.01,'preserve the pinned contact')
 assert.equal(old.played.length,0)
 assert.equal(current.played.length,30)
 assert.ok(current.played.every(o=>o.clip==='Male2_E1_JabLeft'))
 assert.equal(current.played[0].frame,26)
 assert.equal(current.played[10].frame,35)
 assert.ok(current.played.at(-1).frame>=53&&current.played.at(-1).frame<=55)
})

test('E1 still changes the active elbow plane with the reaching fist fixed at the target',()=>{
 const old=jab({mode:'legacy'}),live=jab()
 const a=live.rows.slice(10,15),b=old.rows.slice(10,15)
 assert.ok(difference(a,b,'arm')>.012)
 assert.ok(difference(a,b,'right')<.01)
})

function respond(options,{gap=1.19,turn=0,kind='kick',variant=1,lod='high',hz=60}={}){
 const npc=createPerson({variant,lod})
 const played=[],rows=[],damage=[]
 const overlay=createNpcEncounterPose(npc,{...options,onSample:(clip,frame)=>played.push({clip,frame})})
 const game=createEncounters({physics:{sight:()=>100}})
 const hero={x:0,y:0,z:0,yaw:turn}
 const n={id:21,x:gap*Math.sin(turn),y:0,z:gap*Math.cos(turn),yaw:turn+Math.PI,variant,visible:true}
 npc.root.position.set(n.x,n.y,n.z)
 let before=60
 try{
  for(let tick=0;tick<44*hz/60;tick++){
   const dt=1/hz
   game.step(dt,hero,[n],{[kind]:tick===0,attackYaw:turn})
   const pose=game.npcPose(n.id),health=game.hud.targetHp
   if(health!==undefined&&health!==before){damage.push([tick,health]);before=health}
   npc.root.rotation.y=game.turns.other(n)??pose?.yaw??n.yaw
   npc.pose({time:tick*dt,speed:0,action:'idle'})
   overlay.apply(dt,pose)
   npc.root.updateMatrixWorld(true)
   rows.push(poseFrame(npc.joints))
   assert.equal(npc.root.position.x,n.x);assert.equal(npc.root.position.z,n.z)
  }
  return {rows,played,damage,status:overlay.takes}
 }finally{overlay.dispose();npc.dispose()}
}
test('a live street kick transfers the recorded impact through the shoulders, hips and arms, then returns to guard',t=>{
 const old=respond({mode:'legacy'}),current=respond()
 const peak=Object.fromEntries(Object.keys(current.rows[0]).map(k=>[k,difference(current.rows,old.rows,k)]))
 t.diagnostic(JSON.stringify({peak,damage:current.damage}))
 assert.deepEqual(current.damage,[[17,38]])
 assert.deepEqual(old.damage,current.damage)
 assert.ok(peak.chest>.09&&peak.hip>.016&&peak.right>.08,'the knockback must move the actual resident')
 assert.ok(peak.support<.008&&peak.other<.008,'no double-airborne source travel')
 assert.ok(current.rows[17].hip.distanceTo(old.rows[17].hip)<1e-7,'do not move before first contact')
 assert.ok(current.rows[41].hip.distanceTo(old.rows[41].hip)<1e-7,'recovered into original guard')
 assert.equal(old.played.length,0)
 assert.ok(current.played.length>=15&&current.played.every(o=>o.clip==='Hit_knockback'))
 assert.ok(current.played.at(-1).frame>=9&&current.played.at(-1).frame<=10)
 assert.deepEqual(respond({},{kind:'punch'}).played,[])
 assert.deepEqual(respond({},{gap:2.3}).played,[])
})


for(const [name,replay]of [['opening jab',jab],['kick reaction',respond]]){
 test(name+' compares the previous take, enabled, disabled and corrupted takes on isolated actors',t=>{
  const old=replay({mode:'legacy'}),disabled=replay({mode:'disabled'})
  const data={jab:jabKeys.slice(),knockback:knockbackKeys.slice()}
  const enabled=replay({mode:'enabled',data})
  for(const values of Object.values(data))values[values.length>>1]^=1
  const corrupt=replay({mode:'enabled',data})
  for(const [result,status]of [[old,'legacy'],[enabled,'enabled'],[disabled,'disabled'],[corrupt,'invalid']]){
   assert.deepEqual(result.status,{jab:status,knockback:status})
   const d=difference(result.rows,old.rows,'right')
   t.diagnostic(JSON.stringify({name,status,samples:result.played.length,peakWristMm:d*1000}))
   if(status==='enabled'){
    assert.ok(d>.055&&result.played.length>=15)
    assert.deepEqual(result.rows,replay().rows)
   }else{
    assert.equal(result.played.length,0)
    assert.deepEqual(result.rows,old.rows)
   }
  }
  for(const data of [{jab:new Int16Array(),knockback:new Int16Array()},{jab:{broken:true},knockback:{broken:true}}]){
   const broken=replay({mode:'enabled',data})
   assert.equal(broken.played.length,0)
   assert.deepEqual(broken.rows,old.rows)
  }
 })
}

for(const hz of [30,60,120]){
 test('the recoil keeps a planted foot and continuous guard across street body types at '+hz+' Hz',t=>{
  const rate=60/hz
  let hand=0,feet=0,count=0
  for(let variant=0;variant<8;variant++)for(const lod of ['low','high']){
   for(const [gap,turn] of [[1.06,0],[1.39,Math.PI/2],[1.55,Math.PI]]){
    const current=respond({},{gap,turn,variant,lod,hz})
    assert.deepEqual(current.damage,[[Math.round(18/rate)-1,38]])
    assert.ok(current.played.length>=Math.floor(23/rate))
    const rows=current.rows,at=i=>rows[Math.round(i/rate)-1]
    const rest=rows[0]
    for(const [i,a] of rows.entries()){
     for(const k of ['support','other'])feet=Math.max(feet,a[k].distanceTo(rest[k]))
     if(!i||(i+1)*rate<21||(i+1)*rate>41)continue
     for(const k of ['left','right'])hand=Math.max(hand,a[k].distanceTo(rows[i-1][k]))
    }
    assert.ok(at(24).hip.distanceTo(rest.hip)>.17)
    count++
   }
  }
  t.diagnostic(JSON.stringify({hz,count,hand,feet}))
  assert.ok(hand<.162*rate,'upper-body reaction must stay within the existing guard continuity limit')
  assert.ok(feet<.009,'both feet must remain planted')
 })
}

for(const defence of ['guard','dodge']){
 test(defence+' gives one counter recoil, restores the resident and ends the fight on the next kick',()=>{
  const player={x:0,y:0,z:0,yaw:0}
  const person={id:7,x:0,y:0,z:1.19,yaw:Math.PI,visible:true,variant:0}
  const game=createEncounters({physics:{sight:()=>100}})
  const npc=createPerson({variant:0})
  const clips=[],layer=createNpcEncounterPose(npc,{onSample:(name,frame)=>clips.push([name,frame])})
  npc.root.position.z=person.z;npc.root.rotation.y=person.yaw
  const changes=[],contacts=[]
  let previous=60
  try{
   for(let k=0;k<275;k++){
    game.step(1/60,player,[person],{punch:k===0||k===50,[defence]:k>=40&&k<=49,kick:k===76})
    const p=game.npcPose(person.id)
    npc.pose({time:k/60,speed:0,action:'idle'})
    layer.apply(1/60,p)
    if(game.impactFrame)contacts.push(k)
    if(game.hud.targetHp!==undefined&&game.hud.targetHp!==previous){
      previous=game.hud.targetHp;changes.push([k,previous])
    }
    if(k===49){
      assert.ok(game.hud.canCounter)
      assert.equal(game.hud.hp,100)
      assert.equal(game.hud.targetHp,46)
    }
    if(k===50)assert.equal(game.playerPose.action,'counter')
    if(k===56)assert.deepEqual(p.blow,{yaw:Math.PI,damage:30,gap:1.19})
    if(k===80)assert.equal(p.action,'strike','resident is no longer in hit stun')
    if(k===96)assert.equal(p.action,'down','lethal hit must use fall, not standing recoil')
    if(k===245)assert.equal(p.stage,'recovery')
    if(k===274)assert.notEqual(p?.action,'down')
   }
   assert.deepEqual(contacts,[10,49,56,93])
   assert.deepEqual(changes,[[10,46],[56,16],[93,0]])
   assert.equal(game.hud.hp,100)
   assert.equal(clips.length,23)
   assert.ok(clips.every(([name])=>name==='Hit_knockback'))
  }finally{layer.dispose();npc.dispose()}
 })
}

test('incoming direction rotates the actual hip yield and longer reach reduces it',t=>{
 const results=[]
 for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI]){
  const axis=new Vector3(Math.sin(turn),0,Math.cos(turn))
  const [near,far]=[1.06,1.55].map(gap=>{
   const old=respond({mode:'legacy'},{gap,turn}),current=respond({},{gap,turn})
   assert.deepEqual(current.damage,[[17,38]])
   assert.deepEqual(old.damage,current.damage)
   const path=current.rows.map((r,i)=>r.hip.clone().sub(old.rows[i].hip).dot(axis))
   assert.ok(Math.min(...path)>-.001,'no kick-induced lurch towards the attacker')
   return Math.max(...path)
  })
  assert.ok(near>.025&&far>.018&&near-far>.003)
  results.push({turn,near,far})
 }
 t.diagnostic(JSON.stringify(results))
})
