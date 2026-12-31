import test from 'node:test'
import assert from 'node:assert/strict'
import {frontage,posts} from '../src/life/standing.ts'
const line={x:10,z:5,ux:.6,uz:.8,length:40,min:-.5,max:.5}
const place=p=>({x:line.x+line.ux*p.along+p.side*line.uz,z:line.z+line.uz*p.along-p.side*line.ux})
test('groups stand off the walking line, facing each other, at arm\'s length',()=>{
  const sizes=new Set(),stances=new Set()
  for(let seed=1;seed<300;seed++){
    const g=posts(line,20,seed*7919,()=>true);sizes.add(g.length)
    for(const p of g){stances.add(p.stance);assert.ok(Math.abs(p.side)>=line.max+.7,'leaves the way free')}
    for(const a of g)for(const b of g)if(a!==b){
      const A=place(a),B=place(b),d=Math.hypot(A.x-B.x,A.z-B.z)
      assert.ok(d>.75&&d<1.2,String(d))
      if(g.length===2)assert.ok(((B.x-A.x)*Math.sin(a.yaw)+(B.z-A.z)*Math.cos(a.yaw))/d>.99,'looks at the friend')
    }
  }
  assert.deepEqual([...sizes].sort(),[1,2,3]);assert.ok(stances.size>=5)
})
test('nobody stands where there is no pavement for it',()=>{
  // Only the walking band itself is pavement.
  const clear=(x,z)=>Math.abs((x-line.x)*line.uz-(z-line.z)*line.ux)<1
  for(let seed=1;seed<60;seed++)assert.equal(posts(line,20,seed*31,clear).length,0)
})
test('a pavement counts as a shopping street only where houses line it',()=>{
  const way={x:0,z:0,ux:1,uz:0,length:40,min:-.5,max:.5}
  const house=(a,b,z)=>({points:[[a,z],[b,z],[b,z+12],[a,z+12]]})
  assert.equal(frontage(way,[]),0)
  assert.equal(frontage(way,[house(-5,45,3)]),1)
  assert.equal(frontage(way,[house(-5,45,20)]),0,'a house across a plaza is not a shop front')
  const half=frontage(way,[house(-10,18,3)])
  assert.ok(half>.4&&half<.75,String(half))
})
