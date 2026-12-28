// node tools/roma/francisco-receipt.mjs ORIGINAL_TAKE FINAL_TAKE
// Read the two raw captures independently of the gameplay loop and of the
// camera shelter code. Do not use a screen crop as evidence of visibility.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createFrancisco} from '../../src/roma/francisco-viaduct.ts'
import {gradedRoads,makeKernel} from '../../src/world/street.ts'
import {refineAmaralApproach,refineMarineRoads} from '../../src/world/marine-roads.ts'

function capture(dir){
  const file=name=>readFileSync(join(dir,name)),sha=name=>createHash('sha256').update(file(name)).digest('hex')
  const frames=name=>JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries',
    'frame=pts_time','-of','json',join(dir,name)])).frames.map(f=>Number(f.pts_time))
  const r=JSON.parse(file('report.json')),data=JSON.parse(file('trace.json'))
  assert.equal(r.entries,1);assert.equal(r.complete,true);assert.equal(r.physicalDevice,false)
  assert.deepEqual(r.errors,[]);assert.equal(sha('trace.json'),r.hash)
  const webm=readdirSync(dir).filter(n=>n.endsWith('.webm'))
  assert.equal(webm.length,1)
  assert.equal(sha(webm[0]),r.recordings.turn.sourceSha256)
  assert.equal(sha('turn.mp4'),r.recordings.turn.sha256)
  const pts=frames(webm[0])
  assert.deepEqual(frames('turn.mp4'),pts);assert.equal(pts.length,r.frames)
  assert.ok(pts.length>=400&&pts.every((t,k)=>Math.abs(t-k/25)<.0001))
  const shown=data.frames.filter(row=>row[1]!==null)
  assert.equal(shown.length,r.draws)
  assert.equal(new Set(shown.map(row=>row[0])).size,r.distinct)
  assert.ok(shown.every(([step,ms,triangles],k)=>step>=0&&step<988&&triangles>0&&
    (!k||ms>=shown[k-1][1]&&step>=shown[k-1][0])))
  assert.equal(shown.at(-1)[0],987)
  assert.equal(data.steps.length,988)
  assert.ok(data.steps.every((q,k)=>q.level&&q.ground&&q.y===0&&q.speed>=2.4&&q.damage===0&&
    q.offset<.16&&q.end===(k===987)&&(!k||q.distance>data.steps[k-1].distance)))
  assert.deepEqual([...new Set(data.steps.map(q=>q.way))],[206824315,1125564093,192182431])
  assert.ok(Math.abs(data.runMs-988*1000/60)<250)
  assert.equal(r.backend,'WebGL2')
  return {steps:data.steps,summary:{engine:'WebKit',browser:r.browser,renderer:r.backend,runMs:data.runMs,
    presentations:shown.length,distinct:r.distinct,encoded:pts.length,rate:25,physicalDevice:false,
    trace:r.hash,webm:sha(webm[0]),mp4:sha('turn.mp4')}}
}

// Use the actual double-sided rendered triangles with the native raycaster.
// Crop the triangle set once to the swept rectangle containing every ray.
function crossing(mesh,steps){
  const g=mesh.geometry,p=g.attributes.position,ids=[]
  const lo=new Vector3(Infinity,-Infinity,Infinity),hi=new Vector3(-Infinity,Infinity,-Infinity)
  for(const r of steps){
    lo.x=Math.min(lo.x,r.x-6,r.eye[0],r.target[0]);lo.z=Math.min(lo.z,r.z-6,r.eye[2],r.target[2])
    hi.x=Math.max(hi.x,r.x+6,r.eye[0],r.target[0]);hi.z=Math.max(hi.z,r.z+6,r.eye[2],r.target[2])
  }
  for(let k=0;k<g.index.count;k+=3){
    const a=g.index.getX(k),b=g.index.getX(k+1),c=g.index.getX(k+2)
    if(Math.max(p.getX(a),p.getX(b),p.getX(c))<lo.x||Math.min(p.getX(a),p.getX(b),p.getX(c))>hi.x||
       Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<lo.z||Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>hi.z)continue
    ids.push(a,b,c)
  }
  assert.ok(ids.length>0);g.setIndex(ids);g.setDrawRange(0,ids.length)
  mesh.updateMatrixWorld()
  return mesh
}
function inspect(mesh,steps){
  const ray=new Raycaster(),tip=new Vector3(),prev=new Vector3(),hits=[]
  let centre=0,rear=0,full=0,peakStep=0
  const blocked=()=>{
    const dir=ray.ray.direction.subVectors(tip,ray.ray.origin)
    ray.far=dir.length()-.01;dir.normalize()
    hits.length=0;ray.intersectObject(mesh,false,hits)
    return hits.length>0
  }
  for(const [i,q] of steps.entries()){
    ray.ray.origin.fromArray(q.eye)
    if(i)peakStep=Math.max(peakStep,prev.distanceTo(ray.ray.origin))
    prev.copy(ray.ray.origin)
    tip.fromArray(q.target)
    if(blocked())centre++
    const s=Math.sin(q.yaw),c=Math.cos(q.yaw)
    let n=0
    for(const x of [-.91,0,.91])for(const dy of [.57,1.53,2.79]){
      tip.set(q.x+x*c-4.58*s,q.y+dy,q.z-x*s-4.58*c)
      if(blocked())n++
    }
    rear+=n;if(n===9)full++
  }
  return {centre,rear,full,peakStep}
}
assert.equal(process.argv.length,4)
const [before,after]=process.argv.slice(2).map(capture)
const body=({eye,target,safe,...rest})=>rest
assert.deepEqual(before.steps.map(body),after.steps.map(body))
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const roads=refineAmaralApproach(refineMarineRoads(city.roads))
const h=gradedRoads(roads),kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const levels=[]
for(const far of [false,true]){
  const {mesh}=createFrancisco(roads,city.paths,h,kernel,undefined,far)
  try{
    crossing(mesh,before.steps.concat(after.steps))
    const old=inspect(mesh,before.steps),next=inspect(mesh,after.steps)
    assert.deepEqual([old.centre,old.rear,old.full],far?[298,1894,169]:[313,1953,174])
    assert.equal(next.centre+next.rear+next.full,0)
    assert.ok(next.peakStep<.2&&after.steps.every(q=>q.safe))
    levels.push({far,old,next})
  }finally{mesh.geometry.dispose();mesh.material.dispose()}
}
console.log(JSON.stringify({steps:988,identicalPhysics:true,before:before.summary,after:after.summary,levels},null,2))
