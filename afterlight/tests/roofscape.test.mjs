import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {roofscape} from '../src/city/roofscape.ts'
import {CityIndex} from '../src/world/index.ts'
import {farTile} from '../src/world/far-tile.ts'

const draw=(far,id=1234567,huts=true,taken=()=>false)=>{const walls=[],caps=[],slopes=[];roofscape({wall:(a,b,y,h)=>walls.push([a,b,y,h]),cap:(r,y)=>caps.push([r,y]),slope:(r,y)=>slopes.push([r,y])},[[0,0],[0,24],[18,24],[18,0]],20,id,20,huts,0xffffff,taken,far);return {walls,caps,slopes}}
test('a roof carries the same things near by and far off, and always the same ones',()=>{
  let huts=0,heads=0
  for(let id=1000;id<1060;id++){const a=draw(false,id),b=draw(true,id);assert.deepEqual(a.caps,b.caps);assert.deepEqual(a.slopes,b.slopes);assert.deepEqual(a,draw(false,id));assert.ok(b.walls.length<a.walls.length);huts+=a.slopes.length;heads+=a.caps.length}
  assert.ok(huts>60,'huts '+huts);assert.ok(heads>90,'stair heads and tanks '+heads)
})
test('nothing hangs over the street, and nothing stands where a tower does',()=>{
  for(let id=1000;id<1060;id++){const a=draw(false,id);for(const [r] of [...a.caps,...a.slopes])for(const [x,z] of r)assert.ok(x>-.3&&x<18.3&&z>-.3&&z<24.3,x+','+z)}
  const t=draw(false,1003,true,()=>true);assert.equal(t.caps.length+t.slopes.length,0)
  assert.equal(draw(false,1003,false).slopes.length,0,'no huts on a public building')
})
test('a far square of the old town stays within its share of triangles',()=>{
  const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),index=new CityIndex(city)
  for(const [i,j] of [[-3,-5],[-4,-4],[1,-7]]){const t=farTile(index,new Map(),i,j,new Set()),n=t.meshes.reduce((s,m)=>s+m.index.length/3,0);assert.ok(n<56000,i+','+j+' '+n);}
})
