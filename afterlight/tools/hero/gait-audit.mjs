// node tools/hero/gait-audit.mjs <new-label> [--strict] [--render]
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {Texture} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../../src/actors/lead.ts'
import {baseLook} from '../../src/actors/appearance.ts'
import {prepare,viewNames} from './gait-probe.mjs'

const label=process.argv[2]
assert.match(label||'',/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label
await mkdir('evidence/hero',{recursive:true})
await mkdir(dir)
const hashes={}
async function bytes(path){
 const b=await readFile(path)
 hashes[path]=createHash('sha256').update(b).digest('hex')
 return b
}
for(const n of ['appearance','body','lead','sculpt','humanoid','locomotion','person','jump','jump-keys','travel','travel-keys','recorded-stride','stride-keys'])await bytes('src/actors/'+n+'.ts')
await bytes('src/render/chase.ts')
const loader=new GLTFLoader()
loader.register(()=>({name:'skipTextureDecode',loadTexture:()=>Promise.resolve(new Texture())}))
async function load(name){
 const b=await bytes('public/assets/'+name+'.glb')
 return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const [model,cuts]=await Promise.all([load('long'),load('cuts')])
const rig=fitLead(model.scene,cuts.scenes,baseLook)
assert.equal(rig.jointCount,52)
assert.equal(rig.partCount,21)
const probe=prepare(rig)
const report={label,hashes,look:baseLook,info:probe.info,conditions:{physicalDevice:false,viewport:[844,390],fov:56,pitch:.087,views:viewNames},
 samples:0,results:[],failures:[]}
const readout=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]))
const top=(arr,key)=>arr.reduce((a,b)=>a[key]>=b[key]?a:b)
for(const hz of [30,60,120])for(const action of ['walk','run']){
 const rows=probe.sample(action,hz)
 report.samples+=rows.length
 const key=action+'-'+hz
 for(const leg of probe.info){
  const side=leg.side,lim=leg.shoeWidth/8,snap=leg.femur*.04
  const measurements=[]
  for(let i=0;i<rows.length;i++){
   const row=rows[i],x=row[side],z=x.mm.knee[2]
   const prev=rows[i-1]?.[side].mm.knee[2],next=rows[i+1]?.[side].mm.knee[2]
   const delta=prev==null||next==null?null:Math.round((next-2*z+prev)*1000)/1000
   x.kneeStepDeltaMm=delta
   x.flags=[]
   if(x.planted&&x.toeInMm>lim)x.flags.push('toe-in')
   if(hz===120&&Math.abs(delta)>snap)x.flags.push('knee-snap')
   if(x.driftMm>=6)x.flags.push('slip')
   measurements.push({...x,i:row.i,delta:Math.abs(delta)})
  }
  const support=measurements.filter(r=>r.planted),swing=measurements.filter(r=>!r.planted)
  assert.ok(support.length>hz*.3&&swing.length>hz*.4)
  const toe=top(support,'toeInMm'),knee=top(measurements,'delta')
  const counts=Object.fromEntries(['toe-in','knee-snap','slip'].map(flag=>[flag,measurements.filter(r=>r.flags.includes(flag)).length]))
  const result={key,side,frames:rows.length,support:support.length,limitsMm:{toe:lim,knee:hz===120?snap:null},counts,
   worstToe:readout(toe,['i','phase','toeInMm','ankleInMm','toeOutDeg']),worstKnee:readout(knee,['i','phase','kneeStepDeltaMm','kneeFlexDeg','reachSlackMm']),
   toeOutRange:[Math.min(...measurements.map(x=>x.toeOutDeg)),Math.max(...measurements.map(x=>x.toeOutDeg))],drift:top(support,'driftMm').driftMm,
   projected:Object.fromEntries(viewNames.map(v=>[v,{raw:toe.projection[v].rawPx,lateral:toe.projection[v].lateralPx}]))}
  report.results.push(result)
  for(const [type,count] of Object.entries(counts))if(count)report.failures.push({key,side,type,count})
  console.log(key,side,JSON.stringify(counts),JSON.stringify(result.worstToe),JSON.stringify(result.worstKnee))
 }
 await writeFile(dir+'/'+key+'.json',JSON.stringify(rows)+'\n')
}
rig.dispose()
report.verdict=report.failures.length?'NEEDS_FIX':'METRICS_PASS_REVIEW_IMAGES'
await writeFile(dir+'/gait.json',JSON.stringify(report,null,2)+'\n')
console.log(report.verdict,report.samples,'frames',JSON.stringify(report.info))
await (await import('./gait-table.mjs')).table(dir)
if(process.argv.includes('--render'))await (await import('./gait-capture.mjs')).render(dir)
if(process.argv.includes('--strict')&&report.failures.length)process.exitCode=1
