import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {handsBehind,raiseHands,reachFor} from '../src/actors/surrender.ts'

function body(x,z,yaw){
 const root=new Object3D();root.position.set(x,0,z);root.rotation.y=yaw
 for(const [side,s] of [['Left',1],['Right',-1]]){
  const make=(name,p)=>{const b=new Object3D();b.name=side+name;b.position.set(...p);return b}
  const arm=make('Arm',[.18*s,1.42,0]),fore=make('ForeArm',[.03*s,-.28,0]),hand=make('Hand',[0,-.26,.03])
  root.add(arm);arm.add(fore);fore.add(hand)
 }
 root.updateWorldMatrix(true,true);return root
}
const at=(root,name)=>root.getObjectByName(name).getWorldPosition(new Vector3())
test('a prisoner puts both wrists together behind the waist and the officer takes hold of them',()=>{
 for(const yaw of [0,1.1,-2.4]){
  const me=body(3,-2,yaw),officer=body(3-Math.sin(yaw)*.56,-2-Math.cos(yaw)*.56,yaw)
  raiseHands(me,1);assert.ok(at(me,'LeftHand').y>1.7)
  handsBehind(me,1)
  const l=at(me,'LeftHand'),r=at(me,'RightHand')
  assert.ok(l.distanceTo(r)<.2,'wrists apart '+l.distanceTo(r))
  const local=me.worldToLocal(l.clone());assert.ok(local.z<-.12);assert.ok(local.y<1.15&&local.y>.8)
  reachFor(officer,1,l,r)
  assert.ok(at(officer,'LeftHand').distanceTo(l)<.05);assert.ok(at(officer,'RightHand').distanceTo(r)<.05)
 }
})
