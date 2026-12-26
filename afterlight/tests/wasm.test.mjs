import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('browser road kernel independently retains the two sides through a rising right turn',async()=>{
 const wasm=readFileSync(new URL('../public/ribbon.wasm',import.meta.url))
 const {instance:{exports:w}}=await WebAssembly.instantiate(wasm,{})
 const ptr=w.input_buffer(),out=w.output_buffer()
 new Float32Array(w.memory.buffer,ptr,9).set([0,0,0,10,1,0,10,1,10])
 assert.equal(w.ribbon(ptr,3,-2,2,out,21),3)
 const f=new Float32Array(w.memory.buffer,out,21)
 assert.deepEqual([...f.slice(7,13)],[12,1,-2,8,1,2])
 assert.ok(Math.abs(f[20]-20.04987562)<.001)
 assert.ok(w.ribbon(ptr,3,-2,2,out,20)<0)
})

test('public road kernel contains no build machine paths or DWARF sections',async()=>{
 const b=readFileSync(new URL('../public/ribbon.wasm',import.meta.url))
 const m=await WebAssembly.compile(b)
 for(const k of ['.debug_info','.debug_line','.debug_str','.debug_loc','.debug_ranges','.debug_abbrev']){
   assert.equal(WebAssembly.Module.customSections(m,k).length,0,k+' leaked into the public build')
 }
 assert.doesNotMatch(b.toString('latin1'),/\/(?:Volumes|Users|home)\//)
})
