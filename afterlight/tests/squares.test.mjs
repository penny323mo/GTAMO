import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {squares} from '../src/city/squares.ts'
import {things} from '../src/city/street-things.ts'
import {readFrontages} from '../src/roma/frontages.ts'
import {projectToSegment} from '../src/world/types.ts'
const plain=u=>{const b=gunzipSync(readFileSync(new URL(u,import.meta.url)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const city=JSON.parse(Buffer.from(plain('../public/macao.json.gz')).toString()),pack=readFrontages(plain('../public/assets/frontages.bin'))
const box=(x,z,r=130)=>({x0:x-r,x1:x+r,z0:z-r,z1:z+r}),all=()=>true
const lay=b=>squares(city,(x,z)=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1,all,-.162,b)
test('wide pavings get trees, seats and stalls; carriageways, pavements and walking lines stay open',()=>{
 const got=lay(box(-700,40));assert.ok(got.length>25,'only '+got.length)
 for(const k of ['planter','bench','stall'])assert.ok(got.some(t=>t.kind===k),k)
 for(const t of got){const half=Math.hypot(things[t.kind].u,things[t.kind].v)/2
  for(const [list,room] of [[city.roads.filter(r=>!r.tunnel),r=>r.width/2+1.3+half],[city.paths,()=>half]])for(const r of list)for(let i=1;i<r.points.length;i++)
   assert.ok(projectToSegment(t.x,t.z,r.points[i-1],r.points[i]).distance>room(r)-.4,`${t.kind} ${t.x|0},${t.z|0} on ${r.id}`)}
})
test('two tiles that overlap agree about the ground they share',()=>{
 const a=lay(box(-700,40)),b=lay(box(-640,70)),shared=(x,z)=>x>-765&&x<-575&&z>-55&&z<165,key=t=>[t.kind,t.x.toFixed(2),t.z.toFixed(2),t.seed].join()
 const A=a.filter(t=>shared(t.x,t.z)).map(key).sort();assert.ok(A.length>10);assert.deepEqual(A,b.filter(t=>shared(t.x,t.z)).map(key).sort())
})
test('nothing is set down inside the bus terminus or its shelters',()=>{
 for(const t of lay(box(-560,40,160)))for(const [x0,z0,x1,z1] of pack.solids)
  assert.ok(Math.hypot(Math.max(x0-t.x,0,t.x-x1),Math.max(z0-t.z,0,t.z-z1))>things[t.kind].v/2,`${t.kind} ${t.x.toFixed(0)},${t.z.toFixed(0)}`)
})
