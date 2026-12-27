// node tools/hero/compare-views.mjs BEFORE AFTER NEW_REPORT
// Unmodified browser images. Counts include time-dependent cars, residents and sun.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const [a,b,out]=process.argv.slice(2)
const sha=x=>createHash('sha256').update(x).digest('hex')
const json=async dir=>JSON.parse(await readFile(join(dir,'report.json')))
const old=await json(a),next=await json(b)
assert.ok(old.complete&&next.complete&&old.script===next.script)
assert.equal(next.comparedWith,old.build)
const report={before:old.build,after:next.build,script:next.script,
  physicalDevice:false,engine:next.engine,views:[],pixelsIncludeLiveMotion:true}
for(const label of ['junction','hotel','avenue','housing']){
 const p=old.screenshots[label],q=next.screenshots[label]
 const read=async(dir,photo)=>{
   const buf=await readFile(join(dir,label+'.png'))
   assert.equal(sha(buf),photo.sha256)
   return PNG.sync.read(buf)
 }
 const r=await read(a,p),s=await read(b,q)
 assert.equal(r.width,s.width);assert.equal(r.height,s.height)
 const pixels=r.width*r.height
 let sum=0,moving=0
 for(let i=0;i<r.data.length;i+=4){
   let delta=0
   for(let j=0;j<3;j++)delta+=Math.abs(r.data[i+j]-s.data[i+j])
   if(delta>72)moving++
   sum+=delta
 }
 const before=p.before,after=q.before
 assert.ok(before.backend===after.backend&&Math.abs(q.bearing-p.bearing)<.4)
 const point={label,seconds:[before.age,after.age],images:[p.sha256,q.sha256],triangles:[before.triangles,after.triangles],draws:[before.draws,after.draws],
   backend:after.backend,meanAbsoluteByteError:sum/pixels/3,over24Fraction:moving/pixels}
 report.views.push(point)
 console.log(label,before.triangles-after.triangles,before.draws-after.draws,point.meanAbsoluteByteError.toFixed(2),point.over24Fraction.toFixed(4))
}
await writeFile(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
