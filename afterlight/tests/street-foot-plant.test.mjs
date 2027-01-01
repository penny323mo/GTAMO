import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Object3D,Vector3} from 'three'
import {FootPlant} from '../src/actors/foot-plant.ts'

const names=['Hips','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'],parent=[-1,0,1,2,0,4,5]
const spot=[[0,.88,0],[.1,0,.02],[0,-.45,.03],[0,-.42,-.03],[-.1,0,-.02],[0,-.45,.03],[0,-.42,-.03]]
function body(){
 const root=new Object3D(),bones=names.map((n,i)=>{const b=new Bone();b.name=n;b.position.set(...spot[i]);return b})
 bones.forEach((b,i)=>(parent[i]<0?root:bones[parent[i]]).add(b))
 const stand=()=>bones.forEach((b,i)=>{b.position.set(...spot[i]);b.quaternion.identity()})
 const at=names.map(()=>new Vector3(0,.01,0)),f={bones,root,at}
 return {root,stand,f,shoe:n=>{root.updateMatrixWorld(true);return bones[names.indexOf(n)].getWorldPosition(new Vector3())}}
}
/** Somebody thrown half a metre back in a third of a second, legs as the recording has them. */
function thrown(use,yaw){
 const b=body(),plant=new FootPlant(b.f);b.root.rotation.y=yaw;let slid=0,both=0,last,stepped=0
 for(let i=0;i<70;i++){
  const v=i>10&&i<32?1.5*(1-(i-10)/22)+.6:0;b.root.position.x-=Math.sin(yaw)*v/60;b.root.position.z-=Math.cos(yaw)*v/60
  b.stand();if(use)plant.apply(b.root,true,1/60)
  const now=['LeftFoot','RightFoot'].map(b.shoe)
  if(last&&i>10){
   const go=now.map((p,k)=>Math.hypot(p.x-last[k].x,p.z-last[k].z)),low=now.map(p=>p.y<.02)
   slid+=Math.max(...go.map((d,k)=>low[k]?d:0));if(!low[0]&&!low[1])both++;if(!low[0]||!low[1])stepped++
  }
  last=now
 }
 return {slid,both,stepped,end:Math.max(...['LeftFoot','RightFoot'].map((n,k)=>{const p=b.shoe(n);b.stand();return p.distanceTo(b.shoe(n))}))}
}
test('whoever is thrown back steps, and no shoe on the ground slides',()=>{
 for(const yaw of [0,2.1]){
  const raw=thrown(false,yaw),now=thrown(true,yaw)
  assert.ok(raw.slid>.4,'without it '+raw.slid.toFixed(2))
  assert.ok(now.slid<.07,'slid '+now.slid.toFixed(2)+' m');assert.ok(now.stepped>12,'steps');assert.ok(now.both<8,'in the air '+now.both)
  assert.ok(now.end<.2,'shoes back under the body '+now.end.toFixed(2))
 }
})
