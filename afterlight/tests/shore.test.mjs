import test from 'node:test'
import assert from 'node:assert/strict'
import {shoreline} from '../src/city/shore.ts'
const land=[[0,0],[60,0],[60,40],[0,40]]
const inside=(x,z)=>x>0&&x<60&&z>0&&z<40
test('a railing follows the water\'s edge, just inside it, without gaps',()=>{
  const got=shoreline([land],(x,z)=>!inside(x,z),()=>true)
  assert.ok(got.length>=78&&got.length<=84,String(got.length))
  for(const q of got)assert.ok(inside(q.x,q.z)&&Math.min(q.x,60-q.x,q.z,40-q.z)<.9,`${q.x} ${q.z}`)
  const top=got.filter(q=>q.z<.5).map(q=>q.x).sort((a,b)=>a-b)
  for(let i=1;i<top.length;i++)assert.ok(top[i]-top[i-1]<3,`${top[i-1]} ${top[i]}`)
})
test('ring direction does not matter',()=>{
  const q=shoreline([[...land].reverse()],(x,z)=>!inside(x,z),()=>true)
  assert.ok(q.length>=78&&q.every(p=>inside(p.x,p.z)))
})
test('no railing where other ground carries on, where a path crosses, or far away',()=>{
  assert.equal(shoreline([land],()=>false,()=>true).length,0)
  assert.equal(shoreline([land],(x,z)=>!inside(x,z),()=>false).length,0)
  const pier=shoreline([land],(x,z)=>!inside(x,z),()=>true,[[[30,10],[30,-20]]])
  assert.ok(!pier.some(q=>q.z<.5&&Math.abs(q.x-30)<1),'the pier stays open')
  assert.ok(pier.some(q=>q.z<.5&&Math.abs(q.x-30)<4))
})
