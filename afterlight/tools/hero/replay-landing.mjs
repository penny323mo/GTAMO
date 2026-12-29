// Replay the saved 60 Hz flat street route with the dressed skeleton.
// node tools/hero/replay-landing.mjs trace.json [casual.glb] [--ground-only]
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {actor,baseHeight} from '../../tests/height-fixture.mjs'
import {proportions,baseLook} from '../../src/actors/appearance.ts'
import {FootClearance} from '../../src/actors/foot-clearance.ts'
import {Physics} from '../../src/sim/physics.ts'
import {romaParking} from '../../src/roma/parked-layout.ts'
import {romaCurb} from '../../src/roma/furnish-layout.ts'
import {dimensions} from '../../src/roma/curb-access.ts'

const [path,wardrobe]=process.argv.slice(2).filter(v=>v!=='--ground-only')
const airborne=!process.argv.includes('--ground-only')
const bytes=readFileSync(path),{frames}=JSON.parse(bytes)
const sha=raw=>createHash('sha256').update(raw).digest('hex')
const mode=frames.find(f=>f.locomotion)?.locomotion.mode??'A'
const {root,rig}=actor(baseHeight)
let meshHash
if(wardrobe){
 const b=readFileSync(wardrobe),n=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+n))
 meshHash=sha(b)
 for(const m of doc.meshes)for(const p of m.primitives)delete p.material
 delete doc.materials;delete doc.textures;delete doc.images
 const padded=JSON.stringify(doc),len=(Buffer.byteLength(padded)+3)&~3
 const out=Buffer.alloc(b.length-n+len,32)
 b.copy(out,0,0,20);out.write(padded,20);b.copy(out,20+len,20+n)
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(len,12)
 const {scene}=await new GLTFLoader().parseAsync(out.buffer,'')
 const mesh=scene.getObjectByName('StreetBody'),target=root.getObjectByName('BodySkin').skeleton
 if(!mesh||mesh.skeleton.bones.length!==target.bones.length||mesh.skeleton.bones.some((bone,i)=>
   bone.name!==target.bones[i].name||!target.boneInverses[i].equals(mesh.skeleton.boneInverses[i])))throw Error('Mismatched skeleton')
 mesh.bind(target,mesh.bindMatrix)
 root.add(mesh)
}
const bands=[]
root.updateMatrixWorld(true)
const v=new Vector3()
for(const name of wardrobe?['StreetBody']:['Trainers','Trousers']){
 const m=root.getObjectByName(name),shoe=[],shin=[]
 for(let i=0;i<m.geometry.attributes.position.count;i++){
  m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
  if(v.y<.18)shoe.push(i)
  else if(v.y<.65)shin.push(i)
 }
 bands.push({m,shoe,shin})
}
root.scale.setScalar(proportions(baseLook).scale)
rig.setLocomotion(mode)
await Physics.init()
const scene=new Physics(),room=new FootClearance(scene)
const c=romaParking(romaCurb).find(v=>v.seed===6601)
const [width,depth,height]=dimensions[c.kind]
const car={x:c.x,z:c.z,base:c.y,width,depth,height,yaw:c.yaw}
scene.replace([car])
const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw)
function edge(p){
 const dx=p.x-c.x,dz=p.z-c.z
 return Math.max(Math.abs(dx*cos-dz*sin)-width/2,Math.abs(dx*sin+dz*cos)-depth/2,p.y-(c.y+height))
}
const joint=id=>rig.joints[id].getWorldPosition(new Vector3())
function capture(f,offset){
 const result={offset,frame:f.frame,speed:f.speed,action:f.action,rootY:f.y,hip:joint('pelvis').y-f.y,head:joint('head').y-f.y,
  sole:Infinity,shoe:Infinity,shin:Infinity,body:edge(f)}
 for(const side of ['L','R']){
  const h=joint('thigh.'+side),k=joint('knee.'+side),a=joint('foot.'+side),hand=joint('hand.'+side)
  result['bend'+side]=(Math.PI-h.sub(k).angleTo(a.sub(k)))*180/Math.PI
  result['knee'+side]=edge(k)
  result['wrist'+side]=hand.y-f.y
 }
 for(const {m,shoe,shin} of bands){
  for(const i of shoe){
   m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
   result.sole=Math.min(result.sole,v.y-f.y)
   result.shoe=Math.min(result.shoe,edge(v))
  }
  for(const i of shin){
   m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
   result.shin=Math.min(result.shin,edge(v))
  }
 }
 return result
}
const leaps=[]
for(let i=1;i<frames.length;i++){
 if(frames[i].action!=='jump'||frames[i-1].action==='jump')continue
 const contact=frames.findIndex((r,j)=>j>i&&r.action!=='jump')
 if(contact<0)break
 const ground=()=>frames[contact].y
 const rows=[]
 for(let j=Math.max(0,i-100);j<=Math.min(contact+48,frames.length-1);j++){
  const f=frames[j],jump=f.action==='jump'
  root.position.set(f.x,f.y,f.z);root.rotation.y=f.yaw
  rig.pose({action:f.action,speed:f.speed,time:f.age,ground,
    clearance:!jump||airborne?room.at(f):undefined,
    phase:jump?Math.min(1,(j-i+1)*15.8/(11.4*60)):undefined})
  root.updateMatrixWorld(true)
  if(j>=i-4)rows.push(capture(f,j-contact))
 }
 const min=(k,arr)=>Math.min(...arr.map(r=>r[k]))
 const peak=(k,arr)=>Math.max(...arr.map(r=>r[k]))
 const load=rows.filter(r=>r.offset>=0&&r.offset<=20),fly=rows.filter(r=>r.action==='jump')
 const touch=load[0]
 const angle=r=>(r.bendL+r.bendR)/2
 const flex=Math.max(...load.map(angle)),dip=touch.hip-min('hip',load)
 const summary={flight:fly.length,height:peak('rootY',fly)-ground(),dip,flex,change:flex-angle(touch),
   loaded:load.filter(r=>touch.hip-r.hip>.095).length,shoeAir:min('shoe',fly),shinAir:min('shin',fly),
   shoeGround:min('shoe',load),shinGround:min('shin',load),soleFloor:min('sole',load),rootGap:min('body',rows)}
 leaps.push({start:frames[i].frame,contact:touch.frame,summary,rows})
}
scene.dispose();rig.dispose()
console.log(JSON.stringify({trace:sha(bytes),meshHash,mode,airborne,car,leaps},null,1))
