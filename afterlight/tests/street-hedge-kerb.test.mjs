import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial} from 'three'
import {hedgeCoat} from '../src/city/leaf-sprays.ts'
import {lacquer,mirror} from '../src/render/reflections.ts'
import {PavementEdge,pavement} from '../src/render/pavement-edge.ts'
import {walkFloor} from '../src/world/walks.ts'
test('a clipped hedge keeps its cut shape under the leaves, whichever way it runs',()=>{
 for(const yaw of [0,1.1]){
  const h={x:40,z:-12,yaw,run:5,half:1,low:.3,high:.75},g=hedgeCoat([h],7),p=g.getAttribute('position'),n=g.getAttribute('normal');let top=0
  for(let i=0;i<p.count;i++){
   const dx=p.getX(i)-h.x,dz=p.getZ(i)-h.z,a=dx*Math.cos(yaw)-dz*Math.sin(yaw),l=dx*Math.sin(yaw)+dz*Math.cos(yaw),y=p.getY(i)
   assert.ok(Math.abs(a)<1.24&&Math.abs(l)<5.24,`${a} ${l}`);assert.ok(y>.05&&y<1,'height '+y)
   assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-4);if(y>.74)top++
  }
  assert.ok(top>p.count*.2,`top ${top} of ${p.count}`);assert.ok(g.index.count/3<1800,"ten metres of hedge cost "+g.index.count/3)
  const under=hedgeCoat([{...h,under:.8}],7);assert.ok(under.index.count<g.index.count*.6,'hidden leaves are not drawn')
 }
})
test('without the finished renderer car paint is left as it was',()=>{
 const m=new MeshStandardMaterial({vertexColors:true});assert.equal(mirror.level,1);assert.equal(lacquer(m),false);assert.equal(m.vertexColors,true);assert.equal(m.emissiveNode,undefined)
})
test('a kerb drops to the road at an open end, but is cut square where the next street has laid its own paving',()=>{
 // Rua de Roma's own corner paving lies east of the avenue, south of its mouth.
 const ends=from=>{const e=new PavementEdge({covers:()=>false});e.add({id:1,width:7},[3.5,0],0,1,-1,0,from,from+9)
  const y=[];for(let i=0;i<e.kerb.xyz.length;i+=3)if(Math.abs(e.kerb.xyz[i+2]-from)<1e-6)y.push(e.kerb.xyz[i+1]);return Math.max(...y)}
 let met=0,open=0
 for(let z=-60;z<400;z+=.5){const beside=walkFloor(4.12,z+.05)!==undefined,y=ends(z);if(beside){met++;assert.ok(Math.abs(y-pavement.top)<1e-6)}else{open++;assert.ok(y<.02)}}
 assert.ok(met>3&&open>3,met+' '+open)
})
