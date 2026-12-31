import {test} from 'node:test'
import assert from 'node:assert/strict'
import {imprint} from '../src/roma/roma-west-ink.ts'
test('more shop names than the sheet can hold leave a sign blank and never stop the game',()=>{
 const pen=new Proxy({},{get:(o,k)=>k in o?o[k]:k==='measureText'?()=>({width:40,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2}):()=>pen,set:(o,k,v)=>{o[k]=v;return true}})
 globalThis.document={createElement:()=>({getContext:()=>pen})}
 try{
  const f={x:0,z:0,u:1,v:0,l:10},b={lib:{}}
  assert.doesNotThrow(()=>{for(let i=0;i<260;i++)imprint({b,f},1,4,.5,4,1,{zh:'店'+i,pt:'LOJA '+i})})
 }finally{delete globalThis.document}
})
