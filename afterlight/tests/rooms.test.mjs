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
