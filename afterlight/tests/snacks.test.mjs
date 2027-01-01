import test from 'node:test'
import assert from 'node:assert/strict'
import {Snacks} from '../src/life/snacks.ts'
import {dishOf,dishes} from '../src/city/cart-goods.ts'

const cart={x:20,z:0,yaw:0,seed:2}
function street(more={}){
  const said=[],s={cash:100,hp:40,full:0,fed:0,down:false,...more},sim={actors:[],take(a){const i=this.actors.indexOf(a);if(i>=0)this.actors.splice(i,1)}}
  const snacks=new Snacks({room:()=>true,floor:()=>0,cash:()=>s.cash,pay:n=>{s.cash-=n},health:()=>({hp:s.hp,maxHp:100,full:s.full}),feed:m=>{s.fed+=m.heals;s.full=180},away:()=>s.down,note:t=>said.push(t)})
  return {s,sim,said,snacks,at:(x,z,carts=[cart])=>{for(let i=0;i<5;i++)snacks.step(.6,sim,carts,{x,y:0,z})}}
}
test('a seller stands behind the nearest cart, and leaves with it',()=>{
  const g=street();g.at(0,0);assert.equal(g.sim.actors.length,1)
  const who=g.sim.actors[0];assert.ok(who.z<cart.z-1&&Math.abs(who.x-cart.x)<.1)
  assert.equal(g.snacks.offer({x:10,y:0,z:0}),undefined)
  g.at(200,0);assert.equal(g.sim.actors.length,0)
})
test('a bite costs money and gives strength, but only to the hungry with enough in the pocket',()=>{
  const g=street(),dish=dishOf(cart);assert.equal(dish.name,'豬扒包');g.at(0,0)
  const buy=()=>g.snacks.offer({x:20,y:0,z:1.6}).run()
  assert.equal(buy(),true);assert.equal(g.s.cash,100-dish.price);assert.equal(g.s.fed,dish.heals)
  g.s.cash=10;assert.equal(buy(),false);assert.equal(g.s.cash,10)
  g.s.cash=500;g.s.hp=100;assert.equal(buy(),false);assert.equal(g.s.cash,500)
  assert.ok(new Set([0,1,2,3].map(seed=>dishOf({...cart,seed}).name)).size===dishes.length)
})
test('nobody sells from the ground: the cart stays shut for a while',()=>{
  const g=street();g.at(0,0);g.s.down=true;assert.equal(g.snacks.offer({x:20,y:0,z:1.6}),undefined)
  g.at(100,0);assert.equal(g.sim.actors.length,0);g.s.down=false;g.at(0,0);assert.equal(g.sim.actors.length,0)
  for(let i=0;i<60;i++)g.at(0,0);assert.equal(g.sim.actors.length,1)
})
test('a row of carts: the three closest are manned, and the next one along before one gets there',()=>{
  const g=street(),row=[0,1,2,3,4,5].map(i=>({x:i*18,z:0,yaw:0,seed:i}));g.at(-8,0,row);assert.equal(g.sim.actors.length,3)
  for(let x=-8;x<=88;x+=2)g.at(x,3,row)
  assert.ok(g.sim.actors.length<=3);assert.ok(g.snacks.offer({x:90,y:0,z:1.5}));assert.equal(g.snacks.offer({x:0,y:0,z:1.5}),undefined)
})
