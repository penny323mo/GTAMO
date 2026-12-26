// Compare the canonical leg reach limit with the observed GLB knee. Diagnostics only.
// Intended for the baseline equations. A changed solver must provide a new attribution.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {createMotionRig} from '../../src/actors/person.ts'
import {proportions} from '../../src/actors/appearance.ts'

const label=process.argv[2]
assert.match(label||'',/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label
const {look}=JSON.parse(await readFile(dir+'/gait.json'))
const root=new Group()
root.scale.setScalar(proportions(look).scale)
const round=n=>Math.round(n*1000000)/1000
for(const action of ['walk','run']){
 const rows=JSON.parse(await readFile(dir+'/'+action+'-120.json'))
 const rig=createMotionRig(root),speed=action==='run'?5.4:2.2
 const data=[]
 let previous
 for(let i=0;i<360;i++){
   const time=i/120
   root.position.set(0,0,speed*time)
   rig.pose({action,time,speed,ground:()=>0})
   const p=rig.joints.pelvis
   const limits={}
   for(const side of ['L','R']){
     const f=rig.motion[side],offset=rig.joints['thigh.'+side].position.clone().applyQuaternion(p.quaternion)
     const reach=rig.joints['knee.'+side].position.length()+rig.joints['foot.'+side].position.length()-.001
     const sq=(f.ankle.x-offset.x-p.position.x)**2+(f.ankle.z-offset.z)**2
     limits['reach'+side]=f.ankle.y-offset.y+Math.sqrt(Math.max(.001,reach**2-sq))
   }
   const a=2*Math.PI*rig.motion.phase
   limits.natural=action==='run'?.843+.06*(1-(1+Math.cos(2*(a-.81)))*.5)**2:.918-.089*(1+Math.cos(2*(a-.16)))*.5
   limits.upward=(previous??Infinity)+1.47/120
   const src=rig.motion.pelvisHeight
   if(i>=120){
     const row=rows[i-120]
     assert.equal(row.i,i)
     assert.equal(row.sourcePelvisMm,round(src))
     const binding=Object.keys(limits).filter(k=>Math.abs(limits[k]-src)<1e-5)
     const annotated={i,phase:row.phase,sourceMm:round(src),sourceChangeMm:round(src-previous),
       binding,limitsMm:Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,round(v)])),
       hipMm:row.hipMm[1],kneeMm:row.L.mm.knee[2],kneeAngle:row.L.kneeFlexDeg,slackMm:row.L.reachSlackMm,
       kneeStepChangeMm:row.L.kneeStepDeltaMm}
     data.push(annotated)
     if(action==='run'&&i>=204&&i<=208)console.log(JSON.stringify(annotated))
   }
   previous=src
 }
 await writeFile(dir+'/'+action+'-source.json',JSON.stringify(data,null,2)+'\n')
}
