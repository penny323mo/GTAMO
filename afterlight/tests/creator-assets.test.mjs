import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {shapes,originalLook} from '../src/actors/appearance.ts'
function asset(file){
 const raw=readFileSync('public/assets/'+file+'.glb')
 assert.equal(raw.toString('ascii',0,4),'glTF')
 assert.equal(raw.readUInt32LE(8),raw.length)
 return JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))
}
test('every alternative haircut is a complete independent 3D groom in head space',()=>{
 const g=asset('cuts')
 assert.equal(g.scenes.length,shapes.hair.length-1)
 assert.equal(new Set(g.scenes.map(s=>s.name)).size,g.scenes.length)
 for(const scene of g.scenes){
   const primitive=g.meshes[g.nodes[scene.nodes[0]].mesh].primitives[0]
   const pos=g.accessors[primitive.attributes.POSITION]
   assert.ok(pos.count>=3000)
   assert.ok(pos.min[0]<-.06&&pos.max[0]>.06&&pos.min[2]<-.045&&pos.max[2]>.09)
   assert.ok(pos.max[1]>.185&&pos.max[1]<.29)
   assert.equal(g.accessors[primitive.attributes.NORMAL].count,pos.count)
   assert.equal(g.accessors[primitive.attributes.TEXCOORD_0].count,pos.count)
   assert.ok(g.accessors[primitive.indices].count>15000)
 }
})
test('each facial selection carries registered mesh deltas, including eyelid attachments',()=>{
 const g=asset('long'),f=g.scenes[0].extras?.features
 assert.ok(f)
 for(const key of ['face','eyes','nose','mouth','ears']){
   assert.equal(f[key].length,shapes[key].length)
   assert.equal(f[key][originalLook[key]],null)
   const nonempty=f[key].filter(Boolean)
   assert.equal(new Set(nonempty.map(row=>row.Skin)).size,shapes[key].length-1)
   for(const row of nonempty){
     assert.ok(row.Skin)
     if(key==='eyes')assert.ok(row.Eyelashes&&row.Brows)
     for(const [name,b64] of Object.entries(row)){
       const a=g.meshes.find(m=>m.name===name).primitives[0].attributes.POSITION
       const data=Buffer.from(b64,'base64')
       assert.equal(data.length%14,0)
       let previous=-1,peak=0
       for(let i=0;i<data.length;i+=14){
         const vertex=data.readUInt16LE(i)
         assert.ok(vertex>previous&&vertex<g.accessors[a].count,name)
         previous=vertex
         for(let j=2;j<=6;j+=2)peak=Math.max(peak,Math.abs(data.readInt16LE(i+j)))
       }
       if(name==='Skin')assert.ok(peak>1200&&peak<24500,key+' in microns '+peak)
     }
   }
 }
})
