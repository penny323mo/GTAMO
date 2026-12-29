// node tools/hero/inspect-blood.mjs RUN-OFF RUN-ON [RUN-ON ...]
// Restrict the pair to a repeated opening. The adaptive later fight may
// take a different route, so never align damage by frame number alone.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join,basename} from 'node:path'
const read=async(file)=>JSON.parse(await readFile(file,'utf8'))
const sha=buffer=>createHash('sha256').update(buffer).digest('hex')

async function inspect(path,enabled){
 const {frames,inputs}=await read(join(path,'trace.json'))
 const report=await read(join(path,'report.json'))
 const movie=report.recordings[report.action]
 const final=frames.at(-1)
 assert.ok(report.complete&&movie.uncut&&report.combat.elapsed>=30)
 assert.equal(sha(await readFile(join(path,report.action+'.mp4'))),movie.sha256)
 assert.ok(inputs.length&&inputs.every(e=>e.trusted))
 const stats=final.blood
 assert.ok(stats&&stats.peak<=96)
 const times=[],wounds=[]
 let hp=100
 for(let i=1;i<frames.length;i++){
  const p=frames[i],a=frames[i-1],b=p.blood,dt=p.ms-a.ms
  assert.ok(b.active===b.air+b.ground+b.attached&&b.active<=96)
  assert.ok(b.hits>=a.blood.hits)
  times.push(dt)
  if(p.hp<hp&&enabled)assert.ok(b.hero>a.blood.hero,'missed player damage at '+p.frame)
  if(b.hits>a.blood.hits){
   const reply=b.hero>a.blood.hero
   if(reply)assert.ok(p.hp<hp,'blocked reply at '+p.frame)
   else assert.ok(p.impact?.damage>0&&b.kind===p.impact.kind,'stale hit at '+p.frame)
   assert.ok(b.air>0&&b.point.every(Number.isFinite))
   wounds.push({frame:p.frame,t:+p.age.toFixed(4),kind:b.kind,receiver:reply?'player':'npc',
    ms:+dt.toFixed(2),active:b.active,point:b.point.map(v=>+v.toFixed(4))})
  }
  hp=p.hp
 }
 const {contacts,changes}=report.combat
 assert.ok(contacts.length>=3)
 assert.equal(stats.npc,enabled?contacts.length:0)
 assert.equal(stats.hero,enabled?changes:0)
 assert.ok(!enabled?!stats.hits&&!stats.peak:wounds.length>0)
 const sorted=times.slice().sort((a,b)=>a-b)
 return {name:basename(path),build:report.build,action:report.action,backend:report.initial.backend,
  enabled,engine:report.engine,phone:report.physicalDevice,recording:movie.sha256,
  frames:frames.length,ms:{first:wounds[0]?.ms??null,p95:+sorted[Math.floor(sorted.length*.95)].toFixed(2),
    worst:+sorted.at(-1).toFixed(2),over100:times.filter(t=>t>100).length},
  controls:inputs.length,healthChanges:changes,contacts:contacts.length,hits:stats.hits,peak:stats.peak,
  opening:contacts.slice(0,3).map(v=>v.slice(0,6)),wounds}
}
const [off,on,...rest]=process.argv.slice(2)
assert.ok(off&&on)
const results=[]
for(const path of [off,on,...rest])results.push(await inspect(path,path!==off))
const [a,b]=results
assert.equal(a.action,'chain')
assert.ok(a.build===b.build&&a.engine===b.engine&&a.backend===b.backend&&a.action===b.action)
assert.deepEqual(a.opening,b.opening)
console.log(JSON.stringify({paired:'opening three strikes only',results},null,2))
