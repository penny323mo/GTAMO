import test from 'node:test'
import assert from 'node:assert/strict'
import {kinds,kindRelief} from '../src/city/facade-kinds.ts'

test('a wall keeps its balconies, cages and boxes across a square, in far fewer pieces',()=>{
  const count=(k,detail)=>{let n=0;const b={place(){},box(){n++}},sample=(a,r,c)=>Math.imul(a+r*977+c*3331+7,0x45d9f3b)>>>0
    const f={joined:false,width:14,top:22,y:0,seed:4711,street:true,x:0,z:0,yaw:0}
    kindRelief(k,f,{bottom:4.25,rows:5,columns:4,span:3.5,step:3.5},b,detail,{condenser:b=>{for(let i=0;i<10;i++)b.box()},balcony:b=>{for(let i=0;i<14;i++)b.box()},sample});return n}
  let near=0,middle=0,far=0
  for(const k of kinds){near+=count(k,0);middle+=count(k,1);far+=count(k,2)}
  assert.ok(middle>far*3,`${middle} against ${far}`);assert.ok(middle<near*.6,`${middle} against ${near}`)
})
