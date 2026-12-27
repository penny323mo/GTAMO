import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {moves,sample} from '../src/life/encounters-pose.ts'

const cmd=(name,age,offhand=false)=>({...sample({name,age,yaw:0,landed:false}),offhand})
const choose=left=>left?['L','R']:['R','L']
const frames=name=>moves[name].slice(0,3).reduce((a,b)=>a+b,0)
function observe(a){
  const overlay=createEncounterPose(a)
  const point=bone=>a.root.worldToLocal(bone.getWorldPosition(new Vector3()))
  const joint=name=>point(a.joints[name])
  const glove=s=>point(a.joints['grip.'+s]??a.root.getObjectByName((s==='L'?'Left':'Right')+'HandMiddle1'))
  function yaw(name){
    const forward=new Vector3(0,0,1).applyQuaternion(a.joints[name].getWorldQuaternion(new Quaternion()))
      .applyQuaternion(a.root.getWorldQuaternion(new Quaternion()).invert())
    return Math.atan2(forward.x,forward.z)
  }
  function draw(age,pose,dt=1/60){
    a.pose({time:age/60,speed:0,action:'idle'})
    overlay.apply(dt,pose)
    a.root.updateMatrixWorld(true)
  }
  return {draw,glove,joint,yaw,reset:overlay.reset}
}

for(const [name,offhand] of [['strike',false],['strike',true],['counter',false],['reply',false]]){
  const [side,guard]=choose(offhand||name==='counter'),sign=side==='R'?1:-1
  test(name+' '+side+' loads the hips, drives the shoulder and protects the jaw on all three rigs',()=>{
    for(const a of [actor(baseHeight).rig,createPerson({variant:0}),createPerson({variant:4,lod:'low'})])try{
      a.root.position.set(23,.105,-41);a.root.rotation.y=-1.15
      const {draw,glove,joint,yaw}=observe(a),[lead,active]=moves[name]
      let last,root,coil=0,reach=0,turn=0,front,rear
      for(let i=0;i<frames(name)+10;i++){
        draw(i,i<frames(name)?cmd(name,i,offhand):undefined)
        const fist=glove(side),cover=glove(guard),face=joint('head')
        const shoulder=joint('shoulder.'+side),back=joint('shoulder.'+guard)
        root??=a.root.matrix.clone();assert.ok(root.equals(a.root.matrix))
        front??=joint('foot.L');rear??=joint('foot.R')
        assert.ok(front.distanceTo(joint('foot.L'))<.009&&rear.distanceTo(joint('foot.R'))<.009,'feet slid')
        if(last)assert.ok(fist.distanceTo(last)<.32,'wrist snapped at '+i)
        last=fist
        if(i<lead)coil=Math.min(coil,sign*yaw('chest'))
        if(i>=lead&&i<lead+active){
          assert.ok(fist.z>.72&&Math.abs(fist.x)<.21&&fist.y>1.03,'missed contact at '+i)
          assert.ok(fist.z-cover.z>.39&&shoulder.z-back.z>.15,'silhouette lost at '+i)
          assert.ok(cover.z-face.z>.045&&cover.distanceTo(face)<.295&&cover.distanceTo(face)>.115,'guard missed cheek at '+i)
          assert.ok(cover.y>face.y-.13&&sign*(cover.x-face.x)>.067,'guard crossed face at '+i)
          reach=Math.max(reach,fist.z);turn=Math.max(turn,sign*yaw('pelvis'))
        }
      }
      assert.ok(coil<-.035&&turn>.105,'no hip/shoulder wind-up and drive')
      assert.ok(reach>.76&&last.z<.27&&last.y<1,'no clear reach or recovery')
    }finally{a.dispose()}
  })
}

test('a second, heavier left straight has a longer drive than the opening right without a discontinuity',()=>{
  const a=actor(baseHeight).rig,{draw,glove,joint}=observe(a)
  try{
    const n=frames('strike'),[lead]=moves.strike,depth=[],distance=[]
    let last
    for(let i=0;i<n*2;i++){
      const age=i%n,left=i>=n,pose=cmd('strike',age,left)
      draw(i,pose)
      const hands=['L','R'].map(glove)
      if(last)for(let k=0;k<2;k++)assert.ok(hands[k].distanceTo(last[k])<.27,'handoff snapped at '+i)
      last=hands
      if(age===lead){
        depth.push(joint('pelvis').z);distance.push(hands[left?0:1].z)
        draw(i,pose,0)
        for(const [k,s] of ['L','R'].entries())assert.ok(glove(s).distanceTo(hands[k])<1e-6,'redraw changed side')
      }
    }
    assert.ok(depth[1]-depth[0]>.018&&distance[1]-distance[0]>.02,'second straight lacks follow-through')
  }finally{a.dispose()}
})

for(const left of [false,true]){
  const [side,plant]=choose(left)
  test('kick '+side+' folds, snaps, re-chambers before landing and keeps the opposite outsole planted',()=>{
    for(const height of [1.55,baseHeight,1.98]){
      const {rig:a,controls}=actor(height),{draw,joint}=observe(a)
      try{
        a.root.position.set(15,.105,-23);a.root.rotation.y=1.08
        let origin,plantPoint,last,sole
        const [lead,active]=moves.kick
        for(let i=0;i<frames('kick')+10;i++){
          draw(i,i<frames('kick')?cmd('kick',i,left):undefined)
          const ankle=joint('foot.'+side),knee=joint('knee.'+side)
          origin??=ankle;plantPoint??=joint('foot.'+plant)
          assert.ok(joint('foot.'+plant).distanceTo(plantPoint)<.009,'support slid at '+i)
          const contact=controls[plant].contact()
          sole??=contact
          for(let k=0;k<contact.length;k++)assert.ok(contact[k].distanceTo(sole[k])<.01,'sole moved at '+i)
          if(last)assert.ok(last.distanceTo(ankle)<.29,'heel snapped at '+i)
          last=ankle
          if(i===10||i===31)assert.ok(knee.y>.8&&knee.z-ankle.z>.175&&ankle.y>.45,'heel did not fold at '+i)
          if(i>=lead&&i<lead+active)assert.ok(ankle.z>.72&&ankle.y>.714&&ankle.z-knee.z>.25,'no extension at '+i)
        }
        assert.ok(last.distanceTo(origin)<.009,'heel did not settle')
      }finally{a.dispose()}
    }
  })
  test('interrupted '+side+' kick lowers the same foot and leaves the support in place',()=>{
    const a=actor(baseHeight).rig,{draw,joint}=observe(a)
    try{
      let support,previous
      for(let i=0;i<47;i++){
        draw(i,i<19?cmd('kick',i,left):i<36?cmd('hit',i-19):undefined)
        const lifting=joint('foot.'+side)
        support??=joint('foot.'+plant)
        assert.ok(support.distanceTo(joint('foot.'+plant))<.009,'swapped support side')
        if(i===18)assert.ok(lifting.z>.72)
        if(i>=19)assert.ok(previous.distanceTo(lifting)<.32,'kick interruption discontinuity')
        previous=lifting
      }
    }finally{a.dispose()}
  })
}

test('the balancing elbow stays outside the ribs and never flips across the torso on either kick',()=>{
  for(const a of [actor(baseHeight).rig,createPerson({variant:0}),createPerson({variant:4,lod:'low'})])try{
    const {draw,joint,reset}=observe(a)
    for(const left of [false,true]){
      reset()
      let previous
      for(let i=0;i<frames('kick');i++){
        draw(i,cmd('kick',i,left))
        const elbows=['L','R'].map(s=>joint('elbow.'+s))
        for(const [k,elbow] of elbows.entries()){
          assert.ok((elbow.x-joint('chest').x)*(k?-1:1)>.085,'folded elbow into chest at '+i)
          if(previous)assert.ok(elbow.distanceTo(previous[k])<.115,'elbow flipped at '+i)
        }
        previous=elbows
      }
    }
  }finally{a.dispose()}
})

test('both hands and feet reach the simulated hit window at 30, 60 and 120 Hz',()=>{
  const a=actor(baseHeight).rig,{draw,glove,joint,reset}=observe(a)
  try{
    for(const hz of [30,60,120])for(const name of ['strike','counter','kick'])for(const left of [false,true]){
      reset()
      const [lead,active]=moves[name],[side]=choose(left||name==='counter')
      let drawn=0
      for(let age=0;age<frames(name);age+=60/hz){
        draw(age,cmd(name,age,left),1/hz)
        if(age>=lead&&age<lead+active){
          drawn++
          const hit=name==='kick'?joint('foot.'+side):glove(side)
          assert.ok(hit.z>.72&&hit.y>(name==='kick'?.714:1.03),name+' '+side+' '+hz+' Hz tick '+age)
        }
      }
      assert.ok(drawn>=Math.floor(active*hz/60))
    }
  }finally{a.dispose()}
})

test('a full punch opens the elbow without hitting the IK straight-arm limit',()=>{
  for(const a of [actor(baseHeight).rig,createPerson({variant:0}),createPerson({variant:4,lod:'low'})])try{
    const {draw,joint,reset}=observe(a)
    for(const [name,left] of [['strike',false],['strike',true],['counter',true],['reply',false]]){
      reset()
      const [lead,active]=moves[name],[side]=choose(left)
      for(let i=0;i<lead+active;i++){
        draw(i,cmd(name,i,left))
        if(i<lead)continue
        const elbow=joint('elbow.'+side)
        const upper=elbow.clone().sub(joint('shoulder.'+side)),lower=joint('hand.'+side).sub(elbow)
        const bend=upper.angleTo(lower)
        assert.ok(bend>.075&&bend<1.18,'locked or folded '+side+' elbow at '+i)
        if(i===lead)assert.ok(bend<.8,'no full extension at contact')
      }
    }
  }finally{a.dispose()}
})

test('successive blows recoil into a high boxing stance before relaxing back into locomotion',()=>{
  const a=actor(baseHeight).rig,{draw,glove,joint}=observe(a)
  try{
    let tick=0
    for(const [name,left] of [['strike',false],['strike',true],['kick',false],['counter',false]]){
      for(let i=0;i<frames(name);i++){
        draw(tick++,cmd(name,i,left))
        if(i>=frames(name)-4){
          const face=joint('head')
          for(const s of ['L','R']){
            const hand=glove(s)
            assert.ok(hand.y>face.y-.17&&hand.z>face.z+.09,name+' dropped guard between blows')
          }
          assert.ok(joint('pelvis').y<.95,'knees should stay flexed during a combination')
        }
      }
    }
    for(let i=0;i<12;i++)draw(tick++)
    assert.ok(glove('L').y<1&&glove('R').y<1,'guard stayed up after the last action')
  }finally{a.dispose()}
})
