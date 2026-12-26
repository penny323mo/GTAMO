// Use the original skeleton translations, hierarchy and native game solver.
// This CPU pass does not create a renderer or decode any image.
import {Bone,Group,Matrix4} from 'three'
import {bindHumanoid} from '../../src/actors/humanoid.ts'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const [file,path]=process.argv.slice(2)
const bytes=await readFile(file)
const manifest=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
const skin=manifest.skins[0]
const holder=new Group(),bones=skin.joints.map(n=>{
  const b=new Bone(),v=manifest.nodes[n]
  b.name=v.name;b.position.fromArray(v.translation)
  return b
})
for(const [i,j] of skin.joints.entries()){
  for(const child of manifest.nodes[j].children??[])bones[i].add(bones[skin.joints.indexOf(child)])
}
holder.add(bones[skin.joints.indexOf(skin.skeleton)])
const rig=bindHumanoid(holder)
holder.updateMatrixWorld(true)
const bind=bones.map(b=>b.matrixWorld.clone().invert())
const out=[]
for(const [action,speed] of [['idle',0],['walk',2.2],['run',5.4],['jump',2.2],['vault',4.85]]){
 const count=action==='idle'?3:action==='run'?96:action==='walk'?32:33
 for(let i=0;i<count;i++){
   rig.reset()
   const phase=i/count
   rig.pose({action,speed,phase,time:phase*3.08})
   holder.updateMatrixWorld(true)
   const matrices=bones.map((b,j)=>new Matrix4().multiplyMatrices(b.matrixWorld,bind[j]).toArray())
   out.push({action,phase,matrices})
 }
}
await writeFile(path,JSON.stringify({fileHash:createHash('sha256').update(bytes).digest('hex'),bones:bones.map(b=>b.name),poses:out}))
