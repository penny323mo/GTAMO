import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createEncounters} from '../src/life/encounters.ts'

const point=b=>b.getWorldPosition(new Vector3())
const far={x:150,y:0,z:-130,speed:0,yaw:0}
function interruptedWalk(id,dir,range,when=44){
 const p=new Resident({kind:'walk',x:0,z:-2*dir,ux:0,uz:dir,length:4,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
 const game=createEncounters({physics:{sight:()=>100}})
 life.traffic={people:[p],cars:[]}
 life.encounters=game
 cam.position.set(2,2,range);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
 const r={id,dir,range,knee:1,foot:1,lag:0,innerKnee:1,innerFoot:1}
 let player
 try{
  for(let tick=1;tick<=when+24;tick++){
   if(game.holds(id)){p.speed=0;p.action='idle'}
   else p.advance(1/60,tick/60,far,[],[],[])
   if(tick===when){
    assert.equal(p.action,'walk')
    const x=id%2?1.02:-1.02
    player={x:p.x+x,y:p.y,z:p.z+.12,yaw:Math.atan2(-x,-.12),speed:0}
    game.onHit({id,item:'street-crate',kind:'crate',x:p.x-.25,y:p.y+1.12,z:p.z,speed:7.5,impulse:14})
   }
   if(player)game.step(1/60,player,[p])
   life.draw(cam,tick/60,.5)
   if(!player)continue
   if(tick===when)assert.equal(game.npcPose(id)?.action,'hit')
   const actor=life.residentModel(id),j=actor.joints
   const span=name=>point(j[name+'.L']).sub(point(j[name+'.R']))
   const axis=span('thigh');axis.y=0;axis.normalize()
   const yaw=actor.root.rotation.y-Math.atan2(-axis.z,axis.x)
   r.lag=Math.max(r.lag,Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw))))
   const hip=point(j.pelvis)
   for(const k of ['knee','foot']){
    r[k]=Math.min(r[k],span(k).dot(axis))
    const field=k==='knee'?'innerKnee':'innerFoot'
    for(const s of ['L','R']){
     const lateral=point(j[k+'.'+s]).sub(hip).dot(axis)*(s==='L'?1:-1)
     r[field]=Math.min(r[field],lateral)
    }
   }
  }
 }finally{life.dispose()}
 return r
}

for(const range of [7,26,52])test('a walking resident plants on the correct side when struck at '+range+' m',()=>{
 for(const id of [20,5,3,14,9,1,18,2])for(const dir of [-1,1]){
  const r=interruptedWalk(id,dir,range)
  assert.ok(r.foot>0&&r.knee>0,JSON.stringify(r))
 }
})

test('the pelvis follows the encounter heading as the resident comes to rest',()=>{
 const r=interruptedWalk(14,-1,26)
 assert.ok(r.lag<.4,JSON.stringify(r))
})

test('a lateral hit during early support keeps each knee and ankle on its own side',()=>{
 for(const [id,when] of [[14,20],[18,17],[5,41]])for(const range of [7,26,52]){
  const r=interruptedWalk(id,-1,range,when)
  assert.ok(r.innerKnee>0&&r.innerFoot>0,JSON.stringify(r))
 }
})
