// Offline geometry verification, outside the normal test target.
// Run from afterlight with Node 24+. stdout is one JSON receipt.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Walker} from '../../src/sim/walk.ts'
import assert from 'node:assert/strict'
import {Box3,Ray,Triangle,Vector3} from 'three'
import {actor} from '../../tests/height-fixture.mjs'
import {baseLook} from '../../src/actors/appearance.ts'
import {tailor} from '../../src/actors/body.ts'
import {createPerson} from '../../src/actors/person.ts'
import {createEncounterPose} from '../../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../../src/actors/npc-impact.ts'
import {createEncounters} from '../../src/life/encounters.ts'
import {strikeProbe} from '../../src/actors/strike-probe.ts'

// Test every triangle of both skinned receiver layers, including sleeve seams.
// A vertex gap alone can miss an edge crossing a triangle.
function testFist(mesh){
 const idx=mesh.geometry.index.array,ids=mesh.geometry.attributes.skinIndex
 const point=(m,i)=>m.getVertexPosition(i,new Vector3()).applyMatrix4(m.matrixWorld)
 const vertices=[],box=new Box3(),triangles=[]
 for(let i=0;i<ids.count;i++)if(/^(hand|grip)\.R$/.test(mesh.skeleton.bones[ids.getX(i)].name)){
  vertices[i]=point(mesh,i);box.expandByPoint(vertices[i])
 }
 for(let i=0;i<idx.length;i+=3){
  const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]]
  if(a&&b&&c)triangles.push({bounds:new Box3().setFromPoints([a,b,c]),face:new Triangle(a,b,c)})
 }
 assert.ok(triangles.length>100)
 const ray=new Ray(),hit=new Vector3(),tip=new Vector3(),fist=vertices.filter(Boolean)
 const near=box.clone().expandByScalar(.12)
 function cuts(p,q,f){
  ray.origin.copy(p);ray.direction.subVectors(q,p)
  const length=ray.direction.lengthSq()
  if(length<1e-12)return false
  ray.direction.normalize()
  return ray.intersectTriangle(f.a,f.b,f.c,false,hit)&&p.distanceToSquared(hit)<=length
 }
 const crosses=(t,f)=>cuts(t.a,t.b,f)||cuts(t.b,t.c,f)||cuts(t.c,t.a,f)
 return receiver=>{
  const g=receiver.geometry,index=g.index.array,bound=new Box3(),surface=new Triangle()
  const points=Array.from({length:g.attributes.position.count},(_,i)=>point(receiver,i))
  let count=0,gap=Infinity
  for(let i=0;i<index.length;i+=3){
   const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]]
   if(!bound.setFromPoints([a,b,c]).intersectsBox(near))continue
   surface.set(a,b,c)
   for(const v of fist)if(bound.distanceToPoint(v)<gap)
    gap=Math.min(gap,v.distanceTo(surface.closestPointToPoint(v,tip)))
   if(!bound.intersectsBox(box))continue
   for(const {face,bounds} of triangles)
    if(bounds.intersectsBox(bound)&&(crosses(face,surface)||crosses(surface,face)))count++
  }
  return {count,gap}
 }
}

const looks=[
 baseLook,
 {...baseLook,height:155,build:-76,shoulders:-42,muscle:14},
 {...baseLook,height:198,build:84,shoulders:43,muscle:38},
 {...baseLook,height:155,build:100,shoulders:100,muscle:100},
 {...baseLook,height:198,build:-100,shoulders:-100,muscle:0}
]
const moves=[
 {start:240,forward:.55},{start:240,forward:1},{start:240,right:1},
 {start:240,right:-1},{start:240,forward:-.45},{start:238,forward:1,run:true}
]
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const file=key=>sha(readFileSync(new URL('../../'+key,import.meta.url)))
// Explicit inputs so unrelated map, UI and documentation changes don't
// invalidate the same skeleton calculation. Report the driver separately.
const actors=`appearance body bodyhook-keys boxing-keys boxing-player defence-keys defence-take
 driver-exit encounter-pose-carry encounter-pose-ik encounter-pose gait-reference humanoid
 jump-keys jump kick-contact kick-keys kick-take locomotion mesh mounts npc-extremities
 npc-face npc-hair npc-impact npc-near npc-palette npc-shell npc-tones person pool
 punch-keys punch-take reaction-keys reaction-take recorded-stride reply-contact reply-take
 seat-motion stride-keys strike-motion strike-probe throw-response travel-animations
 travel-keys travel-run travel tread-contact`.split(/\s+/)
const files=[...actors.map(k=>'src/actors/'+k+'.ts'),'src/life/duel-turns.ts',
 'src/life/encounters-pose.ts','src/life/encounters.ts','src/sim/walk.ts','src/world/types.ts',
 'tests/height-fixture.mjs','public/assets/long.glb','package-lock.json'].sort()
const source=Object.fromEntries(files.map(name=>[name,file(name)]))
const receipt={sourceSHA256:sha(JSON.stringify(source)),toolSHA256:file('tools/hero/dodge-sweep.mjs')}

function replay(k,variant,hz,route){
 const move=moves[route],look=looks[k],dt=1/hz
 const {rig:a,root}=actor(look.height/100),b=createPerson({variant,lod:'high'})
 // SkeletonUtils.clone shares geometry. Never let one fit change the next case.
 root.traverse(o=>{if(o.isSkinnedMesh)o.geometry=o.geometry.clone()})
 tailor(root).fit(look)
 const hero=createEncounterPose(a),npc=createNpcEncounterPose(b)
 const g=createEncounters({physics:{sight:()=>100},kickScale:()=>root.scale.y})
 const p=move?new Walker({move:(_,delta)=>delta},0,.88):{x:0,y:0,z:.88,speed:0,action:'idle'}
 const n={x:0,y:0,z:2.32,yaw:Math.PI,id:1181122989,variant,visible:true}
 p.yaw=0;root.position.z=p.z;b.root.position.z=n.z
 const min=[null,null],capped=[0,0],crossings=[]
 let probes=0,active=0
 try{
  for(let frame=0;frame<186*hz/60;frame++){
   const i=92+Math.floor((frame+1)*60/hz)-1
   const keys={kick:i>=103&&i<105,guard:i>=149&&i<184,dodge:i>=245&&i<247}
   if(move){
    // Match StreetPlay.input -> Walker.step -> encounter tick. Turning the
    // base walk before the overlay can produce false fingertip collisions.
    keys.yaw=Math.atan2(n.x-p.x,n.z-p.z)
    p.step(i>=move.start&&i<=245&&!g.hud.locked?move:{},dt)
    root.position.set(p.x,p.y,p.z)
   }
   g.step(dt,p,[n],keys)
   const cmd=g.playerPose,reply=g.npcPose(n.id),time=(i+61)/60
   root.rotation.y=move?p.yaw:g.turns.hero??p.yaw
   b.root.rotation.y=g.turns.other(n)??n.yaw
   a.pose({time,speed:p.speed,action:p.action})
   b.pose({time:time+n.id%223*.042,speed:0,action:'idle'})
   if(move)root.rotation.y=g.turns.hero??cmd?.yaw??p.yaw
   hero.apply(dt,cmd);npc.apply(dt,reply)
   if(cmd?.action!=='dodge'||reply?.action!=='strike')continue
   root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   const check=testFist(b.joints.pelvis.parent),expected=[]
   for(const name of ['Polo','BodySkin']){
    const {count,gap}=check(root.getObjectByName(name))
    expected.push(gap)
    if(count)crossings.push([i,name,count])
   }
   probes++
   if(reply.stage!=='active')continue
   if(move)assert.equal(reply.contact?.ready,true,'resident lost aim')
   const {reply:surface}=strikeProbe(a,b,cmd,reply)
   const actual=[surface.gap,surface.skin?.gap]
   for(let j=0;j<2;j++){
    const gap=actual[j]
    // The probe intentionally reports null beyond 12 cm. Keep that separate
    // from a measured distance. The face intersection check always runs.
    if(move&&gap===null&&expected[j]>.12){capped[j]++;continue}
    assert.ok(Number.isFinite(gap)&&Math.abs(expected[j]-gap)<1e-7,'incomplete receiver probe')
    assert.ok(gap>.01,'less than or equal to 10 mm of clearance')
    min[j]=Math.min(min[j]??Infinity,gap)
   }
   active++
  }
  assert.deepEqual(crossings,[],'intersecting face pairs '+JSON.stringify(crossings))
  assert.equal(g.hud.hp,100)
  assert.ok(probes>=6&&active>=3,'missing dodge or incoming punch')
  return [k,variant,move?route:hz,...min.map(n=>n===null?null:Number((1000*n).toFixed(3))),...capped]
 }finally{a.dispose();b.dispose()}
}

function sweep(moving,sample){
 const rows=[]
 function run(k,v,choice){
  try{rows.push(moving?replay(k,v,60,choice):replay(k,v,choice))}
  catch(error){throw new Error(JSON.stringify({moving,k,v,choice}),{cause:error})}
 }
 if(sample){
  if(moving)run(4,5,5)
  else run(3,4,30)
 }else{
  for(const k of looks.keys())for(let variant=0;variant<8;variant++)
   for(const choice of moving?moves.keys():[30,60,120])run(k,variant,choice)
 }
 assert.equal(rows.length,sample?1:moving?240:120)
 return {cases:rows.length,rowsSHA256:sha(JSON.stringify(rows)),rows}
}

const [mode='--all',extra]=process.argv.slice(2)
assert.ok(extra===undefined&&['--all','--stationary','--moving','--sample','--sources','--compare'].includes(mode),
 'Choose one of --all, --stationary, --moving, --sample, --compare or --sources')
if(mode==='--sources')receipt.source=source
else{
 const baseline=mode==='--compare'?
  JSON.parse(readFileSync(new URL('../../design/hero/dodge-sweep.json',import.meta.url),'utf8')):undefined
 if(baseline)assert.equal(receipt.sourceSHA256,baseline.sourceSHA256,'inputs differ from the recorded sweep')
 if(mode!=='--moving')receipt.stationary=sweep(false,mode==='--sample')
 if(mode!=='--stationary')receipt.moving=sweep(true,mode==='--sample')
 for(const path of files)assert.equal(file(path),source[path],path+' changed during replay')
 if(baseline)for(const name of ['stationary','moving'])assert.deepEqual(receipt[name],baseline[name],name)
}
console.log(JSON.stringify({mode,...receipt}))
