import test from 'node:test'
import assert from 'node:assert/strict'
import {gableWalls} from '../src/roma/gable-walls.ts'
import {dressGables,footAt} from '../src/roma/gables.ts'
import {MeshStandardMaterial} from 'three'
test('every bay of the arcade has its own named, lit shop',async()=>{
 const {shopOf}=await import('../src/roma/arcade-shops.ts'),{createAlameda}=await import('../src/roma/roma-west-alameda.ts')
 const seen=[...Array(7)].map((_,i)=>shopOf(false,i)).concat([...Array(8)].map((_,i)=>shopOf(true,i)));assert.equal(new Set(seen).size,15)
 const words=[],ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText:t=>words.push(t)},{get:(o,k)=>o[k]??(()=>{}),set:()=>true}),was=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{
  const a=createAlameda(),m=a.getObjectByName('roma:alameda:shops');assert.ok(m)
  // Fourteen windows and one shutter, fifteen fascias, fifteen upper floors.
  assert.equal(m.geometry.index.count/6,44);const n=m.geometry.attributes.normal;for(let i=0;i<n.count;i++)assert.ok(n.getX(i)<-.99)
  assert.ok(words.includes('明視眼鏡')&&words.includes('半日書房'))
  a.update({x:-140,z:0,y:2},0,0);const day=m.material.emissiveIntensity;assert.ok(day>0);a.update({x:-140,z:0,y:2},1,0);assert.ok(m.material.emissiveIntensity>day);a.dispose()
 }finally{if(was)globalThis.document=was;else delete globalThis.document}
})
test('long bare walls have doors, shutters and grilles where they meet the pavement',()=>{
 const low=gableWalls.filter(w=>w[7]);assert.ok(low.length>=8)
 const kinds=new Set();for(const w of low)for(let c=0;c<w[5];c++)kinds.add(footAt(w,c));assert.equal(kinds.size,6)
 for(const w of gableWalls)if(!w[7])assert.equal(footAt(w,0),'bare')
 const {meshes}=dressGables(new MeshStandardMaterial(),low);let under=0;for(const m of meshes){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<3)under++}
 assert.ok(under>1200,'vertices at street level '+under)
})
