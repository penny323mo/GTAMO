// Offline. node tools/hero/bake-stride-takes.mjs <pinned BVH directory> [--check]
// Carnegie Mellon Graphics Lab. NSF EIA-0196217. BVH by Bruce Hahne.
// github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data/
import {Quaternion,Vector3} from 'three'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {bakeCycles} from './bake-cmu-motion.mjs'
const [dir,mode]=process.argv.slice(2)
const hashes={
 '09_07':'4a4afc1d0fdd789629038421f33bb433604537e0e7bd08d0b0ec41729fdeeb99',
 '09_09':'d90acf71e38651648559c653a9bfc46e7ec6123f6b17fc7b619fccf37d79c211',
 '104_37':'552327f321c2219e904f587e1babc9769846323fdeaced259e14cd3dd3c68bbc',
 '104_48':'d8afb66f1b6c8b606a0bf196f76856b11aa0b5c8305a2328f177b9f39dac412a',
 '132_18':'a32a5dd6659a09e36e3624f3bf9a05e9a6dbea9ba42372f021a47b6216a1cf05',
 '78_06':'597c92ff5fd606a3ae8cdef15f4074e17eafb322d172fbe563e884c483e55e38',
 '78_12':'61575e8de393d7d6fa6a1df9af6eff0c34ca57fbbd89b0ea6728a3acad0d315d'
}
// Frame 0 is bind. Hip travel is measured between loaded left feet.
// The first walk is left-led. The second is a mirrored right-led window
// sharing a half-step with the first. They are not two separate files.
// Sprint travel and both leg chains follow the two timed subject 78 runs.
const cycles=[
 ['CMUBriskR1','132_18',290,341,395,false],
 ['CMUBriskR2','132_18',236,290,341,true],
 ['CMUJogR1','09_07',15,61,106,false],
 ['CMUJogR2','09_09',40,85,131,false],
 ['CMUSprintR1','78_12',15,52,93,false],
 ['CMUSprintR2','78_06',15,54,92,true]
]

// Reconstruct the signed offsets from the actual game bind skeleton.
// This export has translation-only rest joints. A skeleton change requires
// another clearance check before rebuilding the data.
const glb=readFileSync(new URL('../../public/assets/long.glb',import.meta.url))
assert.equal(createHash('sha256').update(glb).digest('hex'),'16c0a90e481ad9b02d2bfdf9e329d286c2f7507372e83238a2c00eac6ecfeecc')
const {nodes}=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
function v(name){
 const node=nodes.find(n=>n.name===name)
 assert.ok(node?.translation&&!node.rotation&&!node.scale&&!node.matrix,name)
 return new Vector3().fromArray(node.translation)
}
const down=new Vector3(0,-1,0)
const profiles=['Left','Right'].map((s,i)=>({
 index:i?14:6,sign:i?-1:1,clavicle:v(s+'Shoulder'),arm:v(s+'Arm'),
 upper:v(s+'ForeArm').length(),fore:v(s+'Hand').length()
}))
const handLength=v('LeftHandMiddle1').length()
function clearance(z,radius,padding){
 const front=Math.max(0,Math.abs(z)-padding)
 return radius*Math.sqrt(Math.max(0,1-(front/.25)**2))
}
const height=v('Spine'),ribs=v('Spine1'),chest=v('Spine2')
// Reconstruct the observed shoulder line on the target's clavicle sockets,
// preserving the performer's arm rotations in world space.
function retarget(q,p,id){
 const shoulders=p[11].clone().sub(p[19]).normalize()
 const body=height.clone().applyQuaternion(q[0]).add(ribs.clone().applyQuaternion(q[1])).add(chest.clone().applyQuaternion(q[2]))
 const socket=profiles.map(({clavicle})=>clavicle.clone().applyQuaternion(q[3]).add(body))
 const arm=profiles.map(({arm,index},k)=>arm.clone().applyQuaternion(q[index+4]).add(socket[k]))
 const centre=arm[0].clone().lerp(arm[1],.5)
 const width=.5*arm[0].distanceTo(arm[1])
 for(const [k,{index,upper,fore,sign}] of profiles.entries()){
  const original=arm[k].clone().sub(socket[k])
  const wanted=centre.clone().addScaledVector(shoulders,sign*width).sub(socket[k])
  q[index+4].premultiply(new Quaternion().setFromUnitVectors(original.normalize(),wanted.normalize()))
  const shoulder=socket[k].clone().add(profiles[k].arm.clone().applyQuaternion(q[index+4]))
  // Rebuild the wrist and palm using destination lengths. The Polo and
  // Trousers span ~19–20 cm from the centre. Include 6 cm for the hand.
  // Offset a forearm only where it overlaps the fitted torso envelope.
  // Rotate the limb as a unit to retain recorded elbow flexion and grip.
  const ba=down.clone().applyQuaternion(q[index+5]).multiplyScalar(upper)
  const fa=down.clone().applyQuaternion(q[index+6]).multiplyScalar(fore)
  const palm=down.clone().applyQuaternion(q[index+7])
  const reach=ba.clone().add(fa),desired=reach.clone()
  let shift=0
  const sprint=id.startsWith('CMUSprintR')
  for(const u of [0,.07,id.startsWith('CMUJogR')?.11:.16]){
   const sample=shoulder.clone().add(reach).addScaledVector(palm,u)
   const line=centre.clone().multiplyScalar(Math.min(1,Math.max(0,sample.y/centre.y)))
   const z=sample.z-line.z-.026
   const lane=clearance(z,.26,sprint?handLength:0)
   shift=Math.max(shift,lane-sign*(sample.x-line.x))
  }
  if(sprint){
   // Sweep the dressed hand through the jog-to-sprint crossover. A
   // middle-finger proxy alone let the index finger clip the shirt.
   // The fingertip envelope includes 15 mm beyond the 20 cm torso.
   const basis=new Quaternion().setFromUnitVectors(v(k?'RightHandMiddle1':'LeftHandMiddle1').normalize(),down)
   const handSpace=q[index+7].clone().multiply(basis)
   const wrist=shoulder.clone().add(reach)
   for(const finger of ['Thumb','Index','Middle','Pinky','Ring']){
    const tip=wrist.clone()
    for(const phalanx of [1,2,3])tip.add(v((k?'RightHand':'LeftHand')+finger+phalanx).applyQuaternion(handSpace))
    shift=Math.max(shift,clearance(tip.z,.215,handLength)-sign*tip.x)
   }
   // Keep the loaded hand within one palm length of its shoulder.
   const lateral=sign*(shoulder.x+reach.x-centre.x)
   const hand=v(k?'RightHandMiddle1':'LeftHandMiddle1').length()
   shift=Math.min(shift,width+hand-lateral)
  }
  if(shift!==0){
   desired.x+=shift*sign
   if(sprint){
    // Project back onto the shoulder-to-wrist sphere.
    const remaining=Math.max(0,reach.lengthSq()-desired.x**2)
    const ratio=Math.sqrt(remaining/(reach.y**2+reach.z**2))
    desired.y*=ratio;desired.z*=ratio
   }
   const rotate=new Quaternion().setFromUnitVectors(reach.normalize(),desired.normalize())
   for(const i of [index+5,index+6,index+7])q[i].premultiply(rotate)
  }
 }
}
// Use the RunThrough torso, head and both complete arms. These source
// files have unreliable shoe rotations. Keep the 78 leg motion instead.
// Match each strike AND toe-off before sampling the other performance.
// All indices refer to BVH frames including the bind pose at zero.
function compose(takes,sample){
 const raw=[
  ['CMUSprintR1','104_37',34,85,130,false],
  ['CMUSprintR2','104_48',2,34,81,false]
 ].map(sample)
 for(const [variant,target] of takes.slice(-2).entries()){
  const source=raw[variant]
  assert.equal(target.key,source.key)
  const end=source.frames.length-1
  for(const [i,frame] of target.frames.entries()){
   const phase=i<=target.split?i/target.split:1+(i-target.split)/(target.frames.length-1-target.split)
   const foot=phase<1?0:1
   // 78 toe-offs at 32/69 and 34/71. The RunThrough captures
   // release at 52/101 and 14/48. Frame 2 starts already in stance.
   const from=[[17/37,17/41],[19/39,17/38]][variant][foot]
   const to=[[18/51,16/45],[12/32,14/47]][variant][foot]
   const p=phase-foot
   const mapped=foot+(p<from?p*to/from:to+(1-to)*(p-from)/(1-from))
   const at=mapped<=1?mapped*source.split:source.split+(mapped-1)*(end-source.split)
   const a=source.frames[Math.floor(at)].local,b=source.frames[Math.min(Math.ceil(at),end)].local
   const pose=a.map((q,k)=>q.clone().slerp(b[k],at%1))
   const lower=frame.local
   // Change pelvis basis without rotating either captured world thigh.
   const change=pose[0].clone().invert().multiply(lower[0])
   for(const k of [6,14])lower[k].premultiply(change)
   for(const k of [0,1,2,3,4,5,10,11,12,13,18,19,20,21])lower[k]=pose[k]
  }
 }
}
bakeCycles({dir,mode,compose,hashes,cycles,stem:'stride',retarget})
