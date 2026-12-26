// node tools/hero/strain.mjs [output.json] [--phases=8] [--strict]
// CPU only, native game geometry and pose solver. No browser, textures or model rebuild.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {Box3,Ray,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../../src/actors/lead.ts'
import {baseLook} from '../../src/actors/appearance.ts'

const {values,positionals}=parseArgs({allowPositionals:true,options:{phases:{type:'string',default:'8'},strict:{type:'boolean'}}})
const n=Number(values.phases),output=positionals[0]
assert.ok(Number.isInteger(n)&&n>=1&&n<=96&&positionals.length<=1)
const root=new URL('../../',import.meta.url),hashes={}
function bytes(name){
  const data=readFileSync(new URL(name,root))
  hashes[name]=createHash('sha256').update(data).digest('hex')
  return data
}
for(const name of ['appearance','body','sculpt','lead','humanoid','locomotion','person'])bytes('src/actors/'+name+'.ts')
const loader=new GLTFLoader()
loader.register(()=>({name:'skipTextureDecode',loadTexture:()=>Promise.resolve(new Texture())}))
async function load(name){
  const b=bytes('public/assets/'+name+'.glb')
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const V=()=>new Vector3(),round=x=>Math.round(x*1000)/1000
const neutral={...baseLook,height:179,build:0,shoulders:0,muscle:0}
const [model,cuts]=await Promise.all([load('long'),load('cuts')])
const rig=fitLead(model.scene,cuts.scenes,neutral)
const get=name=>rig.root.getObjectByName(name)
function pose(action,phase){
  rig.reset()
  if(action!=='bind')rig.pose({action,time:1.3,phase,speed:action==='run'?5.4:action==='walk'?2.2:0})
  rig.root.updateMatrixWorld(true)
}
const phases=(action,extra)=>[...new Set([...Array.from({length:n},(_,i)=>i/n),extra])].map(f=>[action,f])
const poses=[['bind',0],['idle',0],...phases('walk',.8125),...phases('run',.28125)]
const regions=[]
function zone(name,x,y){
  x=Math.abs(x)
  if(name==='Polo')return y<1.09?'hem':y<1.15||x<.12?'chest':x<.204?'shoulder':x<.272?'sleeve':'cuff'
  if(name==='BodySkin')return x<.19?'neck':x<.32?'upperArm':x<.389?'elbow':x<.453?'forearm':x<.51?'wrist':'hand'
  if(name==='CourierCanvas')return x>.40?'watch':'satchel'
  if(name==='Trousers')return y>.69?'hips':'leg'
  return 'face'
}
// Fixed region membership in the neutral bind mesh. Compare each triangle to
// itself at the same pose, excluding initial triangle areas smaller than 0.25 mm².
function layer(name){
  const mesh=get(name),g=mesh.geometry,idx=g.index.array,attr=g.attributes.position
  const points=Array.from({length:attr.count},(_,i)=>V().fromBufferAttribute(attr,i)),faces=[]
  for(let i=0;i<idx.length;i+=3){
    const a=points[idx[i]],b=points[idx[i+1]],c=points[idx[i+2]]
    const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3,z=(a.z+b.z+c.z)/3
    const key=zone(name,x,y)
    if(!regions.includes(key))regions.push(key)
    faces.push({a,b,c,i:i/3,x,y,z,key,legacy:name==='Polo'&&Math.abs(x)>=.12&&Math.abs(x)<=.37&&y>=1.15&&y<=1.495})
  }
  function update(bind){
    for(let i=0;i<points.length;i++){
      if(bind)points[i].fromBufferAttribute(attr,i)
      else mesh.getVertexPosition(i,points[i]).applyMatrix4(mesh.matrixWorld)
    }
  }
  return {name,faces,update}
}
const layers=['Polo','BodySkin','Skin','CourierCanvas','Trousers'].map(layer)
const [shirt,body]=layers,axis=['x','y','z']
const u=V(),v=V(),cross=V(),ray=new Ray(),point=V()
function normal(f){
  return cross.crossVectors(u.subVectors(f.b,f.a),v.subVectors(f.c,f.a))
}
function reference(layer){
  const data=new Float64Array(layer.faces.length*3)
  for(const f of layer.faces){
    const q=normal(f)
    if(q.length()>=.0000005)q.toArray(data,f.i*3)
  }
  return data
}
function compare(layer,ref,counts){
  for(const f of layer.faces){
    const k=f.i*3,x=ref[k],y=ref[k+1],z=ref[k+2]
    if(!(x||y||z))continue
    const c=counts[f.key],q=normal(f)
    const flipped=q.x*x+q.y*y+q.z*z<0
    c.total++
    if(flipped){
      c.reversed++
      c.mm2+=Math.hypot(x,y,z)*5e5
      c.example??=f.i
    }
    if(q.lengthSq()<1e-22)c.collapsed++
    if(f.legacy){
      const band=counts.poloBand
      band.total++
      if(flipped){band.reversed++;band.mm2+=Math.hypot(x,y,z)*5e5;band.example??=f.i}
      if(q.lengthSq()<1e-22)band.collapsed++
    }
  }
}
// Build topology once and refit the boxes after each pose. Never drop a face
// for the contact or radial probes, including faces under the area threshold.
function tree(faces,depth=0){
  const box=new Box3(),node={box,lo:box.min,hi:box.max}
  if(faces.length<=8)return {...node,faces}
  const k=axis[depth%3],mid=faces.length>>>1
  faces.sort((a,b)=>a[k]-b[k])
  node.l=tree(faces.slice(0,mid),depth+1);node.r=tree(faces.slice(mid),depth+1)
  return node
}
const coat=tree([...shirt.faces]),skin=tree([...body.faces])
function refit(t){
  if(t.faces){
    t.lo.setScalar(Infinity);t.hi.setScalar(-Infinity)
    for(const f of t.faces){
      t.lo.min(f.a).min(f.b).min(f.c);t.hi.max(f.a).max(f.b).max(f.c)
    }
  }else{
    refit(t.l);refit(t.r)
    t.lo.copy(t.l.lo).min(t.r.lo);t.hi.copy(t.l.hi).max(t.r.hi)
  }
}
function edge(a,b,t){
  ray.origin.copy(a)
  const len=ray.direction.subVectors(b,a).length()
  if(len<1e-9)return false
  ray.direction.multiplyScalar(1/len)
  if(!ray.intersectTriangle(t.a,t.b,t.c,false,point))return false
  const d=point.distanceTo(a)
  return d>1e-7&&d<len-1e-7
}
function contacts(node,f,lo,hi,result){
  if(node.lo.x>hi.x||node.hi.x<lo.x||node.lo.y>hi.y||node.hi.y<lo.y||node.lo.z>hi.z||node.hi.z<lo.z)return
  if(!node.faces){contacts(node.l,f,lo,hi,result);contacts(node.r,f,lo,hi,result);return}
  for(const t of node.faces){
    if(edge(f.a,f.b,t)||edge(f.b,f.c,t)||edge(f.c,f.a,t)||edge(t.a,t.b,f)||edge(t.b,t.c,f)||edge(t.c,t.a,f)){
      const q=result[f.key]??={pairs:0,example:{skin:f.i,polo:t.i,poloRegion:t.key,mm:point.toArray().map(x=>Math.round(x*1000))}}
      q.pairs++
    }
  }
}
function probe(){
  const result={}
  for(const f of body.faces)contacts(coat,f,u.copy(f.a).min(f.b).min(f.c),v.copy(f.a).max(f.b).max(f.c),result)
  return result
}
// Positive radial ease means the nearest shirt surface lies outside the skin.
// Missing sectors remain explicit where the original skin was cut away.
function radial(node,best=.13){
  if(!ray.intersectsBox(node.box))return best
  if(!node.faces)return radial(node.r,radial(node.l,best))
  for(const t of node.faces){
    if(ray.intersectTriangle(t.a,t.b,t.c,false,point))best=Math.min(best,point.distanceTo(ray.origin))
  }
  return best
}
function cuff(side){
  const a=get(side+'Arm').getWorldPosition(V()),b=get(side+'ForeArm').getWorldPosition(V())
  const normal=V().subVectors(b,a).normalize(),right=V().crossVectors(normal,V().set(0,0,1)).normalize(),up=V().crossVectors(right,normal)
  ray.origin.copy(a).lerp(b,.60)
  let missing=0
  const gaps=[]
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12
    ray.direction.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
    const inner=radial(skin),outer=radial(coat)
    if(inner>=.13||outer>=.13){missing++;continue}
    gaps.push((outer-inner)*1000)
  }
  gaps.sort((a,b)=>a-b)
  return {side,missing,negative:gaps.filter(n=>n<0).length,min:gaps.length?round(gaps[0]):null,
    median:gaps.length?round(gaps[gaps.length>>1]):null,max:gaps.length?round(gaps.at(-1)):null}
}
const refs=poses.map(([action,phase])=>{
  pose(action,phase)
  return layers.map(l=>{l.update(action==='bind');return reference(l)})
})
function evaluate(build,shoulders,muscle){
  rig.dress({...neutral,build,shoulders,muscle})
  const rollup={},frames=[]
  for(const [i,[action,phase]] of poses.entries()){
    const bind=action==='bind'
    pose(action,phase)
    const counts=Object.fromEntries([...regions,'poloBand'].map(k=>[k,{total:0,reversed:0,collapsed:0,mm2:0}]))
    for(const [j,l] of layers.entries()){l.update(bind);compare(l,refs[i][j],counts)}
    for(const [k,c] of Object.entries(counts)){
      c.mm2=round(c.mm2)
      const stat=rollup[k]??={}
      const key=bind?'bind':'posed'
      const maxCollapsed=Math.max(stat[key]?.maxCollapsed??0,c.collapsed)
      if(!stat[key]||stat[key].reversed<c.reversed)stat[key]={action,phase,...c}
      stat[key].maxCollapsed=maxCollapsed
    }
    if(bind)continue
    refit(coat);refit(skin)
    frames.push({action,phase,contacts:probe(),cuffs:[cuff('Left'),cuff('Right')]})
  }
  const gaps=frames.flatMap(f=>f.cuffs),mins=gaps.flatMap(g=>g.min===null?[]:[g.min])
  const counts=frames.filter(f=>Object.keys(f.contacts).length>0)
  const arm=frames.filter(f=>Object.keys(f.contacts).some(k=>k!=='neck'))
  const neck=frames.filter(f=>f.contacts.neck)
  const hand=frames.filter(f=>f.contacts.hand||f.contacts.wrist)
  return {build,shoulders,muscle,bind:rollup.poloBand.bind.reversed,posed:rollup.poloBand.posed.reversed,
    contacts:counts.length,neck:neck.length,arm:arm.length,handOrWrist:hand.length,poses:frames.length,minimumMm:mins.length?Math.min(...mins):null,
    missing:gaps.reduce((a,g)=>a+g.missing,0),negative:gaps.reduce((a,g)=>a+g.negative,0),sectors:gaps.length*24,rollup,frames}
}
const cells=[]
for(const b of [-100,0,100])for(const s of [-100,0,100])for(const m of [0,50,100])cells.push(evaluate(b,s,m))
assert.equal(cells.length,27)
const referenceCell=cells.find(c=>!c.build&&!c.shoulders&&!c.muscle)
assert.ok(Object.values(referenceCell.rollup).every(r=>!r.bind.reversed&&!r.posed.reversed),'Neutral reference mismatch')
assert.ok(cells.every(c=>c.missing<c.sectors),'No paired sleeve measurements')
const summary=cells.map(({rollup,frames,...rest})=>rest)
const report={hashes,height:179,n,poses,regions,
  method:'Normals turn >90 degrees vs zero sliders at matching phase, minimum neutral area 0.25 mm². poloBand duplicates shoulder region for legacy comparison. Contacts count frames with noncoplanar edge crossings, not raster visibility. Cuffs use 24 radial rays per side at 60% shoulder-elbow length. Unpaired rays are missing.',
  summary,cells}
if(output)writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
if(output)console.table(summary)
else process.stdout.write(JSON.stringify(report)+'\n')
if(values.strict&&cells.some(c=>c.contacts||c.negative||c.missing||Object.values(c.rollup).some(r=>r.bind.reversed||r.posed.reversed||r.bind.maxCollapsed||r.posed.maxCollapsed)))process.exitCode=1
rig.dispose()
