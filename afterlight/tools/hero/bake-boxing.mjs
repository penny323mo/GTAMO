// node tools/hero/bake-boxing.mjs /path/to/cc0-pack [--check]
import {punchClips} from '../../src/actors/punch-keys.ts'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {Matrix4,Quaternion,Vector3,Skeleton} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {retargetClip} from 'three/addons/utils/SkeletonUtils.js'
const sha=raw=>createHash('sha256').update(raw).digest('hex')
async function load(file,hash){
 const b=readFileSync(file)
 assert.equal(sha(b),hash,file)
 const old=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+old))
 // Node needs the bind matrices and animation channels only.
 for(const mesh of doc.meshes??[])for(const p of mesh.primitives)delete p.material
 delete doc.materials;delete doc.images;delete doc.textures
 const raw=Buffer.from(JSON.stringify(doc)),size=(raw.length+3)&~3
 const repacked=Buffer.alloc(b.length+size-old,32)
 b.copy(repacked,0,0,20);raw.copy(repacked,20)
 b.copy(repacked,20+size,20+old)
 repacked.writeUInt32LE(repacked.length,8);repacked.writeUInt32LE(size,12)
 return new GLTFLoader().parseAsync(Uint8Array.from(repacked).buffer,'')
}
const [folder,mode]=process.argv.slice(2)
const reference='3d1306e089f6374dc48fa6eb1354e94bd2ef4a8b1a90886ae23821cbfda93d3d'
const dressed='16c0a90e481ad9b02d2bfdf9e329d286c2f7507372e83238a2c00eac6ecfeecc'
const origin=(await load(join(folder,'KinemIQ_Mannequin.glb'),reference)).scene
const human=(await load('public/assets/long.glb',dressed)).scene
function bind(rig){
 let mesh
 rig.traverse(o=>{if(o.isSkinnedMesh&&(!mesh||o.skeleton.bones.length>mesh.skeleton.bones.length))mesh=o})
 mesh.skeleton.pose()
 rig.updateMatrixWorld(true)
 return mesh
}
const input=bind(origin),output=bind(human)
const point=(g,k)=>g.getObjectByName(k).getWorldPosition(new Vector3())
assert.equal(input.skeleton.bones.length,66)
assert.equal(output.skeleton.bones.length,52)
const ordered=[]
human.traverse(o=>{if(o.isBone)ordered.push(o)})
// SkeletonUtils resolves each bone against its parent's current world pose.
// glTF joint indices in the dressed asset are alphabetical, not hierarchical.
const old=output.skeleton
output.skeleton=new Skeleton(ordered,ordered.map(b=>old.boneInverses[old.bones.indexOf(b)]))
const body={Hips:'pelvis',Spine:'spine_01',Spine1:'spine_02',Spine2:'spine_03',Neck:'neck_01',Head:'Head'}
const limbs={Shoulder:'clavicle',Arm:'upperarm',ForeArm:'lowerarm',Hand:'hand',UpLeg:'thigh',Leg:'calf',Foot:'foot',ToeBase:'ball'}
const links={Shoulder:'Arm',Arm:'ForeArm',ForeArm:'Hand',Hand:'HandMiddle1',UpLeg:'Leg',Leg:'Foot',Foot:'ToeBase'}
const skeleton=[...Object.keys(body),...['Left','Right'].flatMap(side=>Object.keys(limbs).map(b=>side+b))]
const rest=Object.fromEntries(skeleton.map(k=>[k,point(human,k)]))
for(const s of ['Left','Right'])rest[s+'HandMiddle1']=point(human,s+'HandMiddle1')

function mapping(mirror){
 const names={...body},localOffsets={}
 for(const part of ['Left','Right']){
  const side=(part==='Left')!==mirror?'l':'r'
  for(const [joint,name] of Object.entries(limbs))names[part+joint]=name+'_'+side
 }
 for(const [key,source] of Object.entries(names)){
  const bind=origin.getObjectByName(source).getWorldQuaternion(new Quaternion()).invert()
  const limb=key.match(/^(Left|Right)(.+)$/)
  const trunk={Hips:'Spine',Spine:'Spine1',Spine1:'Spine2',Spine2:'Neck',Neck:'Head'}
  const target=limb?(links[limb[2]]&&limb[1]+links[limb[2]]):trunk[key]
  if(target){
   const tip=target.endsWith('HandMiddle1')?'middle_01_'+source.at(-1):names[target]
   const a=rest[target].clone().sub(rest[key]).normalize()
   if(mirror)a.x*=-1
   const b=point(origin,tip).sub(point(origin,source)).normalize()
   bind.multiply(new Quaternion().setFromUnitVectors(a,b))
  }
  localOffsets[key]=new Matrix4().makeRotationFromQuaternion(bind)
 }
 return {names,localOffsets}
}
const cases=[mapping(true),mapping(false)]
// Keep the source armature intact until retargetClip has run. The character
// controller supplies the actual stance, so leg rotations and root position
// never enter the runtime mixer. E10 supplies the upper-body hook instead.
const used=skeleton.filter(k=>!/UpLeg|Leg|Foot|ToeBase/.test(k))
assert.equal(used.length,14)
const packed=[]
for(const [index,clip] of punchClips.entries()){
 const {name,sha256,frames}=clip,mirror=index!==2
 const {scene,animations}=await load(join(folder,name+'.glb'),sha256)
 const source=animations[0]
 assert.equal(source.tracks.length,67)
 assert.equal(source.name,name)
 assert.equal(Math.round(source.duration*30)+1,frames)
 // The downloaded clips are animation-only glTF files. Attach their
 // existing joint nodes without loading the mannequin mesh into the game.
 scene.skeleton=new Skeleton(input.skeleton.bones.map(b=>scene.getObjectByName(b.name)))
 assert.ok(scene.skeleton.bones.every(Boolean))
 const result=retargetClip(output,scene,source,{
   ...cases[mirror?0:1],fps:frames/source.duration,hip:'pelvis',useTargetMatrix:true
 })
 const get=(key,channel='quaternion')=>result.tracks.find(t=>t.name==='.bones['+key+'].'+channel)
 assert.equal(result.tracks.length,skeleton.length+1)
 const keys=skeleton.map(k=>get(k)),position=get('Hips','position')
 const rows=[]
 for(let f=0;f<frames;f++){
  const hip=new Vector3().fromArray(position.values,3*f)
  if(mirror)hip.x=-hip.x
  const row=hip.toArray()
  for(const k of keys){
   assert.ok(k&&k.times.length===frames&&Math.abs(k.times[f]-f/30)<1e-5)
   const q=new Quaternion().fromArray(k.values,f*4)
   assert.ok(Math.abs(q.length()-1)<1e-4)
   if(mirror){q.y*=-1;q.z*=-1}
   row.push(...q.normalize().toArray())
  }
  assert.ok(row.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.5))
  const upper=skeleton.flatMap((k,j)=>used.includes(k)?row.slice(3+j*4,7+j*4):[])
  rows.push('  '+upper.map(x=>Math.round(x*20000)).join(',')+',')
 }
 if(mirror)packed.push(' new Int16Array([\n'+rows.join('\n')+'\n ]),')
 console.log(name,frames,keys.length)
}
const text=[
 '// Generated by tools/hero/bake-boxing.mjs using Three.js SkeletonUtils.retargetClip.',
 '// CC0 Quaternius / KinemIQ. Mirrored jab and cross in local quaternions, scaled by 20000.',
 'export const ringReference='+JSON.stringify({mannequin:reference,dressed})+' as const',
 'export const ringBones='+JSON.stringify(used)+' as const',
 'export const ringKeys=[',...packed,'] as const',''
].join('\n')
const outputFile='src/actors/boxing-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(outputFile)),sha(text))
else{assert.ok(!mode);writeFileSync(outputFile,text,{flag:'wx'})}
console.log('boxing',sha(text))
