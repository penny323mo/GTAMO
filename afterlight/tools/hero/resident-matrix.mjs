// Run from an afterlight root with Node 26 and --out NEW_FILE_IN_TMPDIR.
// Load the actual .ts modules; never substitute code or write into the source.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstat,open,readFile,readdir,realpath} from 'node:fs/promises'
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const args=process.argv.slice(2)
assert.ok(args.length>0&&args.length%2===0,'Usage: node resident-matrix.mjs [--source ROOT] --out NEW_TMPDIR_FILE')
const opts=new Map()
for(let i=0;i<args.length;i+=2){
  assert.ok(['--source','--out'].includes(args[i])&&!opts.has(args[i])&&args[i+1],'Invalid argument')
  opts.set(args[i],args[i+1])
}
assert.ok(Number(process.versions.node.split('.')[0])>=26,'Node 26 or later required')
assert.ok(process.env.TMPDIR&&opts.has('--out'),'TMPDIR and --out are required')
const temp=await realpath(process.env.TMPDIR)
const source=await realpath(resolve(opts.get('--source')??process.cwd()))
const supplied=opts.get('--out'),output=resolve(supplied)
assert.ok(isAbsolute(supplied)&&output===supplied,'Output must be a canonical absolute path')
const inside=relative(temp,output)
assert.ok(inside&&inside!=='..'&&!inside.startsWith('..'+sep)&&!isAbsolute(inside),'Output must be inside real TMPDIR')
assert.equal(await realpath(dirname(output)),dirname(output),'Output parent must not be linked')
const fromSource=relative(source,output)
assert.ok(fromSource==='..'||fromSource.startsWith('..'+sep)||isAbsolute(fromSource),'Output must be outside source')
try{await lstat(output);throw Error('Output must be new')}catch(error){if(error.code!=='ENOENT')throw error}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const toolSHA256=sha(await readFile(fileURLToPath(import.meta.url)))
async function sourceHash(){
  const names=(await readdir(join(source,'src'),{recursive:true})).filter(n=>n.endsWith('.ts')).sort()
  const h=createHash('sha256')
  for(const name of names){h.update(name+'\0');h.update(await readFile(join(source,'src',name)));h.update('\0')}
  h.update(await readFile(join(source,'package.json')))
  return {sha256:h.digest('hex'),tsFiles:names.length}
}
const before=await sourceHash()
const {Group,PerspectiveCamera,Vector3}=await import(pathToFileURL(join(source,'node_modules/three/build/three.module.js')))
const {Resident}=await import(pathToFileURL(join(source,'src/life/traffic.ts')))
const {StreetLife}=await import(pathToFileURL(join(source,'src/life/street-life.ts')))
const {createEncounters}=await import(pathToFileURL(join(source,'src/life/encounters.ts')))

const ids=[20,5,3,14,9,1,18,2],ranges=[7,26,52],dirs=[-1,1],actions=['throw','punch']
const times=[14,17,20,23,26,29,32,35,38,41,44],dt=1/60
const far={x:150,y:0,z:-130,speed:0,yaw:0}
const cases=[]
for(const id of ids)for(const r of ranges)for(const dir of dirs)
  for(const action of actions)for(const at of times)cases.push({id,r,dir,action,at})
assert.equal(cases.length,1056)
const world=b=>b.getWorldPosition(new Vector3())
const finite=n=>Number.isFinite(n)?n:null
const minimum=(a,key)=>a.length?Math.min(...a.map(x=>x[key])):null
const maximum=(a,fn)=>a.length?Math.max(...a.map(fn)):null

function replay({id,r,dir,action,at}){
  const p=new Resident({kind:'walk',x:0,z:-2*dir,ux:0,uz:dir,length:4,id,min:-1.4,max:1.4})
  const life=new StreetLife(new Group(),[])
  const cam=new PerspectiveCamera(63,1,.05,100)
  const enc=createEncounters({physics:{sight:()=>100}})
  life.traffic={people:[p],cars:[]};life.encounters=enc
  cam.position.set(2,2,r);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
  let age=0,trigger=-1,hit=-1,attacker,prev,firstStagger=-1,preHitStaggerFrames=0
  let previousStagger=null,nonHitStaggerStarts=0,staggerDropsWhileHit=0
  let nearPreTrigger=null,nearAtTrigger=null,nearPriorImpact=null,nearImpact=null,lastNear=null
  let activeFrames=0,frozen=0,drift=0,rises=0
  const motion=[]
  try{
    for(let k=1;k<330;k++){
      if(enc.holds(p.id)){p.speed=0;p.action='idle'}
      else p.advance(dt,k*dt,far,[],[],[])
      if(trigger<0)age++
      if(age===at&&trigger<0){
        trigger=k
        nearPreTrigger=lastNear
        const x=(id%2===0?-1:1)*1.02
        attacker={x:p.x+x,y:p.y,z:p.z+.12,yaw:Math.atan2(-x,-.12),speed:0}
        if(action==='throw')enc.onHit({id,item:'street-crate',kind:'crate',x:p.x-.25,y:p.y+1.12,z:p.z,speed:7.5,impulse:14})
      }
      if(trigger>0)enc.step(dt,attacker,[p],{yaw:attacker.yaw,punch:k===trigger&&action==='punch'})
      const pose=enc.npcPose(p.id)
      if(pose?.action==='hit'&&hit<0)hit=k
      if(pose?.action==='hit')activeFrames++
      life.draw(cam,k*dt,.5)
      const model=life.residentModel(id)
      assert.ok(model,'Resident model missing for '+id)
      const j=model.joints,m=model.motion
      const stagger=finite(m.staggerAt)
      if(stagger!==null&&previousStagger===null&&pose?.action!=='hit')nonHitStaggerStarts++
      if(pose?.action==='hit'&&stagger===null)staggerDropsWhileHit++
      previousStagger=stagger
      const pts=['pelvis','head','knee.L','knee.R','foot.L','foot.R'].map(key=>world(j[key]))
      const [pelvis,,kL,kR,fL,fR]=pts
      const axis=world(j['thigh.L']).sub(world(j['thigh.R']));axis.y=0;axis.normalize()
      const side=v=>v.clone().sub(pelvis).dot(axis)
      const leg=Math.min(side(kL),-side(kR)),ankle=Math.min(side(fL),-side(fR))
      const step=prev?pts.map((q,i)=>q.distanceTo(prev.pts[i])):[0,0,0,0,0,0]
      if(prev&&m.time===prev.time){
        frozen++
        if(trigger<0)drift=Math.max(drift,...step)
      }
      if(m.pivotUntil>m.time)rises++
      if(trigger===k)nearAtTrigger=life.stats.nearPeople
      if(hit===k){nearPriorImpact=lastNear;nearImpact=life.stats.nearPeople}
      if(stagger!==null){
        if(firstStagger<0)firstStagger=k
        if(hit<0||k<hit)preHitStaggerFrames++
      }
      if(trigger>=0){
        motion.push({k,leg,ankle,sepK:side(kL)-side(kR),sepF:side(fL)-side(fR),
          lateral:[kL,kR,fL,fR].map(side),theta:Math.atan2(-axis.z,axis.x),
          root:model.root.rotation.y,stop:m.time-m.stopTime,locked:[m.L.locked,m.R.locked],
          step,near:life.stats.nearPeople,kind:pose?.action??'',staggerAt:stagger})
      }
      prev={pts,time:m.time}
      lastNear=life.stats.nearPeople
      if(hit>=0&&k-hit===24)break
      if(trigger>=0&&k-trigger>38)break
    }
  }finally{life.dispose()}
  const frames=hit<0?[]:motion.filter(f=>f.k>=hit)
  const low=frames.length?frames.reduce((best,f)=>f.sepF<best.sepF?f:best):null
  const headFrame=frames.length?frames.reduce((best,f)=>f.step[1]>best.step[1]?f:best):null
  const headIndex=headFrame?motion.indexOf(headFrame):-1
  return {id,r,dir,action,at,variant:p.variant,trigger,hit:hit<0?null:hit-trigger,
    nearPreTrigger,nearAtTrigger,nearPriorImpact,nearImpact,
    firstStagger:firstStagger<0?null:firstStagger-trigger,
    staggerLead:firstStagger<0||hit<0?null:firstStagger-hit,preHitStaggerFrames,
    nonHitStaggerStarts,staggerDropsWhileHit,
    activeFrames,frozen,drift,rises,frames:frames.length,
    leg:minimum(frames,'leg'),ankle:minimum(frames,'ankle'),k:minimum(frames,'sepK'),f:minimum(frames,'sepF'),
    keyframe:low?low.k-hit:null,root:low?.root??null,t:low?.stop??null,y:low?.theta??null,
    x:low?.lateral??null,lock:low?.locked??null,
    impactFoot:frames[0]?.sepF??null,impactKnee:frames[0]?.sepK??null,
    head:maximum(frames,f=>f.step[1]),hi:maximum(frames,f=>f.step[0]),
    headTick:headFrame?headFrame.k-hit:null,headNear:headFrame?.near??null,
    headPriorNear:headIndex>0?motion[headIndex-1].near:null,headKind:headFrame?.kind??null,
    maxF:maximum(frames,f=>Math.max(f.step[4],f.step[5])),
    lag:maximum(frames,f=>Math.acos(Math.cos(f.root-f.theta)))}
}

const key=r=>[r.id,r.r,r.dir,r.action,r.at].join('/')
const rows=[],failures=[]
for(const scenario of cases){
  try{rows.push(replay(scenario))}
  catch(error){failures.push({case:key(scenario),rule:'runtime',message:String(error)});break}
}
let after
try{after=await sourceHash()}catch(error){failures.push({rule:'source-readback',message:String(error)})}
if(!after||after.sha256!==before.sha256)failures.push({rule:'source-changed'})
if(rows.length!==1056)failures.push({rule:'incomplete-matrix',actual:rows.length,expected:1056})
if(new Set(rows.map(key)).size!==rows.length)failures.push({rule:'duplicate-case'})
for(const row of rows){
  const caseId=key(row)
  if(row.trigger<0||row.hit===null||row.frames!==25)failures.push({case:caseId,rule:'hit-or-frames',trigger:row.trigger,hit:row.hit,frames:row.frames})
  if(row.preHitStaggerFrames||row.nonHitStaggerStarts)failures.push({case:caseId,rule:'non-hit-stagger',before:row.preHitStaggerFrames,starts:row.nonHitStaggerStarts})
  if(row.staggerLead!==0||row.staggerDropsWhileHit)failures.push({case:caseId,rule:'hit-stagger-lost',lead:row.staggerLead,drops:row.staggerDropsWhileHit})
  if(row.leg===null||row.ankle===null||row.leg<0||row.ankle<0)failures.push({case:caseId,rule:'leg-side',leg:row.leg,ankle:row.ankle})
  if(row.maxF===null||row.maxF>.13)failures.push({case:caseId,rule:'foot-step-over-13cm',metres:row.maxF})
  if(row.head===null||row.head>.2)failures.push({case:caseId,rule:'head-step-over-20cm',metres:row.head,tick:row.headTick,priorNear:row.headPriorNear,near:row.headNear})
}
const min=field=>minimum(rows.filter(r=>r[field]!==null),field)
const byRule={}
for(const item of failures)byRule[item.rule]=(byRule[item.rule]??0)+1
const replaySHA256=sha(rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
const summary={passed:failures.length===0,count:rows.length,expected:1056,sourceSHA256:before.sha256,
  replaySHA256,toolSHA256,node:process.version,preEventNear:rows.filter(r=>r.nearPreTrigger===1).length,
  preEventFar:rows.filter(r=>r.nearPreTrigger===0).length,
  farToNearAtHit:rows.filter(r=>r.nearPriorImpact===0&&r.nearImpact===1).length,
  minLeg:min('leg'),minAnkle:min('ankle'),maxFoot:maximum(rows.filter(r=>r.maxF!==null),r=>r.maxF),
  maxHead:maximum(rows.filter(r=>r.head!==null),r=>r.head),failures:byRule}
const evidence={schema:'gtamo-resident-matrix-v1',limits:{dt,footStepMetres:.13,headStepMetres:.2,
  ids,ranges,dirs,actions,times,afterHitFrames:25,
  scope:'Node world-space resident bones and StreetLife LOD',
  excludes:['skinned sole vertices','browser and GPU frames','physical phone']},summary,failures,rows}
const file=await open(output,'wx')
try{await file.writeFile(JSON.stringify(evidence)+'\n')}finally{await file.close()}
console.log(JSON.stringify(summary))
if(failures.length)process.exitCode=1
