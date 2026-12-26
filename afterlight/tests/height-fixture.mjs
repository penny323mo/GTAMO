import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {Vector3} from 'three'
import {bindHumanoid} from '../src/actors/humanoid.ts'

// The real exported v6 bones, bind matrices, vertex coordinates and skin weights.
// Strip texture bindings only. Node has no browser image decoder. Retain the GLB
// binary chunk intact and let the production Three.js loader parse the mesh.
const raw=readFileSync(new URL('../public/assets/long.glb',import.meta.url))
const len=raw.readUInt32LE(12),json=JSON.parse(raw.subarray(20,20+len))
for(const mesh of json.meshes)for(const p of mesh.primitives)delete p.material
delete json.images;delete json.textures;delete json.materials
const meta=Buffer.from(JSON.stringify(json)),padded=(meta.length+3)&~3
const rebuilt=Buffer.alloc(raw.length+ padded-len,32)
raw.copy(rebuilt,0,0,20);meta.copy(rebuilt,20);raw.copy(rebuilt,20+padded,20+len)
rebuilt.writeUInt32LE(rebuilt.length,8);rebuilt.writeUInt32LE(padded,12)
const {scene}=await new GLTFLoader().parseAsync(rebuilt.buffer,'')
const trainers=scene.getObjectByName('Trainers')
const position=trainers.geometry.getAttribute('position')
const ids={L:[],R:[]}
for(let i=0;i<position.count;i++){
 if(position.getY(i)<.018)ids[position.getX(i)>0?'L':'R'].push(i)
}
export const baseHeight=1.7856690735
export function actor(height,early=false){
 const root=clone(scene)
 const shoes=root.getObjectByName('Trainers')
 if(early)root.scale.setScalar(height/baseHeight)
 const rig=bindHumanoid(root)
 root.scale.setScalar(height/baseHeight)
 const controls={}
 for(const s of ['L','R']){
  const foot=rig.joints['foot.'+s]
  const soleY=root.worldToLocal(foot.getWorldPosition(new Vector3())).y
  const sorted=ids[s].slice().sort((a,b)=>position.getZ(a)-position.getZ(b))
  const markers=[sorted[0],sorted[sorted.length>>1],sorted.at(-1)]
  controls[s]={
   sole:(z=0)=>foot.localToWorld(new Vector3(0,-soleY,z)),
   contact:()=>markers.map(i=>shoes.getVertexPosition(i,new Vector3()).applyMatrix4(shoes.matrixWorld)),
   outsole:()=>ids[s].map(i=>shoes.getVertexPosition(i,new Vector3()).applyMatrix4(shoes.matrixWorld)),
   n:ids[s].length
  }
 }
 return {root,rig,controls}
}
