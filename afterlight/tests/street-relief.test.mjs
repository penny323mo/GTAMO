import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,MeshStandardMaterial} from 'three'
import {Carriageways,PavementEdge,pavement,pavementHeight,pavementLift} from '../src/render/pavement-edge.ts'
import {atOnce} from '../src/render/steps.ts'
import {RoadWear,busStopMarks,cells,roadMarks} from '../src/render/road-wear.ts'

const X=9000,road=(id,points,extra={})=>({id,points:points.map(([x,z])=>[x+X,z+X]),nodes:points.map((_,i)=>id*100+i),width:7,lanes:2,oneway:true,kind:'secondary',...extra})
const long=road(1,[[0,0],[60,0]])
function edge(roads,s=1,from=0,to=60){
 const p=new PavementEdge(new Carriageways(roads)),g=new Group();p.add(roads[0],roads[0].points[0],1,0,s,3.5,from,to);atOnce(p.emit(g,new MeshStandardMaterial()));return {p,g}
}
test('the pavement stands above the road, falls gently back and drops at open ends',()=>{
 const {p}=edge([long]),at=(l,d)=>pavementLift(X+l,X+3.5+d)
 assert.ok(Math.abs(at(30,.2)-pavement.top)<.001);assert.ok(at(30,1.2)>.03&&at(30,1.2)<at(30,.5));assert.equal(at(30,-.1),0);assert.equal(at(30,2.6),0)
 assert.ok(at(.05,.2)<.03,'the kerb is dropped where the street opens')
 for(let d=0;d<2.3;d+=.05)assert.ok(Math.abs(pavementHeight(d+.05,2.3,1)-pavementHeight(d,2.3,1))<.01)
 p.dispose();assert.equal(at(30,.2),0)
})
test('a pavement never spreads over the next carriageway, and faces up on both sides',()=>{
 const near=road(2,[[0,8.4],[60,8.4]])
 const {p,g}=edge([long,near])
 for(let l=2;l<58;l++)for(let d=1.41;d<2.4;d+=.1)assert.equal(pavementLift(X+l,X+3.5+d),0)
 assert.ok(pavementLift(X+30,X+3.7)>.1);p.dispose()
 for(const s of [-1,1]){
  const {p,g}=edge([long],s)
  for(const m of g.children){const n=m.geometry.getAttribute('normal');for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>-.01,m.name)}
  p.dispose()
 }
 assert.ok(g.children.length)
})
test('covers and repairs are repeatable, lie inside the road and keep clear of crossings',()=>{
 const r=road(77,[[0,0],[90,0],[90,80]]),marks=roadMarks(r,()=>[6.5,70])
 assert.deepEqual(marks,roadMarks(r,()=>[6.5,70]));assert.ok(marks.length>5)
 for(const m of marks){assert.ok(cells[m.cell]);if(m.z-X<4)assert.ok(m.x-X>=6.5&&Math.abs(m.z-X)<=3.5,JSON.stringify(m))}
})
test('BUS STOP is painted in the kerb lane beside its stop, once',()=>{
 const stop={id:1,zh:'',pt:'',p:[X+30,X-5]},marks=busStopMarks([stop,{...stop,id:2,p:[X+32,X-5]}],[long])
 assert.equal(marks.length,1);assert.ok(marks[0].z<X&&marks[0].z>X-3.5);assert.ok(Math.abs(marks[0].yaw-Math.PI/2)<.01)
})
test('wheel tracks cover each lane and fade at a junction',()=>{
 const w=new RoadWear();w.lanes(long,[0,0],true,false);assert.equal(w.empty,false)
 const alpha=w.rgb.filter((_,i)=>i%4===3);assert.equal(Math.min(...alpha),0);assert.equal(Math.max(...alpha),1)
})
