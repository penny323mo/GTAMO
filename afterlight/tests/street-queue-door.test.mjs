import test from 'node:test'
import assert from 'node:assert/strict'
import {queueDoor} from '../src/life/standing.ts'
import {emitFront} from '../src/city/shop-fronts.ts'
import {Batch} from '../src/city/architecture.ts'
import {tiles} from '../src/city/shop-stock.ts'
const line={x:0,z:0,ux:1,uz:0,length:60,min:-2,max:2},door=(x,trade,shut=false,z=4)=>({x,z,front:{trade,shut}})
test('a queue starts at an open shop worth waiting for, or not at all',()=>{
 assert.equal(queueDoor(line,20,[door(21,'noodles',true),door(23,'phones'),door(28,'bakery')]),28)
 assert.equal(queueDoor(line,20,[door(21,'noodles',true)]),undefined)
 assert.equal(queueDoor(line,20,[door(40,'cafe')]),undefined,'too far along')
 assert.equal(queueDoor(line,20,[door(20,'cafe',false,30)]),undefined,'across the road')
 assert.equal(queueDoor(line,20,[{x:20,z:4}]),undefined)
})
test('no menu on a chemist and no summer dress on a noodle shop',()=>{
 const seen=trade=>{const used=new Set();for(let seed=1;seed<400;seed++){
  const stock={front:(p,x,y,z,w,h,t)=>used.add(t),quad(){},outside:{front(){},quad(){}}}
  emitFront({x:0,y:0,z:0,width:9,depth:6,height:4,yaw:0,seed:seed*7919,shop:{zh:'甲',pt:'A',trade,front:'glazed',look:0,services:['a','b','c'],tel:'0'}},new Batch(),2,undefined,new Proxy(stock,{get:(o,k)=>k in o?o[k]:()=>{}}))}
  return used}
 const chemist=seen('pharmacy'),noodles=seen('noodles'),clothes=seen('clothes')
 assert.ok(chemist.has(tiles.offer)&&!chemist.has(tiles.menu)&&!chemist.has(tiles.poster2))
 assert.ok(noodles.has(tiles.menu)&&!noodles.has(tiles.poster2));assert.ok(clothes.has(tiles.poster2)&&!clothes.has(tiles.menu))
})
