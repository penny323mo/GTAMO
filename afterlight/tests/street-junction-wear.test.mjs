import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as wear from '../src/render/road-wear.ts'
import {Rooms} from '../src/city/rooms.ts'
import * as fronts from '../src/roma/frontages.ts'
import {readHatch,readVan} from '../src/actors/sedan.ts'
test('a junction shows turning wheels and covers, all on the carriageway and clear of its zebra',()=>{
 const on=(x,z)=>(Math.abs(x)<5||Math.abs(z)<5)&&Math.hypot(x,z+9)>4.5
 let turns=0,covers=0
 for(let seed=1;seed<40;seed++){
  const marks=wear.jointMarks([0,0],5,seed,on)
  for(const m of marks){assert.ok(on(m.x,m.z));if(m.cell==='turn')turns++;if(m.cell==='round'||m.cell==='cover')covers++}
  assert.deepEqual(marks,wear.jointMarks([0,0],5,seed,on),'the same street every time')
 }
 assert.ok(turns>25,String(turns));assert.ok(covers>60,String(covers))
 assert.equal(wear.jointMarks([0,0],5,3,()=>false).length,0)
})
test('the walls of a room keep off the piers beside its window, while the pane still fills the opening',()=>{
 const rooms=new Rooms();rooms.add((u,y,d)=>[u,y,d],0,4,0,3,0,4,'bank',1)
 const cell=[...rooms.cells.values()][0],xs=a=>a.filter((_,i)=>i%3===0)
 assert.ok(Math.min(...xs(cell.at))>=.01&&Math.max(...xs(cell.at))<=3.99);assert.equal(Math.min(...xs(cell.pane)),0);assert.equal(Math.max(...xs(cell.pane)),4)
})
test('only strong rose stone is dulled, and it stays as bright',()=>{
 const c=new Uint8Array([200,60,80,255, 200,190,180,255, 190,90,20,255]),d=fronts.dusty(c),y=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]
 assert.ok(d[0]-d[1]<100);assert.ok(Math.abs(y(c,0)-y(d,0))<2);assert.deepEqual([...d.slice(4)],[...c.slice(4)]);assert.equal(c[0],200)
})
/** How far a skin triangle lies outside the point, seen from the left. */
const depth=(shapes,z,y)=>{let best=-9;for(const s of shapes){const p=s.p;for(let i=0;i<s.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>s.index[i+k]*3);if(p[a]<.5||p[b]<.5||p[c]<.5)continue
 const D=(p[b+1]-p[c+1])*(p[a+2]-p[c+2])+(p[c+2]-p[b+2])*(p[a+1]-p[c+1]);if(Math.abs(D)<1e-9)continue
 const u=((p[b+1]-p[c+1])*(z-p[c+2])+(p[c+2]-p[b+2])*(y-p[c+1]))/D,v=((p[c+1]-p[a+1])*(z-p[c+2])+(p[a+2]-p[c+2])*(y-p[c+1]))/D,w=1-u-v
 if(u<-1e-3||v<-1e-3||w<-1e-3)continue;best=Math.max(best,u*p[a]+v*p[b]+w*p[c])}}return best}
const from=process.env.SHELLS??new URL('../public/assets/',import.meta.url).pathname
for(const [name,read,z] of [['hatch',readHatch,-.372],['van',readVan,-.372]])test(`the door seam of the ${name} runs unbroken from sill to window`,()=>{
 const b=readFileSync(from+name+'.bin'),near=read(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))[0]
 const paint=near.filter(s=>s.part!=='wheel'&&s.kind==='paint'),trim=near.filter(s=>s.part!=='wheel'&&s.kind==='trim')
 for(let y=.45;y<.95;y+=.01)assert.ok(depth(trim,z,y)>depth(paint,z,y)+.0004,`sunk at ${y.toFixed(2)}`)
})
test('people who stand about look at each other, not at the sky',async()=>{
 const {readMotions,levelHeads}=await import('../src/actors/figure-gait.ts'),{Quaternion,Vector3}=await import('three')
 const b=readFileSync(new URL('../public/assets/people-stand.bin',import.meta.url)),raw=readMotions(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),set=levelHeads(raw,['lean_a'])
 const J=['Hips','Spine','Spine1','Spine2','Neck','Head'].map(n=>set.bones.indexOf(n)),size=3+set.body*4
 const up=(d,at)=>{const w=new Quaternion();for(const j of J){const o=at+3+j*4;w.multiply(new Quaternion(d[o],d[o+1],d[o+2],d[o+3]).normalize())}return Math.asin(new Vector3(0,1,0).applyQuaternion(w).y)}
 let before=-9
 for(const c of set.clips.values()){if(c.id==='lean_a')continue;for(let i=0;i<c.frames;i+=3){before=Math.max(before,up(raw.data,c.at+i*size));const a=up(set.data,c.at+i*size);assert.ok(a<.01&&a>-.47,c.id+' '+a)}}
 assert.ok(before>.3,'the studio takes look up')
})
