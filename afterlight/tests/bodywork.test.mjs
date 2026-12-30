import test from 'node:test'
import assert from 'node:assert/strict'
import {insideVehicle} from '../src/life/bodywork.ts'
test('somebody inside a car is shown the shortest way out, at any heading',()=>{
 for(let yaw=-3;yaw<3.2;yaw+=.37)for(const [side,along] of [[.5,0],[-.4,1],[.1,2.2],[0,-2.1],[-.8,-1.5]]){
  const s=Math.sin(yaw),k=Math.cos(yaw),car={x:10,y:0,z:-4,yaw,kind:'car',width:1.82,length:4.48}
  const at={x:10+k*side+s*along,y:0,z:-4-s*side+k*along}
  let out=insideVehicle(at,[car]);assert.ok(out&&out.depth<1.3)
  at.x+=out.x*(out.depth+.01);at.z+=out.z*(out.depth+.01)
  assert.equal(insideVehicle(at,[car]),undefined)
 }
 const car={x:0,y:0,z:0,yaw:0,kind:'car'}
 assert.equal(insideVehicle({x:1.6,y:0,z:0},[car]),undefined,'beside it');assert.equal(insideVehicle({x:0,y:5,z:0},[car]),undefined,'on the bridge above')
})
