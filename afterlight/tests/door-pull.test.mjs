import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createDoorPull,pullLocal} from '../src/actors/door-pull.ts'
import {smooth} from '../src/actors/encounter-pose-ik.ts'
import {createPerson} from '../src/actors/person.ts'
import {createDriverExit} from '../src/actors/driver-exit.ts'
import {createVehicle} from '../src/actors/vehicle.ts'

const at=b=>b.getWorldPosition(new Vector3())
const palm=(a,s)=>at(a.root.getObjectByName((s==='R'?'Right':'Left')+'HandMiddle1'))
const place=(a,t)=>{
  a.pose({time:t*1.65,speed:0,action:'idle'})
  const p=pullLocal(t)
  a.root.position.set(p.x,0,p.z)
  a.root.rotation.y=p.yaw
  a.root.updateMatrixWorld(true)
}
function driver(variant=0){
 const d=createPerson({variant}),exit=createDriverExit(d)
 return {...d,shoulder:d.joints['shoulder.R'],elbow:d.joints['elbow.R'],sample:exit.apply}
}

test('open the hinged right front door by its exterior handle, then release toward the trailing edge',()=>{
 const car=createVehicle('car',0x193b23)
 try{
   const hinge=car.root.getObjectByName('door')
   for(const h of [1.55,baseHeight,1.98]){
     const {rig:a}=actor(h),o=createDoorPull(a)
     try{
       for(let i=0;i<=20;i++){
         const t=i/100
         car.pose({distance:0,steer:0,door:smooth(0,.20,t)})
         car.root.updateMatrixWorld(true)
         place(a,t);o.apply(t)
         const handle=hinge.localToWorld(new Vector3(-.925+.875,.801-.337,.147-.939))
         if(i>=5&&i<=8)assert.ok(palm(a,'R').distanceTo(handle)<.11,'missed handle '+h+' '+i+' '+palm(a,'R').distanceTo(handle))
       }
     }finally{a.dispose()}
   }
 }finally{car.dispose()}
})

test('both palms track the exiting driver on a translated and rotated car, then let go',()=>{
 for(const h of [1.55,baseHeight,1.98])for(let variant=0;variant<8;variant++){
   const {rig:a}=actor(h),o=createDoorPull(a),d=driver(variant),car=new Group()
   car.position.set(23,.105,-26);car.rotation.y=-1.21;car.add(a.root,d.root)
   try{
     let previous
     for(let i=0;i<=100;i++){
       const t=i/100
       d.sample(t);place(a,t)
       const root=a.root.matrix.clone()
       o.apply(t,d);a.root.updateMatrixWorld(true)
       assert.ok(a.root.matrix.equals(root),'overlay changed controller transform')
       if(i>=25&&i<=57){
         const L=palm(a,'L').distanceTo(at(d.elbow)),R=palm(a,'R').distanceTo(at(d.shoulder))
         assert.ok(L<.09&&R<.09,'lost grip '+h+' frame '+i+' '+L+' '+R)
       }
       const rotation=a.joints['elbow.R'].quaternion
       if(previous)assert.ok(previous.angleTo(rotation)<.81,'elbow flipped at '+i)
       previous=rotation.clone()
       if(i===72)assert.ok(palm(a,'L').distanceTo(at(d.shoulder))>.4,'release')
     }
   }finally{a.dispose();d.dispose()}
 }
})

test('the retreat and return have planted support, swinging toes and a repeatable neutral pose',()=>{
 for(const h of [1.55,baseHeight,1.98]){
   const {rig:a,controls}=actor(h),o=createDoorPull(a)
   try{
     let prior={},raise={L:0,R:0},distance=0,shoe={},origin
     for(let i=0;i<=100;i++){
       const t=i/100
       place(a,t)
       const base=at(a.joints.head)
       if(!origin)origin=a.root.position.clone()
       distance=Math.max(distance,a.root.position.distanceTo(origin))
       o.apply(t);a.root.updateMatrixWorld(true)
       const head=at(a.joints.head)
       if(!i||i===100)assert.ok(head.distanceTo(base)<.001,'entry/exit pop')
       let supported=0
       for(const k of ['head','pelvis','hand.L','hand.R','elbow.L','elbow.R','knee.L','knee.R']){
         const current=at(a.joints[k])
         if(prior[k])assert.ok(current.distanceTo(prior[k])<.225,k+' discontinuity '+i+' '+current.distanceTo(prior[k]))
         prior[k]=current
       }
       for(const s of ['L','R']){
         const foot=at(a.joints['foot.'+s]),clearance=Math.min(...controls[s].outsole().map(p=>p.y))
         assert.ok(clearance>-.006,'shoe clipping '+s+' '+i+' '+clearance)
         if(clearance<.006){
           supported++
           if(shoe[s])assert.ok(foot.distanceTo(shoe[s])<.012,'support slip '+s+' '+i+' '+foot.distanceTo(shoe[s]))
           shoe[s]=foot
         }else delete shoe[s]
         raise[s]=Math.max(raise[s],clearance)
       }
       assert.ok(supported,'both feet floating '+i)
       o.apply(t)
       assert.ok(head.distanceTo(at(a.joints.head))<1e-7,'repeated frame drift')
       o.reset()
       assert.ok(base.distanceTo(at(a.joints.head))<1e-7,'reset')
     }
     assert.ok(distance>.45&&raise.L>.05&&raise.R>.05,'retreat must use both legs')
     assert.ok(a.root.position.distanceTo(origin)<.06)
   }finally{a.dispose()}
 }
})

test('the skinned hero clears the swinging saloon door and its sloped glass throughout the pull',()=>{
  const car=createVehicle('car',0x193b23),hinge=car.root.getObjectByName('door')
  const v=new Vector3()
  try{
    for(const h of [1.55,baseHeight,1.98]){
      const {rig:a}=actor(h),o=createDoorPull(a),meshes=[]
      a.root.traverse(n=>{if(n.isSkinnedMesh)meshes.push(n)})
      let gap=Infinity
      try{
        for(let i=0;i<=200;i+=i<46?1:4){
          const t=i/200
          car.pose({distance:0,steer:0,door:smooth(0,.20,t)})
          car.root.updateMatrixWorld(true)
          const inverse=hinge.matrixWorld.clone().invert()
          place(a,t);o.apply(t);a.root.updateMatrixWorld(true)
          for(const mesh of meshes){
            for(let j=0;j<mesh.geometry.attributes.position.count;j++){
              mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse).add(hinge.position)
              const {x,y,z}=v
              // Saloon.cabin: sample in the moving panel's own closed frame.
              const panel=y>.315&&y<.936&&x>-.909&&x<-.772&&z>-.082&&z<.961
              const glass=y>=.936&&y<1.36&&Math.abs(x+.837-(y-.952)*.39)<.015&&z>-.087&&z<.963-(y-.952)*1.23
              if(panel||glass)assert.fail(mesh.name+' intersects door at '+t+' '+v.toArray())
              if(mesh.name==='BodySkin'&&i>=10&&i<=16){
                gap=Math.min(gap,Math.hypot(x+.925,y-.801,Math.max(0,Math.abs(z-.147)-.078))-.014)
              }
            }
          }
        }
        assert.ok(Math.abs(gap)<.013,'fingers missed the chrome handle '+h+' '+gap)
      }finally{a.dispose()}
    }
  }finally{car.dispose()}
})
