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
test('a rival with a car corner in the way gets round it to the player',async()=>{
 const {StreetPlay}=await import('../src/life/street-play.ts')
 const car={x:0,y:0,z:0,yaw:0,kind:'car',width:1.82,length:4.48}
 for(const [px,pz,nx,nz] of [[1.3,1.6,.1,3],[-1.3,-1.7,0,-3],[1.3,1,-.6,2.7]]){
  const n={id:7,x:nx,y:0,z:nz},fake={rounding:new Map(),paces:new Map(),give(o,dx,dz){const at={x:o.x+dx,y:0,z:o.z+dz};if(insideVehicle(at,[car]))return false;o.x=at.x;o.z=at.z;return true}}
  let t=0
  for(;t<6;t+=1/60){
   const dx=px-n.x,dz=pz-n.z,gap=Math.hypot(dx,dz);if(gap<1.25)break
   if(!fake.give(n,dx/gap*1.5/60,dz/gap*1.5/60))StreetPlay.prototype.skirt.call(fake,n,dx/gap,dz/gap,1/60)
  }
  assert.ok(t<4,`from ${nx},${nz} still ${Math.hypot(px-n.x,pz-n.z).toFixed(2)} m away`)
 }
})
