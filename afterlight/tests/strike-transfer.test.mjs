import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createPerson} from '../src/actors/person.ts'
import {strikeKeys} from '../src/actors/strike-take-keys.ts'
import {moves,sample} from '../src/life/encounters-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'

// Measure the material on the glove, not the reach controller's IK goal.
function marker(root,side){
 const skin=root.getObjectByName('BodySkin'),indices=skin.geometry.attributes.skinIndex,ids=[]
 for(let i=0;i<indices.count;i++)if(skin.skeleton.bones[indices.getX(i)].name===side+'HandMiddle1')ids.push(i)
 assert.ok(ids.length>5)
 const p=new Vector3()
 return ()=>{
  const sum=new Vector3()
  for(const i of ids)sum.add(skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld))
  return sum.divideScalar(ids.length)
 }
}
function measure(key,strikeSource='cmu',gap=1.09,hz=60,extra={}){
 const {rig,root,controls}=actor(baseHeight)
 const readings=[],frames=[],overlay=createEncounterPose(rig,{strikeSource,onStrikeSample:(name,f)=>frames.push([name,f]),...extra})
 const left=key==='counter'||key==='cross',id=left?'L':'R'
 const hand=marker(root,left?'Left':'Right'),pos=k=>rig.joints[k].getWorldPosition(new Vector3())
 const name=key==='jab'||key==='cross'?'strike':key,[lead,active,end]=moves[name]
 const contact=gap?{gap,rise:0,engaged:true,yaw:0,variant:5}:undefined
 try{
  for(let k=-12;k<lead+active+end;k+=60/hz){
   const p={...sample({name,age:k,yaw:0,landed:false}),offhand:key==='cross',contact}
   rig.pose({time:(k+24)/60,speed:0,action:'idle'});overlay.apply(1/hz,k<0?undefined:p)
   root.updateMatrixWorld(true)
   if(k<0)continue
   const footwear=['L','R'].map(s=>Math.min(...controls[s].outsole().map(v=>v.y)))
   readings.push({hand:hand(),elbow:pos('elbow.'+id),shoulder:pos('shoulder.'+id),head:pos('head'),hip:pos('pelvis'),
    floor:Math.min(...footwear),knee:pos('knee.'+id),toe:controls[id].contact()[2],support:controls[left?'R':'L'].contact()[2]})
  }
  return {readings,frames,status:overlay.strikeStatus}
 }finally{rig.dispose()}
}
for(const key of ['jab','cross','counter']){
 test(key+' delivers the fist through the final two ticks and withdraws without a second thrust',t=>{
  const a=measure(key).readings,b=measure(key,'prior').readings,at=key==='counter'?6:10
  const approach=x=>(x[at].hand.z-x[at-2].hand.z)*30
  const recoil=x=>Math.max(...x.slice(at+5,at+16).map((p,i)=>p.hand.z-x[at+4+i].hand.z))
  const shoulder=x=>x[at].shoulder.z-x[at-2].shoulder.z
  t.diagnostic(JSON.stringify({key,approach:[approach(b),approach(a)],recoil:[recoil(b),recoil(a)],shoulder:[shoulder(b),shoulder(a)]}))
  assert.ok(approach(a)>4,'attack has already braked before contact')
  assert.ok(shoulder(a)>.005,'shoulder withdrawing before the fist arrives')
  assert.ok(recoil(a)<.012,'hand bounces forward a second time')
  assert.ok(a[at].hand.distanceTo(b[at].hand)<.002)
  assert.ok(a.every((r,i)=>Math.abs(r.floor)<.005&&(!i||r.hand.distanceTo(a[i-1].hand)<.27)))
 })
}
test('kick keeps the balancing arm and shoulder travelling through impact with the identical swept shoe',t=>{
 const a=measure('kick').readings,b=measure('kick','prior').readings
 const range=k=>a[22][k].distanceTo(a[16][k])
 t.diagnostic(JSON.stringify({hand:range('hand'),shoulder:range('shoulder'),head:range('head'),toe:range('toe')}))
 assert.ok(range('hand')>.075&&range('shoulder')>.018)
 assert.ok(a.every((r,i)=>r.toe.distanceTo(b[i].toe)<.0001&&r.support.distanceTo(b[i].support)<.0001))
})
test('source is observable on the controlled rig only, invalid/disabled data never claims CMU',()=>{
 for(const key of ['jab','cross','counter','kick']){
  const a=measure(key),old=measure(key,'prior')
  assert.equal(a.status,'cmu')
  assert.equal(a.frames.length,a.readings.length)
  assert.ok(a.frames.every(([name,f],i)=>name.startsWith('CMU 143_')&&(!i||f>a.frames[i-1][1])))
  assert.ok(Math.max(...a.readings.map((r,i)=>r.hand.distanceTo(old.readings[i].hand)))>.08)
  for(const x of [measure(key,'disabled'),measure(key,'cmu',1.09,60,{strikeData:{}})]){
   assert.ok(['disabled','invalid'].includes(x.status))
   assert.deepEqual(x.frames,[]);assert.deepEqual(x.readings,old.readings)
  }
 }
})

test('the same directional command, miss, close contact and buffered combo keep simulation ownership',t=>{
 const results=[]
 for(const range of [.68,1.09,1.37,1.5])for(const yaw of [0,Math.PI]){
  const {rig,root}=actor(baseHeight),trace=[]
  const overlay=createEncounterPose(rig,{strikeSource:'cmu',onStrikeSample:name=>trace.push(name)})
  const game=createEncounters({physics:{sight:()=>Infinity}})
  const hits=[],player={x:0,y:0,z:0,yaw},n={x:0,y:0,z:range*Math.cos(yaw),yaw:yaw+Math.PI,id:11,variant:3,visible:true}
  const hand=marker(root,'Right'),z=[]
  try{
   for(let k=0;k<90;k++){
    game.step(1/60,player,[n],{yaw,punch:k===0||k===19||k===49})
    root.rotation.y=game.turns.hero??player.yaw
    rig.pose({time:(k+24)/60,speed:0,action:'idle'})
    overlay.apply(1/60,game.playerPose);root.updateMatrixWorld(true)
    z.push(hand().z*Math.cos(yaw))
    if(game.impactFrame)hits.push([k,game.hud.targetHp])
   }
   assert.equal(trace[10],'CMU 143_23 jab')
   assert.ok(z[10]>z[8]&&z[10]>.35)
   if(range>moves.strike[3])assert.deepEqual(hits,[])
   else{
    assert.deepEqual(hits,[[10,46],[40,32],[70,18]])
    assert.equal(trace.filter(s=>s==='CMU 143_23 cross').length,30)
    // The third low hook belongs to E5. Do not claim a CMU sample for it.
    assert.equal(trace.length,60)
   }
   results.push({range,yaw,speed:(z[10]-z[8])*30,hits})
  }finally{rig.dispose()}
 }
 t.diagnostic(JSON.stringify(results))
})
test('a damaged take or a non-player skeleton cannot bind the candidate',()=>{
 const person=createPerson({variant:3,lod:'high'})
 const {rig}=actor(baseHeight)
 try{
  assert.equal(createEncounterPose(person,{strikeSource:'cmu'}).strikeStatus,'unsupported')
  const strikeData=Object.fromEntries(Object.entries(strikeKeys).map(([k,v])=>[k,v.data.slice()]))
  strikeData.kick[20]++
  assert.equal(createEncounterPose(rig,{strikeSource:'cmu',strikeData}).strikeStatus,'invalid')
 }finally{person.dispose();rig.dispose()}
})
