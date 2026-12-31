import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unpack} from '../src/actors/figure-pack.ts'
import {playable} from '../src/actors/figures.ts'
import {dyeFor,garments,lookOf,looks,paintOf,plain} from '../src/actors/dye.ts'
const load=async id=>{const b=await readFile(new URL('../public/assets/person-'+id+'.bin',import.meta.url));return unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
test('dye lands on cloth and never on a face, hair, a hand or a shoe',async()=>{
 for(const id of playable){
  const {meta,arrays:a}=await load(id),bones=meta.bones.map(b=>b[0]),dye=garments(id,a,bones),can=dyeFor(id,1);let top=0,bottom=0,edge=0
  for(let i=0;i<dye.length;i++){
   if(dye[i]===1)top++;if(dye[i]===2)bottom++
   if(!dye[i])continue
   assert.ok(a.uv[i*2+1]<.667,id+' head')
   let skin=0;for(let k=0;k<4;k++)if(/Hand.*\d|Head|Toe/.test(bones[a.joint[i*4+k]]))skin+=a.weight[i*4+k]
   if(skin>150)edge++
  }
  assert.ok(edge<24,id+' extremity '+edge) // the cuff of a long sleeve reaches the thumb
  assert.equal(top>80,can?.top!==undefined,id+' top '+top);assert.equal(bottom>80,can?.bottom!==undefined,id+' bottom '+bottom)
 }
})
test('one figure has distinct looks, a person keeps theirs, and suits match',()=>{
 for(const id of ['clerk','auntie','purple'])assert.equal(new Set(Array.from({length:looks-1},(_,k)=>dyeFor(id,k+1).top)).size,looks-1,id)
 const s=dyeFor('suit',2);assert.equal(s.top,s.bottom);assert.equal(dyeFor('police-male-05',3),undefined);assert.equal(dyeFor('male-10',3),undefined)
 assert.equal(lookOf(1234567),lookOf(1234567))
 const n=Array(looks).fill(0);for(let i=0;i<6000;i++)n[lookOf(i*7919)]++;assert.ok(Math.min(...n)>800&&Math.max(...n)<1200,n.join())
})
test('someone in the original clothes is not painted at all',()=>{
 assert.deepEqual([plain.top.w,plain.bottom.w],[0,0])
 const p=paintOf('pink-jacket',dyeFor('pink-jacket',2));assert.equal(p.top.w,0);assert.ok(p.bottom.w>0)
})
