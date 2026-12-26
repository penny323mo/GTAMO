import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AnimationMixer,Bone,Group,Mesh,Quaternion,Vector3} from 'three'
import {bindHumanoid} from '../src/actors/index.ts'

// Independent, metre-based test skeleton with a Mixamo-style topology. No game asset is loaded.
function fixture(angle=Math.PI/4,units=1,prefix=''){
 const root=new Group(),group=new Group(),bones={}
 group.scale.setScalar(1/units)
 root.add(group)
 function joint(name,parent,x,y,z){
   const b=new Bone()
   b.name=prefix+name
   b.position.set(x*units,y*units,z*units)
   ;(bones[parent]??group).add(b)
   bones[name]=b
 }
 joint('Hips','',0,.957,.012)
 joint('Spine','Hips',0,.11,0)
 joint('Spine1','Spine',0,.105,-.012)
 joint('Spine2','Spine1',0,.122,-.012)
 joint('Neck','Spine2',0,.176,.013)
 joint('Head','Neck',0,.069,.016)
 for(const s of [-1,1]){
  const side=s>0?'Left':'Right'
  joint(side+'UpLeg','Hips',s*.103,-.044,-.01)
  joint(side+'Leg',side+'UpLeg',-.002*s,-.423,.029)
  joint(side+'Foot',side+'Leg',-.01*s,-.42,-.013)
  joint(side+'ToeBase',side+'Foot',0,-.043,.144)
  joint(side+'Shoulder','Spine2',s*.056,.135,.019)
  joint(side+'Arm',side+'Shoulder',s*.124,-.025,-.008)
  joint(side+'ForeArm',side+'Arm',s*.273*Math.cos(angle),-.273*Math.sin(angle),-.028)
  joint(side+'Hand',side+'ForeArm',s*.246*Math.cos(angle),-.246*Math.sin(angle),.013)
  for(const [k,label] of ['Index','Middle','Ring','Pinky','Thumb'].entries()){
    const base=side+'Hand'+label
    joint(base+'1',side+'Hand',s*.094*Math.cos(angle),-.094*Math.sin(angle),k===4?.042:.031-k*.021)
    joint(base+'2',base+'1',s*.034*Math.cos(angle),-.034*Math.sin(angle),0)
    joint(base+'3',base+'2',s*.028*Math.cos(angle),-.028*Math.sin(angle),0)
  }
 }
 const head=new Mesh()
 head.morphTargetDictionary={eyeBlinkLeft:0,eyeBlinkRight:1,noseWide:2}
 head.morphTargetInfluences=[0,0,.58]
 root.add(head)
 return {root,bones,head}
}
const pos=b=>b.getWorldPosition(new Vector3())
const q=b=>b.getWorldQuaternion(new Quaternion())
const flat=(bone,h)=>new Vector3(0,-h,0).applyQuaternion(q(bone)).add(pos(bone))

for(const [name,angle,units,prefix] of [['A',Math.PI/4,1,''],['T',0,100,'mixamorig:']]){
 test('maps '+name+'-pose and its 52 joints into a standing, running and articulated rig without moving the owner root',()=>{
  const {root,bones,head}=fixture(angle,units,prefix)
  const rest=Object.values(bones).map(b=>[b,b.position.clone(),b.quaternion.clone()])
  const driver=bindHumanoid(root)
  assert.equal(driver.root,root)
  assert.equal(driver.joints['thigh.L'],bones.LeftUpLeg)
  assert.equal(driver.joints['foot.R'],bones.RightFoot)
  const h=pos(bones.LeftFoot).y
  driver.pose({action:'idle',time:0,speed:0})
  const hand=pos(bones.LeftHand)
  assert.ok(hand.y<1.04 && hand.y>.778 && hand.x>.13 && hand.x<.351,'neutral wrist '+hand.toArray())
  assert.ok(Math.abs(pos(bones.LeftFoot).z-pos(bones.RightFoot).z)>.075)
  const finger=bones.LeftHandMiddle2.quaternion.clone()
  let maxBlink=0,minBlink=1,maxArm=0,maxRaised=0,maxSlide=0,count=0,hold
  for(let i=0;i<480;i++){
    const t=i/120,u=t*1.2,v=5.4,x=v*(1-Math.cos(u))/1.2,z=v*Math.sin(u)/1.2
    const ground=(x,z)=>x*.035+z*.093
    root.position.set(x,ground(x,z),z)
    root.rotation.y=u
    driver.pose({action:'run',time:t,speed:v,ground})
    const left=flat(bones.LeftFoot,h)
    assert.ok(Number.isFinite(left.length()))
    if(driver.motion.L.planted){
      hold??=left.clone()
      count++
      maxSlide=Math.max(maxSlide,left.distanceTo(hold))
      assert.ok(Math.abs(left.y-ground(left.x,left.z))<.006,'foot does not touch slope')
    }else hold=undefined
    maxRaised=Math.max(maxRaised,left.y-ground(left.x,left.z))
    const a=pos(bones.LeftHand).sub(root.position).applyAxisAngle(new Vector3(0,1,0),-u)
    maxArm=Math.max(maxArm,a.z)
    assert.ok(Math.abs(root.position.x-x)<1e-8 && Math.abs(root.rotation.y-u)<1e-8)
    assert.ok(Math.abs(head.morphTargetInfluences[0]-head.morphTargetInfluences[1])<.001)
    maxBlink=Math.max(maxBlink,head.morphTargetInfluences[0])
    minBlink=Math.min(minBlink,head.morphTargetInfluences[0])
    assert.equal(head.morphTargetInfluences[2],.58)
  }
  assert.ok(maxBlink>.89 && minBlink===0)
  assert.ok(maxRaised>.245 && count>110)
  assert.ok(maxSlide<.006,'external skin stance drift '+maxSlide)
  assert.ok(maxArm>.26,'insufficient arm travel '+maxArm)
  assert.ok(finger.angleTo(bones.LeftHandMiddle2.quaternion)>.31,'fingers never close')
  driver.reset()
  for(const [bone,p,r] of rest) {
    assert.ok(p.distanceTo(bone.position)<1e-6)
    assert.ok(r.angleTo(bone.quaternion)<1e-6)
  }
  driver.dispose()
  assert.ok(root.children.includes(head))
 })
}
test('clips are real Three.js tracks, repeat at the same phase and preserve the live pose while baking',()=>{
 const {root,bones}=fixture()
 const d=bindHumanoid(root)
 d.pose({time:.2,speed:1.5,action:'walk'})
 const pre=pos(bones.LeftLeg)
 const clip=d.clip('run',5.4,60)
 assert.ok(clip.tracks.length>=43 && clip.duration>.45 && clip.duration<.76)
 assert.ok(pos(bones.LeftLeg).distanceTo(pre)<.0001)
 const mixer=new AnimationMixer(root)
 mixer.clipAction(clip).play()
 mixer.setTime(.021)
 const start=pos(bones.LeftFoot)
 mixer.setTime(.021+clip.duration*.5)
 assert.ok(pos(bones.LeftFoot).distanceTo(start)>.46)
 mixer.setTime(.021+clip.duration)
 assert.ok(pos(bones.LeftFoot).distanceTo(start)<.0002)
 mixer.stopAllAction();mixer.uncacheRoot(root)
 d.dispose()
})
test('bad mappings fail before animation and explicit overrides work',()=>{
 const {root,bones}=fixture()
 bones.RightLeg.name='r_custom_knee'
 assert.throws(()=>bindHumanoid(root),/knee.R|RightLeg/)
 assert.throws(()=>bindHumanoid(root,{bones:{'knee.R':bones.LeftLeg}}),/duplicate|same|already|two joints/i)
 const d=bindHumanoid(root,{bones:{'knee.R':'r_custom_knee'}})
 assert.equal(d.joints['knee.R'],bones.RightLeg)
 d.dispose()
})
