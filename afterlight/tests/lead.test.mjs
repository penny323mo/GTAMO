import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
async function load(){
 const raw=await readFile('public/assets/long.glb')
 assert.equal(raw.toString('ascii',0,4),'glTF')
 assert.equal(raw.readUInt32LE(4),2)
 assert.equal(raw.readUInt32LE(8),raw.length)
 const len=raw.readUInt32LE(12)
 return [JSON.parse(raw.subarray(20,20+len)),raw.subarray(28+len)]
}
test('the hero is a self-contained skinned game mesh with a complete articulated human rig',async()=>{
 const [g]=await load()
 assert.equal(g.skins.length,1)
 const ids=g.skins[0].joints.map(i=>g.nodes[i].name)
 assert.ok(new Set(ids).size>=52)
 for(const name of ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','RightArm','LeftHandThumb2','RightHandPinky3','RightLeg','LeftFoot','RightToeBase'])assert.ok(ids.includes(name),name)
 assert.ok(g.images.length>=4)
 assert.ok(g.images.every(t=>Number.isInteger(t.bufferView)&&!t.uri))
 for(const name of ['Iris','Skin','Hair','Trainers'])assert.ok(g.materials.some(m=>m.name===name),name)
 const parts=g.meshes.flatMap(m=>m.primitives)
 assert.ok(parts.every(p=>Number.isInteger(p.attributes.JOINTS_0)&&Number.isInteger(p.attributes.NORMAL)&&Number.isInteger(p.attributes.WEIGHTS_0)))
 const box=parts.map(p=>g.accessors[p.attributes.POSITION])
 const bottom=Math.min(...box.map(b=>b.min[1])),top=Math.max(...box.map(b=>b.max[1]))
 assert.ok(Math.abs(bottom)<.003, String(bottom))
 assert.ok(top>1.74&&top<1.84,String(top))
 assert.ok(parts.reduce((n,p)=>n+g.accessors[p.indices].count/3,0)>20000)
})
test('weights are finite, nonnegative, normalised and refer to existing joints',async()=>{
 const [g,bin]=await load()
 for(const p of g.meshes.flatMap(m=>m.primitives)){
  const get=(index)=>{const a=g.accessors[index],b=g.bufferViews[a.bufferView],start=(b.byteOffset||0)+(a.byteOffset||0)
    return a.componentType===5126?new Float32Array(bin.buffer,bin.byteOffset+start,4*a.count):new Uint16Array(bin.buffer,bin.byteOffset+start,4*a.count)}
  const w=get(p.attributes.WEIGHTS_0),j=get(p.attributes.JOINTS_0)
  assert.equal(w.length,j.length)
  for(let i=0;i<w.length;i+=4){
    let sum=0
    for(let k=0;k<4;k++){assert.ok(w[i+k]>=0&&w[i+k]<=1);assert.ok(j[i+k]<g.skins[0].joints.length);sum+=w[i+k]}
    assert.ok(Math.abs(sum-1)<.0001)
  }
 }
})
test('the three fitted equipment surfaces are skinned and carry their own colour and finish',async()=>{
 const [g]=await load()
 for(const name of ['CourierCanvas','CourierMetal','CourierInlay']){
   const mesh=g.meshes.find(m=>m.name===name)
   assert.ok(mesh,name)
   const p=mesh.primitives[0],k=p.attributes
   for(const a of ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0','COLOR_0'])assert.equal(g.accessors[k[a]].count,g.accessors[k.POSITION].count)
   const finish=g.materials[p.material].pbrMetallicRoughness
   assert.ok(finish.roughnessFactor>0&&finish.roughnessFactor<1)
   if(name==='CourierMetal')assert.ok(finish.metallicFactor>.5)
 }
})
test('socks remain inside the tapered trouser legs and follow each shin above its cuff',async()=>{
 const [g,bin]=await load()
 const s=g.skins[0]
 const k=g.meshes.find(m=>m.name==='Trainers').primitives[0].attributes
 function attr(type,n,cls){
   const a=g.accessors[k[type]],b=g.bufferViews[a.bufferView]
   return new cls(bin.buffer,bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),n*a.count)
 }
 const pos=attr('POSITION',3,Float32Array),joint=attr('JOINTS_0',4,Uint16Array),w=attr('WEIGHTS_0',4,Float32Array)
 let checked=0
 for(let i=0;i<pos.length/3;i++){
   const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2]
   if(y<.148)continue
   checked++
   const side=x>0?'Left':'Right'
   const dx=Math.abs(x)-(.1942-(y-.0882)*.094),dz=z-(.00815+(y-.0882)*.0245)
   assert.ok(Math.hypot(dx,dz)<.033,side+' top of sock breaks the 33 mm inner envelope')
   assert.equal(g.nodes[s.joints[joint[i*4]]].name,side+'Leg')
   assert.ok(w[i*4]>.94)
 }
 assert.ok(checked>=60)
})
test('a sealed transparent corneal shell, eyelid morph and garment contact shading survive export',async()=>{
 const [g]=await load()
 for(const name of ['Skin','Polo','Trousers','Hair','Iris','Cornea','Eyelashes']){
   const m=g.meshes.find(m=>m.name===name)
   assert.ok(m,name)
   const p=m.primitives[0]
   if(['Polo','Trousers','Skin'].includes(name))assert.ok(Number.isInteger(p.attributes.COLOR_0),name)
   if(['Skin','Eyelashes'].includes(name)){
     assert.deepEqual(m.extras?.targetNames,['Blink'])
     assert.equal(g.accessors[p.targets[0].POSITION].count,g.accessors[p.attributes.POSITION].count)
   }
   if(name==='Cornea') {
     const mat=g.materials[p.material]
     assert.equal(mat.alphaMode,'BLEND')
     assert.ok(mat.pbrMetallicRoughness.baseColorFactor[3]<.16)
     assert.ok(mat.pbrMetallicRoughness.roughnessFactor<=.21)
     assert.ok(g.accessors[p.indices].count>1000)
   }
 }
})
test('tailored streetwear has dimensional shoe trim and embroidered details attached to the correct regions',async()=>{
 const [g]=await load()
 for(const name of ['Stitch','RunnerTrim']){
   const mesh=g.meshes.find(m=>m.name===name)
   assert.ok(mesh,name)
   const p=mesh.primitives[0],bounds=g.accessors[p.attributes.POSITION]
   assert.ok(g.accessors[p.indices].count>1250)
   if(name==='RunnerTrim'){
     assert.ok(bounds.min[0]<-.2 && bounds.max[0]>.2)
     assert.ok(bounds.min[1]>.0001 && bounds.max[1]<.14)
   }else{
     assert.ok(bounds.min[1]>1.2 && bounds.max[1]<1.53)
     assert.ok(bounds.max[2]>.09)
   }
 }
})
