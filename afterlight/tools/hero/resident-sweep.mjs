// Full Rua de Roma sweep, intentionally separate from the short test target.
// node tools/hero/resident-sweep.mjs NEW_OUTPUT_UNDER_TMPDIR
import assert from 'node:assert/strict'
import {realpath,readFile,writeFile} from 'node:fs/promises'
import {join,basename,dirname,resolve,relative,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
import {Vector3} from 'three'
import {replayThrow} from '../../tests/resident-impact-run.mjs'
import {residentTread} from '../../tests/resident-tread.mjs'

const output=resolve(process.argv[2]),path=join(await realpath(dirname(output)),basename(output))
const where=relative(await realpath(process.env.TMPDIR),path)
assert.ok(where&&!isAbsolute(where)&&!where.startsWith('..'))
const files=['src/life/street-life.ts','src/actors/npc-pivot.ts','src/actors/locomotion.ts','tests/resident-impact-run.mjs',
 'tests/resident-tread.mjs','tools/hero/resident-sweep.mjs','public/macao.json.gz','public/ribbon.wasm']
const sha=b=>createHash('sha256').update(b).digest('hex')
const source=Object.fromEntries(await Promise.all(files.map(async name=>[name,sha(await readFile(name))])))
// Observed impacts before altering the gait. Release one can every three
// simulation ticks, in a fresh game each time. The route is never teleported.
const times=[454,457,461,464,467,471,474,478,481,484,488,491,495,498,501,505,508,512,515,519,
 522,525,529,532,536,539,543,546,549,553,556,560,563,567,570,573,577,580,584,587,
 591,594,598,601,604,608,611,615,618,622,625,629,632,636,639,643,646,649,653]
const results=[]
function block(){
 return {frames:0,plants:0,unsupported:0,slip:0,near:0,knee:1,ankle:1,span:1,ankleStep:0}
}
for(const hz of [30,60])for(const [i,hitAt] of times.entries()){
 const throwAt=404+3*i,hit=block(),resume=block(),route=[]
 let read
 const stamp=replayThrow({throwAt,hz,hitAt,tail:54},(npc,n,tick,response)=>{
  read??=residentTread(npc)
  const both=read(n.y)
  assert.ok(both.every(f=>!f.changed),'Rua de Roma requires a continuous tread sample')
  if(tick<hitAt)return
  const b=tick<hitAt+17?hit:resume
  if(b===hit)assert.equal(response?.action,'hit')
  route.push([tick,n.id,n.x,n.y,n.z,n.yaw,n.speed,n.action,response?.action])
  const point=k=>npc.joints[k].getWorldPosition(new Vector3())
  const hip=point('pelvis'),axis=point('thigh.L').sub(point('thigh.R'))
  axis.y=0;axis.normalize()
  const side=k=>point(k).sub(hip).dot(axis)
  b.knee=Math.min(b.knee,side('knee.L'),-side('knee.R'))
  b.ankle=Math.min(b.ankle,side('foot.L'),-side('foot.R'))
  b.span=Math.min(b.span,side('foot.L')-side('foot.R'))
  b.frames++
  if(both.every(f=>f.air))b.unsupported++
  for(const f of both){
   if(f.locked){b.plants++;b.slip=Math.max(b.slip,f.slip)}
   b.near=Math.max(b.near,f.slip)
   b.ankleStep=Math.max(b.ankleStep,f.travel)
  }
 })
 results.push({throwAt,hz,hitAt,stamp,route:sha(JSON.stringify(route)),hit,resume})
 if(i%15===14)console.log(hz,results.length)
}
assert.equal(results.length,118)
for(const name of files)assert.equal(sha(await readFile(name)),source[name],name+' changed during playback')
const problems=results.filter(r=>r.stamp.hit!==r.hitAt||r.stamp.thrown!==1||
 r.hit.frames!==(r.hz===60?17:8+r.hitAt%2)||r.resume.frames!==(r.hz===60?38:19)||r.hit.span<=.08||
 [r.hit,r.resume].some(b=>b.unsupported||!b.plants||b.knee<=0||b.ankle<=0||b.slip>=.001||b.near*r.hz>=.9))
const check={passed:results.length-problems.length,failed:problems.map(r=>[r.hz,r.throwAt])}
await writeFile(path,JSON.stringify({source,check,physicalDevice:false,results})+'\n',{flag:'wx'})
console.log(check.passed,'/',results.length)
assert.equal(problems.length,0,'Examine the saved receipt for the failing throws')
