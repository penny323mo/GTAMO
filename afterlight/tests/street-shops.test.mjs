import test from 'node:test'
import assert from 'node:assert/strict'
import {shopAt,variety} from '../src/city/trades.ts'
import {Batch} from '../src/city/architecture.ts'
import {backOf,emitFront,emitReturn} from '../src/city/shop-fronts.ts'
import {StockFaces} from '../src/city/shop-stock.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
test('no shop name comes back within 120 metres, and a place keeps its shop',()=>{
 assert.ok(variety>1500)
 const at=[];for(let x=0;x<420;x+=7)for(let z=0;z<420;z+=7)at.push([x-300,z+90,shopAt(x-300,z+90).zh])
 const seen=new Map()
 for(const [x,z,n] of at){for(const [a,b] of seen.get(n)??[])assert.ok(Math.hypot(a-x,b-z)>120,n);seen.set(n,[...(seen.get(n)??[]),[x,z]])}
 assert.ok(seen.size>1000);assert.deepEqual(shopAt(14.2,42),shopAt(14.3,42.1))
 assert.ok(at.slice(0,60).every((s,i,l)=>!i||s[2].slice(0,2)!==l[i-1][2].slice(0,2)))
})
test('made-up numbers cannot be dialled in Macau and every way of trading occurs',()=>{
 const all=Array.from({length:900},(_,i)=>shopAt(i*3.5,i*17.5))
 assert.ok(all.every(s=>/^0\d{3} \d{4}$/.test(s.tel)))
 assert.deepEqual([...new Set(all.map(s=>s.front))].sort(),['arcade','glazed','open','shut']);assert.equal(new Set(all.map(s=>s.look)).size,14)
})
test('a shop has depth behind the glass, closes its front to walkers and gets lighter with distance',()=>{
 for(let i=0;i<60;i++){
  const shop=shopAt(i*3.5,0),p={x:0,z:0,yaw:0,width:5+i%8,depth:8,height:20,seed:i*977+3,shop},walls=[],stock=new StockFaces()
  const size=d=>{const b=new Batch();emitFront(p,b,d,undefined,d===2?stock:undefined,d===2?walls:undefined,[]);const parts=b.pack();for(const q of parts)assert.ok(q.matrices.every(Number.isFinite));return parts.reduce((n,q)=>n+q.colors.length/3,0)}
  const near=size(0),mid=size(1),far=size(2);assert.ok(near>=mid&&mid>=far&&far<24,`${near} ${mid} ${far}`);assert.ok(near<190,String(near))
  assert.ok(stock.count+stock.outside.count>=(shop.front==='shut'?1:3))
  if(shop.front!=='arcade')assert.ok(walls.some(w=>w.width>=p.width-.01&&w.z>3.2))
 }
 const b=new Batch();emitReturn({x:0,z:0,yaw:0,seed:5},-3,3,b,0,new StockFaces());assert.ok(b.pack().length)
})
test('shops along one mapped block all differ',()=>{
 const ring=[[0,0],[0,18],[90,18],[90,0]],block=createFootprintBlock([{id:77,kind:'commercial',height:24,points:[...ring,ring[0]]}],[{id:1,kind:'residential',width:8,points:[[-20,26],[120,26]],nodes:[1,2],layer:0}],{x:40,y:2,z:24},undefined,true)
 assert.ok(block.shops.length>=4,String(block.shops.length));assert.equal(new Set(block.shops.map(s=>s.zh)).size,block.shops.length);block.update({x:0,y:2,z:30},1);block.dispose()
})
test('a closed shop has a roller to every three metres and notices of their own size on it',()=>{
 let shops=0,notices=0
 for(let i=0;i<400;i++){
  const shop=shopAt(i*3.5,0);if(shop.front!=='shut')continue
  shops++
  const width=4+i%7,stock=new StockFaces();emitFront({x:0,z:0,yaw:0,width,depth:8,height:20,seed:i*977+3,shop},new Batch(),0,undefined,stock)
  const at=stock.outside.at,quads=[]
  for(let q=0;q<at.length;q+=12){const x=[0,3,6,9].map(k=>at[q+k]),y=[1,4,7,10].map(k=>at[q+k]);quads.push({l:Math.min(...x),r:Math.max(...x),w:Math.max(...x)-Math.min(...x),low:Math.min(...y),h:Math.max(...y)-Math.min(...y)})}
  const rollers=quads.filter(q=>q.low===0&&q.w>1),papers=quads.filter(q=>q.low>1&&q.low<2&&q.h<.85&&q.w>.2&&q.w<.9)
  assert.ok(rollers.length&&rollers.every(q=>q.w<4.7),width+' m wide, one roller of '+Math.max(...rollers.map(q=>q.w)))
  assert.ok(papers.length>0);notices+=papers.length
  for(const q of papers)assert.ok(q.l>-width/2&&q.r<width/2,'paper off the shop')
 }
 assert.ok(shops>10);assert.ok(notices/shops>1.4)
})
test('walls between shops come in sixteen kinds and no two that touch are alike',()=>{
 const seen=new Set();let pairs=0
 const kinds=(p,l,r)=>{const s=new StockFaces();emitReturn(p,l,r,new Batch(),0,s);const uv=s.outside.uv,out=[];for(let q=0;q<uv.length;q+=8)if(uv[q+5]<.251)out.push(Math.floor((uv[q]+uv[q+2])*4)+(uv[q+5]<.126?8:0));return out}
 for(let i=0;i<60;i++)for(const yaw of [0,1.3]){
  const at=k=>({x:Math.cos(yaw)*k*9+i*31,z:-Math.sin(yaw)*k*9+i*17,yaw,seed:i*37+k})
  const right=kinds(at(0),2.6,4.5),left=kinds(at(1),-4.5,-2.6),own=kinds(at(0),-4.5,-2.6)
  assert.equal(right.length,1);assert.equal(left.length,1);for(const k of [...right,...left])seen.add(k)
  assert.notEqual(right[0],left[0]);assert.notEqual(right[0],own[0]);pairs++
 }
 assert.equal(seen.size,16,[...seen].join());assert.equal(pairs,120)
 const wide=kinds({x:40,z:9,yaw:0,seed:4},-4.5,4.5);assert.ok(wide.length===3&&new Set(wide).size===3)
})
test('the same wall seldom comes back within twenty five metres',()=>{
 let near=0,same=0;for(const yaw of [0,.42,1.3,1.57,2.1])for(let a=0;a<40;a++)for(let b=1;b<4;b++){
  const at=k=>backOf({x:a*13.7+Math.cos(yaw)*k*7.3,z:a*5.9-Math.sin(yaw)*k*7.3,yaw},3)
  near++;if(at(0)===at(b))same++
 }
 assert.ok(same/near<.11,'repeats '+same/near)
})
