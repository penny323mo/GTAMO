// Verify the unmodified local CC0 GLBs before decoding any buffers.
// The only omitted data are texture bindings, not geometry or animation keys.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {captureJoints} from '../../src/actors/player-takes.ts'

const hashes={grab:'fd28741177f5dda9942aa444b3035d11d07d80f7b70044445ececb1586d98d5f',
 tevy:'60f7fec2c35fc46b848d99da4c67f43213eea6d8464aa05ac683ffacf2a576d7'}
export async function authorSource(path,kind){
 const b=readFileSync(path),sha256=createHash('sha256').update(b).digest('hex')
 assert.equal(sha256,hashes[kind],kind+' source SHA-256')
 const n=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+n))
 assert.ok(doc.buffers.every(v=>!v.uri)&&doc.images.every(v=>!v.uri))
 for(const m of doc.meshes)for(const p of m.primitives)delete p.material
 delete doc.materials;delete doc.images;delete doc.textures
 doc.extensionsRequired=doc.extensionsRequired?.filter(x=>x!=='KHR_texture_basisu')
 const padded=JSON.stringify(doc),len=(Buffer.byteLength(padded)+3)&~3
 const out=Buffer.alloc(b.length-n+len,32)
 b.copy(out,0,0,20);out.write(padded,20);b.copy(out,20+len,20+n)
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(len,12)
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer,'')
 const grab=kind==='grab'
 const names=grab?['Hips','Spine02','Spine01','Spine','neck','Head']:['hips','spine','spine1','chest','neck','head']
 for(const side of ['L','R']){
  const prefix=side==='L'?'Left':'Right'
  if(grab)names.push(...['UpLeg','Leg','Foot','ToeBase','Shoulder','Arm','ForeArm','Hand'].map(k=>prefix+k))
  else names.push(...['thigh','calf','foot','toe','shoulder','upperarm','forearm','hand'].map(k=>k+'_'+side))
 }
 assert.equal(names.length,captureJoints.length)
 gltf.scene.updateMatrixWorld(true)
 const bones=Object.fromEntries(captureJoints.map((k,i)=>[k,names[i]]))
 const joints=names.map(n=>gltf.scene.getObjectByName(n))
 assert.ok(joints.every(v=>v.isBone))
 const parents=joints.map(v=>joints.indexOf(v.parent))
 assert.deepEqual(parents,[-1,0,1,2,3,4,0,6,7,8,3,10,11,12,0,14,15,16,3,18,19,20])
 return {...gltf,sha256,joints,bones,parents}
}
