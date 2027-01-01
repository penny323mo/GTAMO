import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readHatch,readVan} from '../src/actors/sedan.ts'
import {driverLook} from '../src/life/street-life.ts'
import {residentFigure} from '../src/actors/cast.ts'
const from=process.env.SHELLS??new URL('../public/assets/',import.meta.url).pathname
const load=name=>{const b=readFileSync(from+name+'.bin');return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
/** Is the left side of the body closed at this point, looking in from outside? */
const covered=(shapes,z,y)=>shapes.some(s=>{const p=s.p;for(let i=0;i<s.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>s.index[i+k]*3);if(p[a]<.5||p[b]<.5||p[c]<.5)continue
 const cross=(u,v)=>(p[v+2]-p[u+2])*(y-p[u+1])-(p[v+1]-p[u+1])*(z-p[u+2]),d=[cross(a,b),cross(b,c),cross(c,a)];if(d.every(v=>v>=-1e-6)||d.every(v=>v<=1e-6))return true}return false})
for(const [name,read] of [['hatch',readHatch],['van',readVan]])test(`the ${name} has no hole beside a wheel in any tier, and nothing hangs in the arch`,()=>{
 for(const [tier,level] of read(load(name)).entries()){
  const skin=level.filter(s=>s.part!=='wheel'&&/paint|trim/.test(s.kind)),paint=level.filter(s=>s.part==='body'&&s.kind==='paint')
  for(const c of [1.35,-1.304])for(let k=0;k<=12;k++){
   const t=Math.PI*k/12,at=r=>[c+Math.cos(t)*r,.316+Math.sin(t)*r]
   const [z,y]=at(.43);if(y>.34)assert.ok(covered(skin,z,y),`tier ${tier}: hole at ${z.toFixed(2)} ${y.toFixed(2)}`)
   const [u,v]=at(.31);assert.ok(!covered(paint,u,v),`tier ${tier}: paint over the tyre at ${u.toFixed(2)} ${v.toFixed(2)}`)
  }
 }
})
test('whoever wears a helmet has short hair',()=>{
 const long=new Set(['clerk','grandpa','black-tee','purple','brown-dress','pink-jacket','tee-jeans','auntie','sporty','office','cardigan','female-08'])
 for(let id=-40;id<4000;id++)assert.ok(!long.has(residentFigure(driverLook({id,kind:'bike'}),id)),String(id))
 assert.ok(Array.from({length:60},(_,id)=>residentFigure(driverLook({id,kind:'car'}),id)).some(f=>long.has(f)),'women still drive cars')
})
