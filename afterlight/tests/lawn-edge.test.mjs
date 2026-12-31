import assert from 'node:assert/strict'
import {test} from 'node:test'
import {edging,lawnEdge,lawnRuns} from '../src/render/lawn-edge.ts'
const yes=()=>true,square=[[0,0],[10,0],[10,10],[0,10]],within=(x,z)=>x>0&&x<10&&z>0&&z<10
test('a lawn is edged all round, outwards, in either winding',()=>{
 for(const ring of [square,[...square].reverse()]){
  const runs=lawnRuns([ring],yes,yes,within);assert.equal(runs.length,4)
  for(const {a,b,nx,nz} of runs)assert.ok(!within((a[0]+b[0])/2+nx*.3,(a[1]+b[1])/2+nz*.3))
  assert.ok(Math.abs(runs.reduce((s,{a,b})=>s+Math.hypot(b[0]-a[0],b[1]-a[1]),0)-40)<1e-6)
 }
})
test('no edging crosses a road or runs between two lawns, and far lawns cost nothing',()=>{
 const gap=lawnRuns([square],(x)=>x<4||x>6,yes,within);assert.equal(gap.length,6)
 for(const {a,b} of gap)if(Math.abs(a[1]-b[1])<.01)assert.ok(Math.max(a[0],b[0])<=5||Math.min(a[0],b[0])>=5)
 assert.equal(lawnRuns([square],yes,yes,(x,z)=>x>0&&x<20&&z>0&&z<10).length,3)
 assert.equal(lawnEdge([square],yes,()=>false,within),undefined)
})
test('edging is a step a shoe clears, blades catch light from above on both faces',()=>{
 const [stone,turf]=lawnEdge([square],yes,yes,within).children
 stone.geometry.computeBoundingBox();const b=stone.geometry.boundingBox
 assert.ok(b.max.y<=edging.top&&b.min.x>-.12&&b.max.x<10.12)
 const n=turf.geometry.attributes.normal,p=turf.geometry.attributes.position;for(let i=0;i<n.count;i++)assert.equal(n.getY(i),1)
 assert.equal(p.count%6,0);assert.ok(p.count/3/40<30,'triangles a metre '+p.count/120)
})
