import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial} from 'three'
import {gableWalls} from '../src/roma/gable-walls.ts'
import {dressGables,stackAt} from '../src/roma/gables.ts'
const big=(x,z)=>gableWalls.filter(([a,,out,nx,nz,cols])=>{const u=a+cols*1.5;return Math.hypot(u*nz+out*nx-x,-u*nx+out*nz-z)<6})
test('the bare wall that closes the view down the avenue has windows on most storeys',()=>{
 const walls=big(-9,-257);assert.ok(walls.length>=1)
 const [,low,,,,cols,mask]=walls[0];assert.ok(low>3&&cols>=11&&mask.length>=12)
 const empty=mask.reduce((n,m)=>n+m.toString(2).replaceAll('0','').length,0);assert.ok(empty>cols*mask.length*.8)
 assert.ok(new Set(Array.from({length:cols},(_,c)=>stackAt(walls[0],c))).size>=3)
})
test('windows stand just proud of their own wall, only in empty cells, and face outwards',()=>{
 for(const wall of [...gableWalls.slice(0,30),...gableWalls.filter(w=>w[7]||w[5]>24)]){
  const [from,low,out,nx,nz,cols,mask,foot]=wall,{meshes}=dressGables(new MeshBasicMaterial(),[wall]),p=meshes[0].geometry.attributes.position,n=meshes[0].geometry.attributes.normal
  for(let i=0;i<p.count;i+=4){
   let u=0,y=0;for(let k=0;k<4;k++){const x=p.getX(i+k),z=p.getZ(i+k);assert.ok(Math.abs(x*nx+z*nz-out-.03)<.01);u+=(x*nz-z*nx)/4;y+=p.getY(i+k)/4}
   assert.ok(n.getX(i)*nx+n.getZ(i)*nz>.99);const c=Math.floor((u-from)/3),r=Math.floor((y-low)/3.2);assert.ok(c>=0&&c<cols&&cols<=30&&(r<0?foot:mask[r])>>>c&1,`${c},${r}`)
  }
 }
})
test('all of it costs two draws and no more than the budget',()=>{
 const {meshes}=dressGables(new MeshBasicMaterial());assert.equal(meshes.length,2)
 const n=meshes.reduce((s,m)=>s+m.geometry.index.count/3,0);assert.ok(n<140000,String(n))
})
