import {createParked} from '../src/roma/parked.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {Vector3} from 'three'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const label=process.argv[2]||'parking-bench'
assert.match(label,/^[a-z0-9-]+$/)
mkdirSync('evidence',{recursive:true})
const fields={}
function summary(all){
 const start=performance.now(),root=createParked(all),created=performance.now()-start
 const fixed=new Set(),samples=[],counts=[]
 let bytes=0,batches=0
 root.traverse(m=>{
   if(m.isMesh){
     batches++
     for(const t of [m.instanceMatrix,m.instanceColor,m.geometry.index,...Object.values(m.geometry.attributes)]){
       if(!t||fixed.has(t))continue
       bytes+=t.array.byteLength
       fixed.add(t)
     }
   }
 })
 const pos=new Vector3()
 for(let i=0;i<=12000;i++){
  const t=i/12000
  pos.set(t*133,1.68,-1.5+Math.sin(t*Math.PI*5.1)*3)
  const begin=performance.now();root.update(pos,t,t)
  samples.push(1000*(performance.now()-begin))
  if(i%20===0){
   let triangles=0,draws=0,casters=0
   root.traverseVisible(o=>{if(o.isMesh){draws++;triangles+=o.count*o.geometry.index.count/3;if(o.castShadow)casters++}})
   counts.push({x:pos.x,z:pos.z,triangles,draws,casters})
  }
 }
 const worst=counts.slice().sort((a,b)=>b.triangles-a.triangles)[0]
 samples.sort((a,b)=>a-b)
 const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)]
 const report={vehicles:all.length,totalBatches:batches,createdMs:+created.toFixed(2),
   uniqueBufferBytes:bytes,medianTris:median(counts.map(v=>v.triangles)),
   worst,peakDraws:Math.max(...counts.map(v=>v.draws)),updatesUs:{median:median(samples),p99:samples[Math.floor(.99*samples.length)],max:samples.at(-1)}}
 console.log(report)
 root.dispose()
 return report
}
fields.roma=summary(romaParking(romaCurb))
fields.dense=summary(Array.from({length:60},(_,i)=>({kind:['car','van','scooter'][i%3],seed:i+400,x:(i%10)*3,z:(i/10|0)*6,yaw:0})))
writeFileSync('evidence/'+label+'.json',JSON.stringify(fields,null,2)+'\n')
