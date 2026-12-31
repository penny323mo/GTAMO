import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BlackWatch,blank,comeBack,densest,lighten,relief,reliefReason,returning} from '../src/render/rescue.ts'
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>void m.set(k,v),removeItem:k=>void m.delete(k)}}
test('each lost picture brings a lighter one, and the last does not go round in circles',()=>{
 const s=store()
 assert.equal(relief('a',s),0)
 assert.ok(lighten('a','out of memory',false,1e6,s));assert.equal(relief('a',s),1);assert.equal(reliefReason('a',s),'out of memory')
 assert.ok(lighten('a','again',false,2e6,s));assert.equal(relief('a',s),2)
 assert.equal(lighten('a','again',false,3e6,s),false)
 assert.equal(relief('b',s),0,'a new release starts with the full picture')
 assert.ok(densest[0]>densest[1]&&densest[1]>densest[2])
})
test('a device taken from a hidden page costs no quality, unless it keeps happening',()=>{
 const s=store()
 assert.ok(lighten('a','hidden',true,1e6,s));assert.equal(relief('a',s),0)
 assert.ok(lighten('a','hidden',true,1e6+5000,s));assert.equal(relief('a',s),1)
 assert.ok(lighten('a','hidden',true,9e6,s));assert.equal(relief('a',s),1)
})
test('without storage the game says so instead of reloading for ever',()=>{
 const shut={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}}
 assert.equal(lighten('a','x',false,1,shut),false);assert.equal(relief('a',shut),0);assert.equal(returning(shut),undefined)
 comeBack({fresh:true},shut)
})
test('the way back in is used once',()=>{
 const s=store();comeBack({start:'roma',fresh:true},s)
 assert.deepEqual(returning(s),{start:'roma',fresh:true});assert.equal(returning(s),undefined)
})
test('only a wholly black picture counts, twice in a row',()=>{
 const black=new Uint8ClampedArray(24*16*4),night=black.slice();night[400]=30
 assert.ok(blank(black));assert.ok(!blank(night));assert.ok(!blank([]))
 const run=list=>{
  let i=0;globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:list[Math.min(i++,list.length-1)]})})})}
  const w=new BlackWatch();for(let f=1;f<=900;f++)if(w.step({}))return f
 }
 assert.equal(run([black]),90)
 assert.equal(run([black,night]),undefined)
 delete globalThis.document
})
