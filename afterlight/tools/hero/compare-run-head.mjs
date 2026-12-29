// Node comparison using the actual model-space skin. Never exports user meshes.
// Example: node tools/hero/compare-run-head.mjs GRAB.glb [OLD-APP-DIR]
import {AnimationMixer,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {bindHumanoid} from '../../src/actors/humanoid.ts'

const [grabPath,baseline]=process.argv.slice(2)
if(!grabPath)throw Error('Expected a local copy of the Grab3D character')
const prior=baseline?(await import(pathToFileURL(resolve(baseline,'src/actors/humanoid.ts')))).bindHumanoid:undefined
const evidence={}
const mapping={bones:{spine:'Spine02',ribs:'Spine01',chest:'Spine',neck:'neck'}}
async function load(path){
 const b=readFileSync(path),n=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+n))
 for(const m of doc.meshes)for(const p of m.primitives)delete p.material
 delete doc.materials;delete doc.textures;delete doc.images
 const padded=JSON.stringify(doc),len=(Buffer.byteLength(padded)+3)&~3
 const out=Buffer.alloc(b.length-n+len,32)
 b.copy(out,0,0,20);out.write(padded,20);b.copy(out,20+len,20+n)
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(len,12)
 const gltf=await new GLTFLoader().parseAsync(out.buffer,'')
 return {...gltf,sha256:createHash('sha256').update(b).digest('hex')}
}
function markers(root){
 root.updateMatrixWorld(true)
 const v=new Vector3(),bands=[]
 root.traverse(m=>{
  if(!m.isSkinnedMesh)return
  const top=[],sole=[]
  for(let i=0;i<m.geometry.attributes.position.count;i++){
   m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
   if(v.y>1.52)top.push(i)
   if(v.y<.18)sole.push(i)
  }
  bands.push({m,top,sole})
 })
 return ()=>{
   root.updateMatrixWorld(true)
   let crown=-Infinity,tread=Infinity
   for(const {m,top,sole} of bands){
    for(const i of top)crown=Math.max(crown,m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).y)
    for(const i of sole)tread=Math.min(tread,m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).y)
   }
   const read=(...xs)=>xs.map(j=>root.getObjectByName(j)).find(Boolean).getWorldPosition(v).y
   const hip=read('Hips','pelvis'),head=read('Head','head')
   return {hip,head,crown,tread,torso:head-hip,skull:crown-head}
 }
}
function stats(rows){
 const info={}
 for(const key of Object.keys(rows[0])){
  const a=rows.map(p=>p[key])
  info[key]=[Math.min(...a),a.reduce((n,v)=>n+v,0)/a.length,Math.max(...a)]
 }
 return info
}
for(const [name,path]of [['Grab3D',grabPath],['Long',new URL('../../public/assets/long.glb',import.meta.url)]]){
 const {scene,animations,sha256}=await load(path),report=evidence[name]={sha256,bind:markers(scene)(),samples:{}}
 const frames=24
 const take=(key,root,pose)=>{
  const read=markers(root),rows=[]
  for(let i=0;i<frames;i++){pose(i/frames);rows.push(read())}
  report.samples[key]={rows,stats:stats(rows)}
 }
 for(const action of ['walk','run']){
  const clip=animations.find(k=>k.name===action),speed=action==='run'?5.4:2.2
  if(clip){
   const root=clone(scene),mix=new AnimationMixer(root)
   mix.clipAction(clip).play()
   take('original-'+action,root,p=>mix.setTime(clip.duration*p))
  }
  for(const [version,bind] of [['prior',prior],['A',bindHumanoid],['B',bindHumanoid],['C',bindHumanoid]]){
   if(!bind)continue
   const root=clone(scene),rig=bind(root,name==='Grab3D'?mapping:{})
   if(version!=='prior'&&version!=='A'&&!rig.setLocomotion){rig.dispose();continue}
   if(version!=='prior')rig.setLocomotion?.(version)
   take(version+'-'+action,root,p=>rig.pose({action,speed,time:p,phase:p}))
   rig.dispose()
  }
 }
}
console.log(JSON.stringify(evidence,null,1))
