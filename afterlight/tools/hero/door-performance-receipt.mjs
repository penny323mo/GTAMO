// node tools/hero/door-performance-receipt.mjs evidence/roma/<run>/chromium-play-webgl
// Use BASELINE=1 only for the earlier build without the body telemetry.
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const path=process.argv[2],baseline=process.env.BASELINE==='1'
const report=JSON.parse(await readFile(path+'/report.json'))
const {trace,sha256}=JSON.parse(await readFile(path+'/motion.json'))
assert.ok(report.ok&&report.task==='pull'&&!report.physicalDevice)
const file=path+'/uncut.webm'
assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const {streams:[v],format}=JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-select_streams','v:0',
  '-show_entries','stream=codec_name,width,height,r_frame_rate,nb_read_frames:format=duration','-of','json',file]))
const captured=+v.nb_read_frames,duration=+format.duration
assert.ok(captured>=200&&duration>10)
assert.ok(trace.every((r,i)=>!i||r.frame===trace[i-1].frame+1))
const len=(a,b)=>Math.hypot(...a.map((q,i)=>q-b[i]))
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n))
const bearing=r=>Math.atan2(r.target[0]-r.camera[0],r.target[2]-r.camera[2])
const first=trace.findIndex(x=>x.takeover),hands=trace.findIndex(x=>x.takeover?.phase==='pull')
const empty=trace.findIndex(x=>x.escaped?.length),board=trace.findIndex(x=>x.drive)
const rolling=trace.findIndex(x=>x.drive&&x.speed>=2)
assert.ok(first>0&&first<hands&&hands<empty&&empty<board&&board<rolling)
const pieces={approach:[first,hands],pull:[hands,empty],vacant:[empty,board],entry:[board,rolling]}
const stats={build:report.build,sha256,duration,captured,rendered:trace.length,driver:report.driver,
  physicalDevice:false,baseline,raw:'frames and seconds, metres, radians',phases:{}}
for(const [name,[i,j]] of Object.entries(pieces)){
  const rows=trace.slice(i,j)
  const peak=fn=>Math.max(...rows.map((d,k)=>fn(d,trace[i+k-1])))
  const yaw=rows.map((r,k)=>Math.abs(wrap(bearing(r)-bearing(trace[i+k-1]))))
  stats.phases[name]={first:rows[0].frame,last:rows.at(-1).frame,count:rows.length,pageSeconds:rows[0].ms/1000,
    eyeStep:peak((r,q)=>len(r.camera,q.camera)),targetStep:peak((r,q)=>len(r.target,q.target)),
    bearingStep:Math.max(...yaw),orbitDegrees:yaw.reduce((a,b)=>a+b,0)*180/Math.PI,
    unsafe:rows.filter(r=>!r.safeCamera).length}
  assert.equal(stats.phases[name].unsafe,0)
}
stats.boardingEyeStep=len(trace[board].camera,trace[board-1].camera)
if(!baseline){
  const pull=trace.slice(hands,empty),grips=pull.filter(x=>x.takeover.progress>=.25&&x.takeover.progress<=.57)
  assert.ok(pull.length>=25&&grips.length>=8&&pull.every(x=>x.doorFrame?.driver))
  const firstTurn=pull.find(x=>x.doorFrame.leaf>.00001)
  const latched=pull.find(x=>{
    const {hail:c,doorFrame:f}=x
    const dx=f.right[0]-c.x,dz=f.right[2]-c.z
    const xx=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw),zz=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw)
    return f.leaf===0&&Math.hypot(xx+.925,f.right[1]-c.y-.801,zz-.147)<.09
  })
  const firstShoe=side=>pull.find(x=>x.doorFrame.driver['foot'+side][1]-x.hail.y<.106)
  const maxRight=Math.max(...grips.map(x=>len(x.doorFrame.right,x.doorFrame.driver.shoulder)))
  const maxLeft=Math.max(...grips.map(x=>len(x.doorFrame.left,x.doorFrame.driver.elbow)))
  const entry=trace.slice(board).filter(x=>x.boarding!==undefined&&x.boarding<1)
  assert.ok(entry.length>=20)
  const offset=Math.max(...entry.map((r,k)=>len(r.doorFrame.root,trace[board+k-1].doorFrame.root)))
  const firstMove=entry.find(x=>x.speed>0)
  const lost=entry.filter(x=>Math.abs(wrap(bearing(x)-x.heading))>.08)
  const lastLeaf=entry.at(-1).doorFrame.leaf
  const settled=trace.slice(board).find(x=>x.boarding===1)
  assert.ok(firstMove&&lastLeaf<.05&&settled,'missing tail of the boarding motion')
  stats.motion={latch:latched?.frame,turn:firstTurn?.frame,grips:grips.length,maxRight,maxLeft,
    rightLanding:firstShoe('R')?.frame,leftLanding:firstShoe('L')?.frame,entry:entry.length,
    rootStep:offset,firstMove:firstMove?.boarding,headingLoss:lost.length,lastLeaf,settled:settled.frame}
  assert.ok(latched&&firstTurn&&latched.frame<firstTurn.frame,'missing stationary grasp')
  assert.ok(firstShoe('R')?.frame<firstShoe('L')?.frame&&maxRight<.09&&maxLeft<.09)
  assert.ok(stats.boardingEyeStep<.25&&stats.phases.entry.eyeStep<.39&&offset<.13)
  assert.ok(!lost.length&&entry.every(x=>x.boarding>=.73||!x.speed&&x.doorFrame.leaf===1))
}
console.log(JSON.stringify(stats,null,2))
