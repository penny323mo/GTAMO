import test from 'node:test'
import assert from 'node:assert/strict'
import {carriedOn} from '../src/render/fork-edges.ts'
import {Carriageways,PavementEdge} from '../src/render/pavement-edge.ts'
import {readFileSync} from 'node:fs'
const way=(id,points,nodes,kind='residential',width=7)=>({id,points,nodes,kind,width,zh:'',pt:'',layer:0})
test('two ways end to end carry one kerb on, a third arm stops that',()=>{
  const a=way(1,[[0,0],[10,0]],[1,2]),b=way(2,[[10,0],[18,5]],[2,3]),sa=new Float32Array(1),sb=new Float32Array(1),flat=new Map([[a,sa],[b,sb]])
  const forks=new Map([[a,new Set([sb])],[b,new Set([sa])]]),on=carriedOn(flat,new Map([[1,2],[2,2],[3,2]]),forks)
  assert.deepEqual(on.get(a).after,[18,5]);assert.deepEqual(on.get(b).before,[0,0]);assert.equal(forks.get(a).size,0)
  assert.equal(carriedOn(flat,new Map([[1,2],[2,3],[3,2]]),new Map()).size,0)
})
test('a street that goes no further is shut, a driveway or a gap in the map is not',()=>{
  const a=way(1,[[0,0],[10,0]],[1,2]),n=new Map([[1,2],[2,1]]),s=new Float32Array(1)
  assert.deepEqual(carriedOn(new Map([[a,s]]),n,new Map()).get(a).shut,[false,true])
  assert.equal(carriedOn(new Map([[way(1,a.points,a.nodes,'service'),s]]),n,new Map()).size,0)
  assert.equal(carriedOn(new Map([[a,s]]),n,new Map(),x=>x>12).size,0)
})
test('the paving runs round a bend without notches on either side',()=>{
  // The same sums as the avenue: a tangent at each end, the start of a piece of the opposite sign to its end.
  const p=[[0,0],[4,0],[7,1.6],[8.6,4.6],[8.6,9]].map(([x,z])=>[x+9000,z+9000]),r=way(1,p,[1,2,3,4,5]),edge=3.5,e=new PavementEdge(new Carriageways([r]))
  const turn=(a,b,c)=>{const x=b[0]-a[0],z=b[1]-a[1],X=c[0]-b[0],Z=c[1]-b[1];return Math.tan(Math.atan2(x*Z-z*X,x*X+z*Z)/2)}
  for(let i=1;i<p.length;i++)for(const s of [-1,1]){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),t0=i>1?-turn(p[i-2],a,b):undefined,t1=i<p.length-1?turn(a,b,p[i+1]):undefined
    e.add(r,a,(b[0]-a[0])/l,(b[1]-a[1])/l,s,edge,0,l,t0,t1)}
  // The outer end of every joint is where the two pieces meet: both must have a corner there.
  const q=e.walk,corners=Array.from({length:q.xyz.length/3},(_,k)=>[q.xyz[k*3],q.xyz[k*3+2]])
  for(let i=1;i<p.length-1;i++)for(const s of [-1,1]){
    const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,t=turn(a,b,p[i+1]),d=edge+2.29,x=b[0]-s*d*t*u-s*d*v,z=b[1]-s*d*t*v+s*d*u
    assert.ok(corners.filter(c=>Math.hypot(c[0]-x,c[1]-z)<.03).length>=2,`bend ${i}, side ${s}`)
  }
  const src=readFileSync(new URL('../src/render/avenue.ts',import.meta.url),'utf8');assert.match(src,/from\+=s\*mitre\(prior,a,b\)/);assert.match(src,/to-=s\*mitre\(a,b,next\)/)
})
