// node tools/hero/street-tree-receipt.mjs PATH_TO_STREET_TAKE
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'
import {createFurnishings} from '../../src/roma/furnish.ts'

const folder=process.argv[2]
assert.ok(folder&&process.argv.length===3)
const parse=async file=>JSON.parse(await readFile(join(folder,file)))
const report=await parse('report.json')
const raw=await readFile(join(folder,'trace.json'))
assert.equal(createHash('sha256').update(raw).digest('hex'),report.trace)
assert.ok(report.complete&&report.visits===1&&report.frameGaps===0&&report.untrusted===0)
const step=name=>report.steps.find(s=>s.label===name).frame
const a=step('sprint'),b=step('kerb')
assert.ok(b>a+90&&b<step('call'))
const frames=JSON.parse(raw).frames.filter(d=>d.frame>=a&&d.frame<=b)
assert.equal(frames.length,b-a+1)
assert.ok(frames[0].z< -10&&frames.at(-1).z> -4.6)
const city=JSON.parse(gunzipSync(await readFile(new URL('../../public/macao.json.gz',import.meta.url))))
const group=createFurnishings(city.buildings),bark=group.children.filter(o=>o.name.startsWith('roma:bark:'))
const tree=group.getObjectByName('roma:bark:2')
assert.ok(tree?.isInstancedMesh)
const eye=new Vector3(),target=new Vector3(),prior=new Vector3(),ray=new Raycaster()
let rays=0,hits=0,hidden=0,first,last,peak=0,short=Infinity,unsafe=0
try{
  for(const [i,frame] of frames.entries()){
    const {x,y,z,look,frame:n,camera}=frame
    if(!frame.safeCamera)unsafe++
    eye.fromArray(camera)
    if(i)peak=Math.max(peak,eye.distanceTo(prior))
    prior.copy(eye)
    short=Math.min(short,eye.distanceTo(target.fromArray(frame.target)))
    group.update(eye,0,0);group.updateMatrixWorld(true)
    assert.ok(tree.visible&&tree.material.opacity===1)
    let count=0
    for(const lateral of [-.19,0,.19])for(const height of [.10,.45,.86,1.21,1.60,1.78]){
      target.set(x,y+height*look.height/179,z+lateral).sub(eye)
      ray.near=.055;ray.far=target.length();ray.set(eye,target.normalize())
      const hit=ray.intersectObjects(bark,false)[0]
      if(hit){
        count++;hits++
        first??={frame:n,object:hit.object.name,instance:hit.instanceId,distance:hit.distance}
        last=n
      }
      rays++
    }
    if(count===18)hidden++
  }
}finally{group.dispose()}
console.log(JSON.stringify({build:report.build,engine:report.engine,trace:report.trace,
  start:a,end:b,rendered:frames.length,rays,hits,hidden,first,last,peak,short,unsafe}))
assert.equal(hits,0)
assert.equal(unsafe,0)
assert.ok(peak<.23)
