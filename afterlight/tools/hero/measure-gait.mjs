// Offline analysis only. Supply an extracted, locally authorised copy of Rokoko's
// "16 free walk and run cycle animations" as the sole argument. Source:
// https://www.rokoko.com/resources/rokoko-mocap-16-free-walk-and-run-cycle-animations
// No FBX, model, keyframes or sampled tracks are written. The output reports
// aggregate joint angles over straight strides. Each side contributes its own
// same-foot cycles. The two arrays per angle hold [amplitude in degrees,
// signed phase of the peak in cycles]. Mesh weights are never consulted.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {AnimationMixer,Vector3} from 'three'
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js'
import assert from 'node:assert/strict'

const dir=process.argv[2]
assert.ok(dir,'node tools/hero/measure-gait.mjs /path/to/local/rokoko-folder')
const sources=[
  ['02-walkforward.fbx','f8a6dbfbf207df3e3113ee6391c20aa4cbb1b4c7d5916e0a32771347e3ea9fa1',4.8,9.36],
  ['05-running-treadmill.fbx','8508c6c20ec009d83eb3ba4b489bb7203e23e8509eaf825c34f8cd6c420c203b',5.34,7.99]
]
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
const round=x=>Number(x.toFixed(3)),tau=Math.PI*2
for(const [file,sha,from,to] of sources){
  const data=readFileSync(join(dir,file))
  assert.equal(createHash('sha256').update(data).digest('hex'),sha)
  const scene=new FBXLoader().parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  const clip=scene.animations[0],mixer=new AnimationMixer(scene)
  mixer.clipAction(clip).play()
  const at=t=>{mixer.setTime(t);scene.updateMatrixWorld(true)}
  const joint=name=>scene.getObjectByName(name).getWorldPosition(new Vector3())
  // Both straight outbound segments face +X in these Y-up centimetre rigs.
  // Walk touches down heel first. Treadmill running can land on the forefoot.
  const run=file.startsWith('05'),sides=['Left','Right'],strides=[]
  for(const side of sides){
    let prior=-1
    for(let k=Math.ceil(from*30);k<=to*30;k++){
      const t=k/30
      at(t)
      const ankle=joint(side+'Foot'),toe=joint(side+'Toe')
      if(t-prior<.67||ankle.x<10||!(ankle.y<=9||run&&toe.y<2.6))continue
      if(prior>0)strides.push({side,start:prior,length:t-prior})
      prior=t
    }
  }
  assert.ok(strides.length>=4&&strides.every(c=>c.length>(run?.76:1)&&c.length<(run?1.05:1.3)))
  function pose({start,length,side},phase){
    at(start+length*phase)
    const s=side==='Left'?1:-1
    const arm=joint(side+'Arm'),elbow=joint(side+'ForeArm'),hand=joint(side+'Hand')
    const upper=elbow.clone().sub(arm),lower=hand.clone().sub(elbow)
    const wrist=joint(side+'Finger3Proximal').sub(hand)
    const shoulders=joint('LeftArm').sub(joint('RightArm'))
    const hips=joint('LeftThigh').sub(joint('RightThigh'))
    const spine=joint('Neck').sub(joint('Hips')),clav=arm.clone().sub(joint(side+'Shoulder'))
    const yaw=v=>s*Math.atan2(-v.x,-v.z),sideAngle=v=>Math.atan2(-s*v.z,Math.hypot(v.x,v.y))
    return {
      upperPitch:Math.atan2(-upper.x,-upper.y),abduction:sideAngle(upper),
      flexion:upper.angleTo(lower),forearmIn:-sideAngle(lower),wristBend:lower.angleTo(wrist),
      shoulderYaw:yaw(shoulders),shoulderRoll:s*Math.asin(shoulders.y/shoulders.length()),
      clavicleYaw:Math.atan2(-clav.x,-s*clav.z),clavicleLift:Math.asin(clav.y/clav.length()),
      hipYaw:yaw(hips),lean:Math.atan2(spine.x,spine.y)
    }
  }
  const n=48,summary={}
  const rows=Array.from({length:n},(_,i)=>strides.map(c=>pose(c,i/n)))
  for(const key of Object.keys(rows[0][0])){
    const y=rows.map(r=>mean(r.map(p=>p[key]))*360/tau)
    const amplitude=h=>{
      const c=2*mean(y.map((v,i)=>v*Math.cos(tau*h*i/n)))
      const s=2*mean(y.map((v,i)=>v*Math.sin(tau*h*i/n)))
      return [round(Math.hypot(c,s)),round(Math.atan2(s,c)/tau/h)]
    }
    summary[key]={min:round(Math.min(...y)),mean:round(mean(y)),max:round(Math.max(...y)),
      fundamental:amplitude(1),second:amplitude(2)}
  }
  const seconds=mean(strides.map(c=>c.length))
  console.log(JSON.stringify({file,sha,windowSeconds:[from,to],cycles:strides.length,
    cyclesBySide:Object.fromEntries(sides.map(side=>[side,strides.filter(c=>c.side===side).length])),
    seconds:round(seconds),stepsPerMinute:round(120/seconds),summary}))
  mixer.stopAllAction();mixer.uncacheRoot(scene)
}
