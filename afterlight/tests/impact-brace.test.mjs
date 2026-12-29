import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

// A fixed set of material points on each live skin. Sample by bind weight,
// then project the deformed vertices, never the target passed to the IK.
function patch(mesh,key){
 const ids=[],j=mesh.geometry.attributes.skinIndex
 for(let i=0;i<j.count;i++)if(mesh.skeleton.bones[j.getX(i)].name===key)ids.push(i)
 assert.ok(ids.length>=12,key)
 const v=new Vector3(),step=Math.max(1,Math.floor(ids.length/64))
 return ()=>{
  const p=new Vector3()
  for(let k=0;k<ids.length;k+=step)p.add(mesh.getVertexPosition(ids[k],v).applyMatrix4(mesh.matrixWorld))
  return p.divideScalar(Math.ceil(ids.length/step))
 }
}
const point=j=>j.getWorldPosition(new Vector3())
const chain=1.3748829050958404
function replay(response,{action='combo',gap=chain,face=0,variant=5,hz=60,height=1.79,wall=false}={}){
 const p={x:0,y:0,z:0,yaw:0},n={id:1181122989,x:0,y:0,z:gap,yaw:Math.PI,variant,visible:true}
 const {rig:a,controls}=actor(height),b=createPerson({variant,lod:'high'})
 const samples=new Set(),opt={response,strikeSource:'cmu',floorTake:true,onResponseSample:name=>samples.add(name)}
 const attack=createEncounterPose(a,opt),react=createNpcEncounterPose(b,opt)
 const skin=a.root.getObjectByName('BodySkin'),mesh=b.joints.pelvis.parent
 const npc=patch(mesh,'head'),hero=patch(skin,'Head'),glove=patch(skin,'RightHandMiddle1')
 const rows=[],events=[],hits=[],floor=()=>0
 let tick=-12
 const game=createEncounters({physics:{sight:()=>wall?.28:Infinity},kickScale:()=>a.root.scale.y,
  onDamage:e=>events.push([tick,e.kind,e.amount,e.toHero])})
 b.root.position.set(0,0,gap)
 const end=action==='combo'?88:action==='kick'?42:action==='reply'?68:action==='counter'?94:action==='down'?306:42
 let last=tick-1,tread
 try{
  for(;tick<=end;tick++){
   const repeat=action==='combo'||action==='down'
   if(tick>27)p.yaw=face
   game.step(1/60,p,[n],{
    punch:action!=='kick'&&tick===0||repeat&&tick%30===19&&(action==='down'?tick<120:tick<60)||action==='counter'&&tick===55,
    kick:action==='kick'&&tick===0,guard:action==='counter'&&tick>=35&&tick<=53})
   if(hz===30&&tick-last<2&&!game.impactFrame)continue
   const cmd=game.playerPose,reply=game.npcPose(n.id),time=(146+tick)/60
   a.root.rotation.y=game.turns.hero??p.yaw
   b.root.rotation.y=game.turns.other(n)??n.yaw
   a.pose({speed:0,action:'idle',time,ground:floor})
   b.pose({speed:0,action:'idle',time:time+n.id%223*.042,ground:floor,reacting:!!reply,impact:reply?.action==='hit'})
   const dt=(tick-last)/60
   attack.apply(dt,cmd);react.apply(dt,reply,undefined,floor);last=tick
   a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   if(game.impactFrame){
    const r=strikeProbe(a,b,cmd,reply)
    hits.push([tick,r.surface?.gap??r.kick?.gap??r.reply?.gap])
   }
   const A=a.joints,B=b.joints
   const sole=controls.R.outsole()
   let slip=Infinity,nearest=Infinity
   if(tread)for(let i=0;i<sole.length;i++){
    const x=sole[i],y=tread[i]
    const depth=Math.max(x.y,y.y)
    if(depth<nearest){nearest=depth;slip=Math.hypot(x.x-y.x,x.z-y.z)}
   }
   tread=sole
   const row=rows[tick]={tick,npc:npc(),hero:hero(),glove:glove(),hip:point(B.pelvis),waist:point(A.pelvis),
    shoulder:point(A['shoulder.R']),cover:point(A['hand.L']),hand:point(B['hand.L']),other:point(B['hand.R']),
    foot:point(B['foot.L']),rear:point(B['foot.R']),support:controls.L.contact()[2],slip,
    backFloor:Math.min(...sole.map(v=>v.y)),frontFloor:Math.min(...controls.L.outsole().map(v=>v.y)),down:reply?.action==='down'}
   if(hz===120||tick===13||tick===53){
    attack.apply(0,cmd);react.apply(0,reply,undefined,floor)
    a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
    assert.ok(row.npc.distanceTo(npc())<1e-6&&row.hero.distanceTo(hero())<1e-6,'repaint changed skin')
   }
   assert.deepEqual(b.root.position.toArray(),[0,0,gap])
   assert.deepEqual(a.root.position.toArray(),[0,0,0])
  }
  return {events,rows,hits,samples}
 }finally{react.dispose();attack.reset();b.dispose();a.dispose()}
}
function pair(options){
 const old=replay('load',options),fresh=replay('brace',options)
 assert.deepEqual(fresh.events,old.events)
 assert.deepEqual(fresh.hits,old.hits,'initial contact patch or timing changed')
 return [old,fresh]
}
const peak=(rows,from,to,fn)=>Math.max(...rows.slice(from,to+1).filter(Boolean).map(fn))
const travel=(rows,k,end,key='npc')=>peak(rows,k,k+end,r=>r[key].z-rows[k][key].z)
test('same jab, cross and body hook input uses opposite shoulder lines and a visibly lower rib cover',t=>{
 const [a,b]=pair()
 assert.deepEqual(b.events,[[10,'strike',14,false],[40,'strike',14,false],[70,'strike',14,false]])
 assert.ok(b.hits.every(([,gap])=>gap<.008))
 const m=b.rows,o=a.rows
 const d=[10,40,70].map(at=>peak(m,at,at+16,r=>r.npc.distanceTo(o[r.tick].npc)))
 t.diagnostic(JSON.stringify({gaps:b.hits,changedMetres:d}))
 assert.ok(d.every(x=>x>.125))
 assert.ok(m[16].npc.x>m[10].npc.x+.11&&m[46].npc.x<m[40].npc.x-.11)
 assert.ok(m[79].npc.y<m[70].npc.y-.20&&m[79].hand.y<m[49].hand.y-.12)
 for(const at of [10,40,70])for(let k=at;k<at+17;k++){
  assert.ok(m[k].foot.distanceTo(o[k].foot)<.001&&m[k].rear.distanceTo(o[k].rear)<.001)
  assert.ok(m[k].npc.distanceTo(m[k-1].npc)<.14,'head jump at '+k)
 }
})
test('kick loads the back leg longer and harder than the first punch on the same body',t=>{
 const gap=1.1198124810715182
 const [old,kick]=pair({action:'kick',gap}),jab=replay('brace',{action:'single',gap})
 const rear=[travel(old.rows,17,23),travel(kick.rows,17,23),travel(jab.rows,10,16)]
 t.diagnostic(JSON.stringify({rear}))
 assert.ok(rear[1]>rear[2]+.075&&rear[1]>.40)
 assert.ok(kick.rows[30].hip.y<kick.rows[17].hip.y-.12)
})
// Roma crossJab26 frame 1346, transformed to the attacker's axis. Both rigs
// use the same projection. This measures a projected delta, not visibility.
test('an actual reply sends the player away from the striker, including side and rear hits',t=>{
 const cam=new PerspectiveCamera(59,952/586,.05,140)
 cam.position.set(3.6461,2.0182,-1.179);cam.lookAt(-.0816,1.2631,-.3814);cam.updateMatrixWorld(true)
 const project=p=>p.clone().project(cam).multiply(new Vector3(476,293,0))
 for(const face of [0,Math.PI/2,-Math.PI/2,Math.PI]){
  const [o,m]=pair({gap:1.117919416775334,action:'reply',face})
  assert.deepEqual(m.events.at(-1),[49,'reply',12,true])
  const back=r=>r[49].hero.z-r[56].hero.z
  const pixels=Array.from({length:16},(_,i)=>project(o.rows[i+50].hero).distanceTo(project(m.rows[i+50].hero)))
  t.diagnostic(JSON.stringify({face,back:[back(o.rows),back(m.rows)],pixels:Math.max(...pixels)}))
  assert.ok(back(m.rows)>.26)
  assert.ok(pixels.filter(n=>n>15).length>=6)
 }
})

test('weight gathers behind the loaded shoulder, the planted toe holds and the striking hand folds after contact',t=>{
 const [old,fresh]=pair()
 const a=old.rows,b=fresh.rows
 const height=a[5].waist.y-b[5].waist.y
 const turn=a[5].shoulder.z-b[5].shoulder.z
 const release=a[15].glove.z-b[15].glove.z
 const after=b[14].shoulder.z-a[14].shoulder.z
 const drift=peak(b,0,29,r=>r.support.distanceTo(a[r.tick].support))
 t.diagnostic(JSON.stringify({height,turn,release,after,drift}))
 assert.ok(height>.04&&turn>.065,'preparation needs weight and shoulder rotation')
 assert.ok(after>.04&&release>.08,'shoulder must finish the drive as the hand recoils')
 assert.ok(drift<.002)
 assert.ok(b[10].glove.distanceTo(a[10].glove)<1e-6)
})
test('a wall or an out-of-range punch never produces a contact reaction',()=>{
 for(const option of [{wall:true},{gap:1.381}]){
  const [a,b]=pair({action:'single',...option})
  assert.deepEqual(a.events,[])
  assert.deepEqual(b.rows,a.rows)
  assert.ok(!b.samples.has('Brace impact'))
 }
})

test('long opening jab rolls over the ball of the rear trainer without changing the fist',t=>{
 for(const height of [1.55,1.79,1.98]){
  const [prior,candidate]=pair({height,action:'single'})
  const heightAbove=r=>peak(r.rows,7,20,p=>Math.abs(p.backFloor))
  const slip=peak(candidate.rows,7,20,p=>p.slip)
  t.diagnostic(JSON.stringify({height,clearance:[heightAbove(prior),heightAbove(candidate)],slip}))
  assert.ok(heightAbove(candidate)<.003&&slip<.001)
  for(let k=8;k<=17;k++)assert.ok(Math.abs(candidate.rows[k].frontFloor)<.003,'lead support left the ground')
 }
})

// Fixed simulation. A 30 Hz draw can see two ticks except on impact, and
// 120 Hz repeats the displayed simulation tick without consuming time.
for(const hz of [30,60,120])test('block, counter, knockdown and recovery retain the original contacts at '+hz+' Hz',()=>{
 const gap=.8807680656227647
 const [,counter]=pair({action:'counter',gap,hz})
 assert.deepEqual(counter.events,[[10,'strike',14,false],[61,'counter',30,false]])
 assert.deepEqual(counter.hits.map(([k])=>k),[10,49,61])
 assert.ok(counter.hits[1][1]<.025&&counter.hits[2][1]<.008)
 assert.ok(counter.samples.has('Brace impact'))
 const [prior,fresh]=pair({action:'down',hz})
 assert.deepEqual(fresh.events.map(([i,,amount])=>[i,amount]),[[10,14],[40,14],[70,14],[100,14],[130,4]])
 const fall=r=>r.rows.slice(130).map(({npc,hip,hand,other,foot,rear,down})=>[npc,hip,hand,other,foot,rear,down])
 assert.deepEqual(fall(fresh),fall(prior))
 assert.ok(fresh.rows[220].npc.y<.25&&fresh.rows[300].npc.y>1.4)
 assert.equal(fresh.rows[300].down,false)
})
