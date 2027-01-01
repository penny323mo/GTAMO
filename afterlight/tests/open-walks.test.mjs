import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openWalks} from '../src/life/standing.ts'
const place=[{x:0,z:0,reach:50,yaw:.3}]
test('people cross a square both ways and keep off what stands in it',()=>{
 const pillar=(x,z)=>Math.hypot(x-5,z+4)>6,lines=openWalks({x:0,z:0},pillar,place)
 assert.ok(lines.length>20)
 for(const l of lines){assert.ok(l.length>=5.9&&l.length<=34.01);for(let s=0;s<=l.length;s+=.5)assert.ok(pillar(l.x+l.ux*s,l.z+l.uz*s),'through the pillar');assert.ok(Math.hypot(l.x,l.z)<=50.01)}
 const ways=new Set(lines.map(l=>l.ux.toFixed(2)));assert.equal(ways.size,2)
})
test('nothing is laid for a square in another part of town, or where nobody may stand',()=>{
 assert.equal(openWalks({x:900,z:0},()=>true,place).length,0);assert.equal(openWalks({x:0,z:0},()=>false,place).length,0)
})
