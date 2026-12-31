import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from 'three'
import {Loft} from '../src/roma/parked-geometry.ts'
import {fourWheeler} from '../src/roma/parked-cars.ts'
test('the tail lamp of a tall van is one smooth lens, with nothing standing proud of it',()=>{
 for(const q of [1,2]){
  const g=new Loft(q);fourWheeler(g,true,0);const mat=new MeshBasicMaterial({side:DoubleSide}),all=Object.values(g.finish()).filter(Boolean).map(v=>new Mesh(v,mat))
  // Straight across the lamp: no rib may jump out from its neighbours.
  for(const y of [.72,.9,1,1.3]){const z=[];for(let x=.68;x<.8;x+=.008){const h=new Raycaster(new Vector3(x,y,-4),new Vector3(0,0,1),0,4).intersectObjects(all)[0];if(h)z.push(h.point.z)}
   for(let i=2;i<z.length;i++)assert.ok(Math.abs(z[i]-2*z[i-1]+z[i-2])<.012,`tier ${q} height ${y}: ${z.map(v=>v.toFixed(3))}`)}
 }
})
