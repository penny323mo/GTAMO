import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {MeshStandardMaterial} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {farSize,farTile} from '../src/world/far-tile.ts'
import {FarCity,missing} from '../src/render/far-city.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city),none=new Map(),I=1,J=-7
const tile=farTile(index,none,I,J,new Set()),ids=t=>new Set(t.meshes.flatMap(m=>m.spans.map(s=>s[0])))

test('a northern square holds walls, roofs and roads and every number is sound',()=>{
  const all=ids(tile)
  assert.ok([...all].filter(i=>i>0).length>20);assert.ok([...all].some(i=>i<0))
  for(const m of tile.meshes){
    for(const a of [m.position,m.normal,m.color,m.uv])assert.ok(a.every(Number.isFinite),m.layer)
    assert.ok(m.index.every(i=>i<m.position.length/3))
    assert.equal(m.spans.at(-1)[2],m.index.length,'spans cover '+m.layer)
  }
})
test('neighbouring squares never draw one building twice, nor what the backdrop has',()=>{
  const here=ids(tile)
  for(const id of ids(farTile(index,none,I+1,J,new Set())))assert.ok(!here.has(id),String(id))
  const one=[...here].find(i=>i>0)
  assert.ok(!ids(farTile(index,none,I,J,new Set([one]))).has(one))
})
test('the squares the car heads for come first, and none within sight is forgotten',()=>{
  const first=missing(0,0,25,0,()=>false)
  assert.ok(first[0].i>=0&&first.slice(0,6).every(t=>(t.i+.5)*farSize>-farSize))
  const asked=new Set(),far=new FarCity((i,j)=>{asked.add(i+','+j);far.receive({event:'tile',key:i+','+j,meshes:[]})},new MeshStandardMaterial(),new MeshStandardMaterial())
  for(let n=0;n<200;n++)far.update(0,0,25,0)
  for(const [x,z] of [[900,0],[-900,0],[0,900],[0,-900]])assert.ok(asked.has(Math.floor(x/farSize)+','+Math.floor(z/farSize)),x+','+z)
  for(let x=0;x<3000;x+=5)far.update(x,0,25,0)
  assert.ok(far.state.tiles<90,'squares left behind are given back: '+far.state.tiles)
})
test('a street built in full takes its plain copy away and gives it back after',()=>{
  const far=new FarCity(()=>{},new MeshStandardMaterial(),new MeshStandardMaterial())
  far.update(I*farSize+100,J*farSize+100);const [i,j]=[...far.tiles.keys()][0].split(',').map(Number)
  const t=farTile(index,none,i,j,new Set());far.receive(t)
  const count=()=>far.children.reduce((n,m)=>n+Math.min(m.geometry.index.count,m.geometry.drawRange.count),0),whole=count(),some=[...ids(t)].filter(k=>k>0).slice(0,5)
  far.replace({buildings:some.map(id=>({id})),roads:[]})
  const gone=t.meshes.flatMap(m=>m.spans).filter(s=>some.includes(s[0])).reduce((n,s)=>n+s[2]-s[1],0)
  assert.ok(gone>0);assert.equal(count(),whole-gone)
  far.replace({buildings:[],roads:[]});assert.equal(count(),whole)
})
