import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {MeshStandardMaterial} from 'three'
import * as THREE from 'three/webgpu'
import {seamless,weather} from '../src/render/weathering.ts'
import {allowDepth} from '../src/roma/shop-depth.ts'
import {drawGoods,goodsAt,goodsOrder,loadGoods,withGoods} from '../src/city/goods-picture.ts'

test('the weather sheet repeats without a seam',()=>{
 const f=seamless(9,5,14)
 for(let k=0;k<40;k++){const t=k/40;assert.ok(Math.abs(f(0,t)-f(.999999,t))<1e-3,'seam along');assert.ok(Math.abs(f(t,0)-f(t,.999999))<1e-3,'seam up')}
})
test('only a renderer with node materials gets weathered walls',()=>{
 const had=globalThis.document;globalThis.document={}
 try{
  allowDepth(undefined);assert.equal(weather(new MeshStandardMaterial()).colorNode,undefined)
  allowDepth(THREE.TSL);const m=weather(new MeshStandardMaterial());assert.ok(m.colorNode,'wall left clean');assert.ok(m.roughnessNode)
 }finally{allowDepth(undefined);if(had===undefined)delete globalThis.document;else globalThis.document=had}
})
test('every modelled wall has its own place on the sheet',()=>{
 const seen=new Set();for(const g of goodsOrder){const [x,y,w,h]=goodsAt(g);assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1);seen.add(x+','+y)}
 assert.equal(seen.size,goodsOrder.length)
 const d=readFileSync(new URL('../public/assets/goods.webp',import.meta.url));assert.equal(d.toString('ascii',8,12),'WEBP');assert.ok(d.length<1e6,'sheet too heavy for a phone')
})
test('a shop painted before the sheet lands is painted again, a closed one is not',async()=>{
 const f=globalThis.fetch,b=globalThis.createImageBitmap,sheet={width:2736,height:1368};let open=0,closed=0
 globalThis.fetch=async()=>({ok:true,blob:async()=>({})});globalThis.createImageBitmap=async()=>sheet
 try{
  withGoods(()=>open++);withGoods(()=>closed++)();assert.equal(open,0)
  await loadGoods();assert.equal(open,1);assert.equal(closed,0);withGoods(()=>open++);assert.equal(open,2)
  const calls=[];drawGoods({drawImage:(...a)=>calls.push(a)},sheet,'watches',0,0,512,256)
  const [,x,y,w,h]=calls[0];assert.ok(x>2052&&x+w<2736&&y>1026&&y+h<1368)
 }finally{globalThis.fetch=f;globalThis.createImageBitmap=b}
})
test('the release seal accepts every file in the public assets',()=>{
 const seal=readFileSync(new URL('../tools/seal.mjs',import.meta.url),'utf8'),[,body]=seal.match(/if\(!\/(.+)\/\.test\(name\)\)/),rule=new RegExp(body)
 for(const f of readdirSync(new URL('../public/assets/',import.meta.url)))if(!f.startsWith('.'))assert.match('assets/'+f,rule)
})
test('flower and fruit trays show a part inside their own wall',()=>{
 const calls=[],sheet={width:2736,height:1368},[u,v,a,b]=goodsAt('fruit')
 drawGoods({drawImage:(...x)=>calls.push(x)},sheet,'fruit',0,0,256,128,[.02,.58,.5,.41])
 const [,x,y,w,h]=calls[0];assert.ok(x>u*2736&&x+w<(u+a)*2736&&y>(v+b/2)*1368&&y+h<(v+b)*1368,calls[0].slice(1).join())
})
