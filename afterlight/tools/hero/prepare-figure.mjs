// Offline conversion of two licensed characters to the street animation bind.
// Run from afterlight, pointing at an unmodified, verified GLB kept outside the repo.
// node tools/hero/prepare-figure.mjs INPUT_GLB NEW_OUTPUT_GLB
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {dirname,resolve} from 'node:path'
import {Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer'

const samples={
 fd28741177f5dda9942aa444b3035d11d07d80f7b70044445ececb1586d98d5f:'tee',
 '60f7fec2c35fc46b848d99da4c67f43213eea6d8464aa05ac683ffacf2a576d7':'casual'
}
const sha=b=>createHash('sha256').update(b).digest('hex')
function unpack(raw){
 assert.equal(raw.toString('ascii',0,4),'glTF')
 assert.equal(raw.readUInt32LE(4),2)
 assert.equal(raw.readUInt32LE(8),raw.length)
 const n=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+n))
 const bytes=raw.subarray(28+n)
 assert.equal(bytes.length,raw.readUInt32LE(20+n))
 assert.ok(!doc.buffers.some(b=>b.uri)&&!doc.images.some(i=>i.uri))
 return {doc,bytes}
}
function encode(doc,bytes){
 const data=Buffer.from(JSON.stringify(doc))
 const n=(data.length+3)&~3
 const b=Buffer.alloc(28+n+bytes.length,32)
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8)
 b.writeUInt32LE(n,12);b.write('JSON',16);data.copy(b,20)
 b.writeUInt32LE(bytes.length,20+n);b.writeUInt32LE(0x004e4942,24+n);bytes.copy(b,28+n)
 return b
}
async function readRig(raw){
 const {doc,bytes}=unpack(raw)
 for(const m of doc.meshes)for(const p of m.primitives)delete p.material
 delete doc.images;delete doc.textures;delete doc.materials
 doc.extensionsRequired=doc.extensionsRequired?.filter(x=>x!=='KHR_texture_basisu')
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(encode(doc,bytes).buffer,'')
 scene.updateMatrixWorld(true)
 const nodes=new Map(),skins=[]
 scene.traverse(o=>{
   if(o.isBone){assert.ok(!nodes.has(o.name));nodes.set(o.name,o)}
   if(o.isSkinnedMesh)skins.push(o)
 })
 return {nodes,skins}
}
function chain(nodes,keys){
 for(let i=1;i<keys.length;i++)
   assert.equal(nodes.get(keys[i])?.parent?.name,keys[i-1],'unexpected anatomical chain '+keys.join('/'))
}
function bindNames(kind,nodes){
 const grab=kind==='tee'
 const spine=grab?['Hips','Spine02','Spine01','Spine','neck','Head']:['hips','spine','spine1','chest','neck','head']
 chain(nodes,spine)
 const canonical=['Hips','Spine','Spine1','Spine2','Neck','Head']
 const map=new Map(spine.map((b,i)=>[b,canonical[i]]))
 for(const side of ['L','R']){
   const full=side==='L'?'Left':'Right'
   for(const [a,b] of Object.entries({shoulder:'Shoulder',upperarm:'Arm',forearm:'ForeArm',hand:'Hand',thigh:'UpLeg',calf:'Leg',foot:'Foot',toe:'ToeBase'}))
     map.set(grab?full+b:a+'_'+side,full+b)
   if(!grab)for(const f of ['Index','Middle','Ring','Pinky','Thumb'])for(let i=1;i<=3;i++)
     map.set(f.toLowerCase()+'_0'+i+'_'+side,full+'Hand'+f+i)
 }
 if(grab){map.set('head_end','Head');map.set('headfront','Head')}
 else for(const b of ['jaw','eye_L','eye_R'])map.set(b,'Head')
 for(const name of nodes.keys())assert.ok(map.has(name),'unmapped '+name)
 return map
}
const world=n=>n.getWorldPosition(new Vector3())
const [input,output]=process.argv.slice(2)
const raw=await readFile(input),kind=samples[sha(raw)]
assert.ok(kind,'unexpected source file')
const template=await readFile('public/assets/long.glb')
const dst=await readRig(template),src=await readRig(raw)
const {doc,bytes}=unpack(raw),target=unpack(template)
const map=bindNames(kind,src.nodes)
assert.equal(src.skins.length,1)
const skin=src.skins[0],g=skin.geometry
const order=dst.skins[0].skeleton.bones.map(b=>b.name)
const inv=new Map
for(const [a,b] of map)if(!inv.has(b))inv.set(b,a)
const at=name=>world(src.nodes.get(inv.get(name)))
const to=name=>world(dst.nodes.get(name))
const translation=new Vector3(),rotation=new Quaternion(),scale=new Vector3()
skin.matrixWorld.decompose(translation,rotation,scale)
if(process.env.RIG_REPORT){
 console.log(kind,'mesh scale',scale.toArray())
 for(const name of ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','LeftShoulder','LeftArm','LeftForeArm','LeftHand','LeftHandMiddle1','LeftHandMiddle3','LeftHandIndex1','LeftHandPinky1']){
  if(!inv.has(name))continue
  const describe=v=>v.toArray().map(n=>+n.toFixed(3)).join(' ')
  console.log(name.padEnd(16),describe(at(name)),describe(to(name)))
 }
 process.exit(0)
}

// Change bind shape, not each animated frame. Define the motion frames from
// measured joint positions, never by assuming the incoming bones have zero roll.
const corrections=new Map()
for(const side of ['Left','Right']){
 for(const [a,b] of [['UpLeg','Leg'],['Leg','Foot'],['Arm','ForeArm'],['ForeArm','Hand']]){
   const p=side+a,q=side+b
   const delta=at(q).sub(at(p)),target=to(q).sub(to(p))
   const turn=new Quaternion().setFromUnitVectors(delta.clone().normalize(),target.clone().normalize())
   corrections.set(p,{turn,axis:delta.clone().normalize(),ratio:target.length()/delta.length(),src:at(p),dst:to(p)})
 }
 // A rigid shoe keeps its sole on the street. The low-detail rig's ankle
 // marker is 6 cm higher than the control rig. Never translate the outsole down.
 const foot=side+'Foot',base=at(foot),dst=to(foot)
 dst.y=base.y
 for(const name of ['Foot','ToeBase'])corrections.set(side+name,{src:base,dst,turn:new Quaternion()})
 const hand=side+'Hand',middle=hand+'Middle1',hasDigits=inv.has(middle)
 const palm=hasDigits?at(middle).sub(at(hand)):at(hand).sub(at(side+'ForeArm'))
 const aim=to(middle).sub(to(hand))
 const turn=new Quaternion().setFromUnitVectors(palm.normalize(),aim.normalize())
 if(hasDigits){
   const v=at(hand+'Index1').sub(at(hand+'Pinky1')).applyQuaternion(turn).projectOnPlane(aim).normalize()
   const t=to(hand+'Index1').sub(to(hand+'Pinky1')).projectOnPlane(aim).normalize()
   turn.premultiply(new Quaternion().setFromUnitVectors(v,t))
 }
 corrections.set(hand,{turn,src:at(hand),dst:to(hand)})
 if(hasDigits)for(const f of ['Index','Middle','Ring','Pinky','Thumb']){
   for(let i=1;i<=3;i++){
     const key=hand+f+i,next=hand+f+(i===3?2:i+1)
     const span=at(next).sub(at(key)),target=to(next).sub(to(key))
     const axis=span.clone().normalize()
     const turn=new Quaternion().setFromUnitVectors(axis,target.clone().normalize())
     corrections.set(key,{src:at(key),dst:to(key),turn,axis,ratio:target.length()/span.length()})
   }
 }
}
const bound=skin.skeleton.bones.map(b=>{
 const key=map.get(b.name),targetIndex=order.indexOf(key)
 assert.ok(targetIndex!==-1,'missing bind target '+b.name)
 return {targetIndex,correction:corrections.get(key)}
})
const {position,normal,skinIndex,skinWeight,uv}=g.attributes
const vertexCount=position.count
const pos=new Float32Array(vertexCount*3),normalOut=new Float32Array(vertexCount*3),coords=new Float32Array(vertexCount*2)
const joints=new Uint8Array(vertexCount*4),weights=new Float32Array(vertexCount*4)
const actual=new Vector3(),nrm=new Vector3(),rest=new Vector3(),dir=new Vector3(),offset=new Vector3()
// Source skin matrices include armature scale and the quantisation offset.
// Reading a real bind vertex avoids applying either transform twice.
skin.updateMatrixWorld(true)
for(let i=0;i<vertexCount;i++){
 skin.getVertexPosition(i,actual).applyMatrix4(skin.matrixWorld)
 nrm.fromBufferAttribute(normal,i).transformDirection(skin.matrixWorld)
 rest.set(0,0,0);dir.set(0,0,0)
 const influences=new Map()
 for(let k=0;k<4;k++){
   const weight=skinWeight.getComponent(i,k)
   if(weight<=0)continue
   const {targetIndex,correction:c}=bound[skinIndex.getComponent(i,k)]
   influences.set(targetIndex,(influences.get(targetIndex)??0)+weight)
   if(c){
     offset.copy(actual).sub(c.src)
     if(c.axis)offset.addScaledVector(c.axis,(c.ratio-1)*offset.dot(c.axis))
     offset.applyQuaternion(c.turn).add(c.dst)
     // Some trainers retain shin influence deep into the outsole. Blend
     // the bind correction smoothly into the shoe instead of pulling it down.
     if(actual.y<.24){
       const u=Math.max(0,(actual.y-.125)/.115)
       offset.y=actual.y+(offset.y-actual.y)*u*u*(3-2*u)
     }
     rest.addScaledVector(offset,weight)
     dir.addScaledVector(offset.copy(nrm).applyQuaternion(c.turn),weight)
   }else{
     rest.addScaledVector(actual,weight);dir.addScaledVector(nrm,weight)
   }
 }
 const total=[...influences.values()].reduce((a,b)=>a+b,0)
 assert.ok(total>.98&&total<1.02)
 let k=i*4
 for(const [joint,w] of [...influences].sort((a,b)=>b[1]-a[1])){
  joints[k]=joint;weights[k++]=w/total
 }
 rest.divideScalar(total).toArray(pos,i*3);dir.normalize().toArray(normalOut,i*3)
 coords[2*i]=uv.getX(i);coords[2*i+1]=uv.getY(i)
}
function bounds(p){
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
 for(let j=0;j<p.length;j++){min[j%3]=Math.min(min[j%3],p[j]);max[j%3]=Math.max(max[j%3],p[j])}
 return {min,max}
}
console.log(kind,'posed bind',JSON.stringify(bounds(pos)))
const hull=bounds(pos)
assert.ok(hull.max[1]>1.68&&hull.max[1]<1.92&&Math.abs(hull.min[1])<.02)
let faces=Uint32Array.from(g.index.array)
let error=0
if(kind==='tee'){
 await MeshoptSimplifier.ready
 // Preserve UV boundaries, local normal directions and the skin's high-curvature regions.
 const values=new Float32Array(vertexCount*5)
 for(let i=0;i<vertexCount;i++){
   values.set(normalOut.subarray(3*i,3*i+3),5*i);values.set(coords.subarray(2*i,2*i+2),5*i+3)
 }
 const lock=new Uint8Array(vertexCount)
 for(let i=0;i<vertexCount;i++)if(pos[i*3+1]<.018)lock[i]=1
 ;[faces,error]=MeshoptSimplifier.simplifyWithAttributes(faces,pos,3,values,5,[.08,.08,.08,.15,.15],lock,60000*3,.005,['Regularize'])
}
const used=new Map()
for(let i=0;i<faces.length;i++){
 const v=faces[i]
 if(!used.has(v))used.set(v,used.size)
 faces[i]=used.get(v)
}
function compact(data,d){
 const out=new data.constructor(used.size*d)
 for(const [old,i] of used)for(let k=0;k<d;k++)out[i*d+k]=data[old*d+k]
 return out
}
const header=target.doc
const skinDoc=header.skins[0]
const out={asset:{version:'2.0',generator:'GTAmo motion rig adapter',copyright:kind==='tee'?'Grab3D CC0':'tevy CC0'},
 scene:0,scenes:[{name:'StreetFigure',nodes:[skinDoc.skeleton,order.length],extras:{profile:kind,source:sha(raw),digits:kind==='casual'}}],
 nodes:header.nodes.slice(0,order.length),bufferViews:[],accessors:[],buffers:[],images:[],textures:[],materials:[],meshes:[],skins:[]}
const pieces=[]
let length=0
function view(b){
 const index=out.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length})-1
 pieces.push(b);length+=b.length
 if(length%4){const pad=4-length%4;pieces.push(Buffer.alloc(pad));length+=pad}
 return index
}
function accessor(data,type,count,limits={}){
 const componentType=data instanceof Float32Array?5126:data instanceof Uint32Array?5125:data instanceof Uint16Array?5123:5121
 const bufferView=view(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
 return out.accessors.push({bufferView,count,type,componentType,...limits})-1
}
const ib=header.accessors[skinDoc.inverseBindMatrices],iv=header.bufferViews[ib.bufferView]
const start=(iv.byteOffset??0)+(ib.byteOffset??0)
const inverseBindMatrices=accessor(new Float32Array(target.bytes.buffer,target.bytes.byteOffset+start,ib.count*16),'MAT4',ib.count)
out.skins.push({...skinDoc,inverseBindMatrices})
const p=compact(pos,3)
const attributes={POSITION:accessor(p,'VEC3',used.size,bounds(p)),NORMAL:accessor(compact(normalOut,3),'VEC3',used.size),
 TEXCOORD_0:accessor(compact(coords,2),'VEC2',used.size),JOINTS_0:accessor(compact(joints,4),'VEC4',used.size),
 WEIGHTS_0:accessor(compact(weights,4),'VEC4',used.size)}
const indices=accessor(used.size<65536?Uint16Array.from(faces):faces,'SCALAR',faces.length)
out.nodes.push({name:'StreetBody',mesh:0,skin:0})
out.meshes.push({name:'StreetBody',primitives:[{attributes,indices,material:0}]})
out.materials.push({...doc.materials[0],name:'StreetCloth',doubleSided:false})
out.samplers=doc.samplers

// The renderer can now use its ordinary GLB path. Keep all native texture
// channels. Only the Basis container needs offline transcoding for the web.
let transcoder
async function transcode(data){
 if(!transcoder){
  const {mkdtemp,copyFile,unlink,rmdir}=await import('node:fs/promises')
  const tmp=await mkdtemp(resolve(process.env.TMPDIR,'gtamo-basis-'))
  const dist=dirname(createRequire(import.meta.url).resolve('three/examples/jsm/libs/basis/basis_transcoder.wasm'))
  const file=resolve(tmp,'transcoder.cjs')
  await copyFile(resolve(dist,'basis_transcoder.js'),file)
  try{
    const init=createRequire(import.meta.url)(file)
    transcoder=await init({wasmBinary:await readFile(resolve(dist,'basis_transcoder.wasm'))})
    transcoder.initializeBasis()
  }finally{await unlink(file);await rmdir(tmp)}
 }
 const k=new transcoder.KTX2File(new Uint8Array(data))
 try{
   assert.ok(k.isValid()&&k.startTranscoding())
   const w=k.getWidth(),h=k.getHeight()
   const pixels=Buffer.alloc(k.getImageTranscodedSizeInBytes(0,0,0,13))
   assert.equal(pixels.length,w*h*4)
   assert.ok(k.transcodeImage(pixels,0,0,0,13,0,-1,-1))
   const args=['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,'-i','pipe:0','-frames:v','1',
    '-c:v','mjpeg','-q:v','2','-pix_fmt','yuvj444p','-f','image2pipe','pipe:1']
   const jpeg=spawnSync('ffmpeg',args,{input:pixels,maxBuffer:32*1024*1024})
   assert.equal(jpeg.status,0,jpeg.stderr?.toString())
   return jpeg.stdout
 }finally{k.close();k.delete()}
}
for(const image of doc.images){
 const b=doc.bufferViews[image.bufferView],i=b.byteOffset??0
 const source=bytes.subarray(i,i+b.byteLength)
 const stream=image.mimeType==='image/ktx2'?await transcode(source):source
 assert.equal(stream.readUInt16BE(),0xffd8)
 out.images.push({mimeType:'image/jpeg',bufferView:view(stream)})
}
for(const t of doc.textures)out.textures.push({sampler:t.sampler,source:t.source??t.extensions.KHR_texture_basisu.source})
out.buffers.push({byteLength:length})
const result=encode(out,Buffer.concat(pieces))
const {skins}=await readRig(result)
assert.equal(skins.length,1)
assert.equal(skins[0].skeleton.bones.length,order.length)
assert.deepEqual(skins[0].skeleton.bones.map(b=>b.name),order)
await writeFile(output,result,{flag:'wx'})
console.log(JSON.stringify({kind,source:sha(raw),rig:sha(template),result:sha(result),bytes:result.length,vertices:used.size,
 triangles:faces.length/3,maxSimplificationError:error,weightedFingerBones:new Set([...used.keys()].flatMap(i=>
  Array.from(joints.subarray(i*4,i*4+4)).map(k=>order[k]).filter(n=>/Hand[A-Z]/.test(n)))).size}))
