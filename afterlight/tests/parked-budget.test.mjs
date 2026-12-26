import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
test('full Roma sweep bounds triangle submissions and retained GPU buffers',()=>{
 const pos=new Vector3()
 const fleet=createParked(romaParking(romaCurb))
 let buffer=0,draws=0
 const counts=[]
 fleet.traverse(m=>{
   if(!m.isMesh)return
   for(const attr of [m.instanceMatrix,m.instanceColor,m.geometry.index,...Object.values(m.geometry.attributes)])if(attr)buffer+=attr.array.byteLength
 })
 for(let i=0;i<=600;i++){
   const t=i/600
   pos.set(t*133,1.68,-1.5+Math.sin(t*Math.PI*5.1)*3)
   fleet.update(pos,t,t)
   let n=0,s=0
   fleet.traverseVisible(m=>{if(m.isMesh){s++;n+=m.count*m.geometry.index.count/3}})
   counts.push(n);draws=Math.max(draws,s)
 }
 fleet.dispose()
 counts.sort((a,b)=>a-b)
 const median=counts[300],peak=counts.at(-1)
 assert.ok(median<180000&&peak<315000&&draws<=34&&buffer<8400000,JSON.stringify({median,peak,draws,buffer}))
})
