import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {actor} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {pose,sample,start} from '../src/life/encounters-pose.ts'
import {replyContact,setReplyPose} from '../src/actors/reply-contact.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

// Roma capture: second resident, high detail, guard interrupted on the second
// tick of a reply. The final strike lands four ticks after the previous reply.
function exchange(action,response='load',variant=6){
 const down=action==='down',strong=action==='kick'||action==='counter'
 const gap=1.1198124810715182,delta=1/60
 const player={x:0,z:0,y:.105,yaw:0},target={x:0,z:gap,y:.105,yaw:Math.PI,variant}
 const a=actor(1.79).rig,b=createPerson({variant,lod:'high'}),samples=[]
 const attack=createEncounterPose(a),react=createNpcEncounterPose(b,{floorTake:true,response,onResponseSample:(name,f)=>samples.push([name,f])})
 const reply=start('reply',Math.PI),result=[]
 a.root.position.set(0,.105,0);b.root.position.set(0,.105,gap);b.root.rotation.y=Math.PI
 const point=k=>b.root.worldToLocal(b.joints[k].getWorldPosition(new Vector3()))
 const floor=()=>.105
 try{
  for(let k=-56;k<=(down?30:strong?24:17);k++){
   const command=k>=-10&&k<20?{...pose('strike',0,k+10,10,5,15),contact:{gap,rise:0,engaged:true,yaw:0,variant}}:undefined
   const age=k+(down?54:2)
   let p
   if(k<0){
    if(age>=0&&age<50){
     reply.age=age
     reply.contact=replyContact({sight:()=>Infinity},target,player,reply,command,a.root.scale.y,Math.PI)
     p=sample(reply);setReplyPose(p,reply)
    }else p=pose('guard',Math.PI,k+56,0,60,0)
   }else if(down)p=pose('down',Math.PI,k,0,110,60)
   else{
    p={...pose('hit',Math.PI,k,0,6,strong?18:11),recoil:action==='counter'?-1:1}
    if(strong)p.blow={damage:action==='kick'?22:30,gap,yaw:Math.PI}
   }
   a.pose({time:(k+90)/60,speed:0,action:'idle',ground:floor})
   b.pose({time:(k+90)/60,speed:0,action:'idle',reacting:true,ground:floor,impact:p.action==='hit'})
   attack.apply(delta,command);react.apply(delta,p,undefined,floor)
   a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   if(k<0)continue
   const probe=k===0&&!strong?strikeProbe(a,b,command,p):undefined
   const capture=probe?.surface?.gap
   const head=point('head'),neck=b.joints.head.getWorldQuaternion(new Quaternion())
   const r={k,head,neck,depth:probe?.surface?.knuckle,front:probe?Math.min(probe.head[2],gap-point('chest').z)-probe.knuckle[2]:undefined,hip:point('pelvis'),chest:point('chest'),boot:point('foot.L'),other:point('foot.R'),capture}
   if(!k||k===3||k===10){
    react.apply(0,p,undefined,floor)
    assert.ok(head.distanceTo(point('head'))<1e-6,'repeated draw moved the upper body')
   }
   assert.deepEqual(b.root.position.toArray(),[0,.105,gap])
   assert.equal(b.root.rotation.y,Math.PI)
   result.push(r)
  }
  return {rows:result,samples,status:react.responseStatus,count:react.responseCount}
 }finally{react.dispose();b.dispose();a.dispose()}
}
for(const kind of ['strike','down']){
 test('braced guard closes the visible air gap on a '+kind+' with the original player reach',t=>{
  const x=exchange(kind),y=exchange(kind,'prior')
  t.diagnostic(JSON.stringify({kind,gap:[y.rows[0].capture,x.rows[0].capture]}))
  assert.ok(y.rows[0].capture>.035)
  assert.ok(x.rows[0].capture<.008,'visible miss at the confirmed impact')
  assert.equal(x.status,'load')
  assert.equal(x.count,x.samples.length)
  assert.ok(x.samples.some(([name])=>name==='Brace guard'))
  assert.ok(x.samples.some(([name])=>name===(kind==='down'?'Load down':'Load punch')))
  assert.deepEqual(exchange(kind,'disabled').rows,y.rows)
 })
}
for(const kind of ['kick','counter'])test(kind+' drives the chest continuously without a one-tick whip or sliding feet',t=>{
 const stats=({rows})=>{
  const peak=k=>Math.max(...rows.slice(1).map((v,i)=>k==='neck'?v.neck.angleTo(rows[i].neck):v[k].distanceTo(rows[i][k])))
  const rear=Math.max(...rows.map(r=>rows[0].head.z-r.head.z))
  return {peak:peak('head'),neck:peak('neck'),chest:peak('chest'),onset:rows[0].head.z-rows[1].head.z,rear}
 }
 const x=exchange(kind),prior=stats(exchange(kind,'prior')),fresh=stats(x)
 t.diagnostic(JSON.stringify({kind,prior,fresh}))
 assert.ok(fresh.peak<.125&&fresh.neck<.24)
 assert.ok(fresh.rear>.30&&fresh.onset>.015)
 assert.ok(x.rows.every((r,i)=>!i||r.boot.distanceTo(x.rows[0].boot)<.004&&r.other.distanceTo(x.rows[0].other)<.004))
 assert.ok(x.samples.some(([name])=>name==='Load heavy'))
})

test('the same held guard fits all eight coats without punching out the far side',t=>{
 let worst=0,depth=0,front=Infinity
 for(const action of ['strike','down'])for(let variant=0;variant<8;variant++){
  const {rows}=exchange(action,'load',variant),r=rows[0]
  worst=Math.max(worst,r.capture??Infinity)
  depth=Math.max(depth,r.depth??Infinity)
  front=Math.min(front,r.front)
 }
 t.diagnostic(JSON.stringify({worst,depth,front}))
 assert.ok(worst<.008&&depth<.035&&front>.02)
})
