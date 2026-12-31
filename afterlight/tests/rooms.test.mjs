import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Rooms,roomKinds} from '../src/city/rooms.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Frontages,deskReach,readFrontages} from '../src/roma/frontages.ts'
import {boards} from '../src/roma/nape-offices-wraps.ts'
test('every kind of room stays between its walls, behind the glass and under the ceiling',()=>{
 for(const [i,kind] of roomKinds.entries()){
  const seen=[],r=new Rooms();r.add((a,y,d)=>{seen.push([a,y,d]);return [a,y,d]},2,7,.1,4.2,.8,4.4,kind,i)
  assert.ok(r.count>=30)
  for(const [a,y,d] of seen)assert.ok(a>=2-1e-6&&a<=7+1e-6&&y>=.1-1e-6&&y<=4.2+1e-6&&d>=.8-1e-6&&d<=5.2+1e-6,kind+' '+[a,y,d])
 }
})
test('pictures on a hoarding keep clear of its gate, its notices and each other',()=>{
 for(const [length,gate] of [[60,0],[48,-8.6],[30,0]]){
  const list=boards(length,gate);if(length>40)assert.ok(list.length>=3,length+': '+list.length)
  for(const [i,a] of list.entries()){
   assert.ok(Math.abs(a)+3.2<length/2);assert.ok(a+3.2<gate-4.8||a-3.2>gate+10.3)
   if(i)assert.ok(a-list[i-1]>=6.7)
  }
 }
})
test('wide street-level panes of the landmark fronts open into rooms, inside their own building',()=>{
 const raw=gunzipSync(readFileSync('public/assets/frontages.bin')),pack=readFrontages(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
 const {buildings}=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz'))),b=buildings.map(q=>({...q,points:q.points}))
 const count=f=>{let n=0;f.traverse(m=>{if(m.isMesh)n+=m.geometry.index.count/3});return n}
 const rooms=new Rooms(),shut=new Frontages(b,pack),open=new Frontages(b,pack,deskReach,rooms)
 const gone=count(shut)-count(open)
 assert.ok(gone>=60,gone+' triangles of dark glass replaced');assert.ok(rooms.count>=gone*10)
 shut.dispose();open.dispose()
})
test('the sides of the Hang Kei block are shops with rooms, and no two alike stand next to each other',async()=>{
 const {createHangKei}=await import('../src/roma/hang-kei.ts'),{readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib')
 const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),calls=[]
 const kit=createHangKei(city.buildings,{add:(f,l,r,floor,top,glass,depth,kind,seed)=>calls.push({at:f((l+r)/2,1,0),wide:r-l,kind,seed})})
 assert.ok(calls.length>=8,String(calls.length))
 assert.ok(calls.every(c=>c.wide>3&&c.at.every(Number.isFinite)))
 for(let i=1;i<calls.length;i++)assert.notEqual(calls[i].kind,calls[i-1].kind)
 assert.equal(new Set(calls.map(c=>c.seed)).size,calls.length)
 // Still solid: nobody walks through the glass.
 for(const {at:[x,,z]} of calls)assert.ok(kit.colliders.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.width/2+.1&&Math.abs(dx*s+dz*c)<b.depth/2+.1}),x+','+z)
})
test('each kind of shop has a back wall of its own on the sheet, clear of the floors and fittings',()=>{
 const spans=uv=>{const out=[];for(let k=0;k<uv.length;k+=12){const q=uv.slice(k,k+12),u=q.filter((_,i)=>!(i%2)),v=q.filter((_,i)=>i%2);out.push([Math.min(...u),Math.max(...u),Math.min(...v),Math.max(...v)])}return out}
 const walls=new Map(),fittings=[]
 for(const kind of roomKinds){
  const r=new Rooms();r.add((a,y,d)=>[a,y,d],0,6,0,3,0,4,kind)
  const [back,...rest]=spans([...r.cells.values()][0].uv);walls.set(kind,back);fittings.push(...rest)
 }
 const meet=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2]
 for(const [kind,a] of walls){
  assert.ok(a.every(n=>n>=0&&n<=1),kind+' off the sheet: '+a)
  assert.ok(!fittings.some(b=>meet(a,b)),kind+' drawn over the floors and fittings')
  for(const [other,b] of walls)assert.ok(other===kind||!meet(a,b),kind+' shares its wall with '+other)
 }
})
