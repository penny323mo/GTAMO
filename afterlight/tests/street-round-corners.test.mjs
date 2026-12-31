import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roundCorners,rounding} from '../src/render/kerb-corners.ts'
/** Four kerbs of a crossroads: streets 7 m wide along x and along z, meeting at 0,0. */
const cross=()=>{const run=(a,u,v,s,from,to)=>({a,u,v,s,edge:3.5,from,to});return [
 ...[-1,1].flatMap(s=>[run([-40,0],1,0,s,0,36.5),run([-40,0],1,0,s,43.5,80)]),
 ...[-1,1].flatMap(s=>[run([0,-40],0,1,s,0,36.5),run([0,-40],0,1,s,43.5,80)])]}
test('each block at a crossroads turns on a radius, and its kerb has no gap',()=>{
 const runs=cross(),corners=roundCorners(runs);assert.equal(corners.length,4)
 for(const c of corners){
  assert.ok(c.radius>1.5&&c.radius<=rounding.most)
  // Stones run on from one another, and touch the straight kerbs they join.
  for(let i=1;i<c.chords.length;i++){const p=c.chords[i-1],q=c.chords[i];assert.ok(Math.hypot(p.a[0]+p.u*p.length-q.a[0],p.a[1]+p.v*p.length-q.a[1])<1e-6)}
  const last=c.chords.at(-1),tips=[c.chords[0].a,[last.a[0]+last.u*last.length,last.a[1]+last.v*last.length]]
  const ends=c.runs.flatMap(r=>[r.from,r.to].map(l=>[r.a[0]+l*r.u-r.s*r.edge*r.v,r.a[1]+l*r.v+r.s*r.edge*r.u]))
  for(const t of tips)assert.ok(ends.some(e=>Math.hypot(e[0]-t[0],e[1]-t[1])<1e-6),'a hole between the bend and the straight')
  // The pavement stays inside the block and the freed ground outside is road.
  for(const k of c.chords){const x=k.a[0]+k.u*k.length/2-k.s*.5*k.v,z=k.a[1]+k.v*k.length/2+k.s*.5*k.u;assert.ok(Math.abs(x)>3.5&&Math.abs(z)>3.5)}
  assert.ok(Math.abs(Math.abs(c.patch[0][0])-3.5)<1e-6&&Math.abs(Math.abs(c.patch[0][1])-3.5)<1e-6)
 }
})
test('kerbs that stop at a crossing or face each other are left alone',()=>{
 const far=cross().map(r=>r.from===0?{...r,to:32}:{...r,from:48}),before=far.map(r=>[r.from,r.to]);assert.equal(roundCorners(far).length,0);assert.deepEqual(far.map(r=>[r.from,r.to]),before)
 const line=[{a:[0,0],u:1,v:0,s:1,edge:3.5,from:0,to:20},{a:[0,0],u:1,v:0,s:1,edge:3.5,from:20.2,to:40}];assert.equal(roundCorners(line).length,0)
})
import {Carriageways} from '../src/render/pavement-edge.ts'
const road=(id,width,points,kind='primary')=>({id,width,points,kind,lanes:2,layer:0,nodes:points.map((_,i)=>id*10+i)})
test('a bus lane flush with a street belongs to it; a side street and a far lane do not',()=>{
 const main=road(1,10,[[0,0],[100,0]]),lane=road(2,3.8,[[5,-6.2],[95,-6.2]],'service'),far=road(3,3.8,[[5,12],[95,12]],'service'),side=road(4,6,[[50,3],[50,70]],'service')
 const ways=new Carriageways([main,lane,far,side])
 assert.ok(ways.beside(lane));assert.ok(!ways.beside(far));assert.ok(!ways.beside(side));assert.ok(!ways.beside(main))
 assert.ok(ways.yields(50,4,side)&&!ways.yields(50,4,main),'traffic wears the wider street')
})
