import test from 'node:test'
import assert from 'node:assert/strict'
import {goodsOut} from '../src/city/shop-goods-out.ts'
import {things} from '../src/city/street-things.ts'
import {emitFront} from '../src/city/shop-fronts.ts'
import {Batch} from '../src/city/architecture.ts'
import {bladeSheet} from '../src/render/weathering.ts'
const shop=(seed,trade,front='glazed')=>({zh:'甲',pt:'A',trade,front,look:0,services:['a','b','c'],tel:'0000 0000'})
const fronts=(trade,front,yaw=0)=>Array.from({length:60},(_,i)=>{const list=[];emitFront({x:i*40,y:0,z:0,width:9,depth:6,height:4,yaw,seed:i*7919+3,shop:shop(i,trade,front)},new Batch(),2,undefined,undefined,undefined,list);return list[0]})
test('a shop puts its own kind of goods out, never before the door and never when it is shut',()=>{
 const shops=fronts('noodles','glazed'),list=goodsOut(shops,[])
 assert.ok(list.length>20&&list.length<90,list.length);assert.deepEqual([...new Set(list.map(t=>t.kind))].sort(),['easel','stools'])
 for(const t of list){
  const s=shops.reduce((a,b)=>Math.hypot(b.x-t.x,b.z-t.z)<Math.hypot(a.x-t.x,a.z-t.z)?b:a)
  assert.ok(Math.abs(t.x-s.x)>things[t.kind].u/2+.3,`door blocked ${t.x-s.x}`)
  // Against the front: the back of it touches the wall and most of the pavement stays free.
  const out=t.z-3;assert.ok(out-things[t.kind].v/2>-.02&&out+things[t.kind].v/2<.95,'out '+out)
 }
 assert.equal(goodsOut(fronts('noodles','shut'),[]).length,0);assert.equal(goodsOut(fronts('pawn','glazed'),[]).length,0)
 assert.deepEqual(goodsOut(shops,[]),list,'the same every time')
})
test('goods give way to whatever already stands there and turn with the building',()=>{
 const shops=fronts('fruit','open'),list=goodsOut(shops,[]);assert.ok(list.length>20)
 const posts=list.map(t=>({x:t.x,z:t.z+1,yaw:0,width:.3,depth:.3,height:3})),left=goodsOut(shops,posts)
 for(const t of left)assert.ok(!posts.some(o=>Math.abs(o.x-t.x)<things[t.kind].u/2+.3&&Math.abs(o.z-t.z)<1.1))
 for(const t of goodsOut(fronts('fruit','open',1),[]))assert.ok(Math.abs(t.yaw-1-Math.PI)<1e-9)
})
test('the turf picture tiles without a seam and has both shade and lit blades',()=>{
 const {data,width:n}=bladeSheet().image;let step=0,seam=0,dark=0,lit=0
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=data[(j*n+i)*4];if(v<75)dark++;if(v>150)lit++;const d=Math.abs(v-data[(j*n+(i+1)%n)*4]);step+=d;if(i===n-1)seam+=d}
 assert.ok(seam/n<step/n/n*1.5);assert.ok(dark>n*n*.05&&lit>n*n*.1,`${dark} ${lit}`)
})
