import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {berths} from '../src/roma/terminus-buses.ts'
import {readFrontages} from '../src/roma/frontages.ts'

const read=()=>{const b=gunzipSync(fs.readFileSync(new URL('../public/assets/frontages.bin',import.meta.url)));return readFrontages(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}

test('the street pack no longer draws a box bus inside a detailed one',()=>{
  const pack=read();let left=0
  for(const e of pack.parts){
    const p=new Int16Array(pack.data.slice(pack.at+e.p,pack.at+e.p+e.n*8))
    const index=new (e.w===4?Uint32Array:Uint16Array)(pack.data.slice(pack.at+e.i,pack.at+e.i+e.t*3*e.w))
    for(const i of new Set(index)){
      const x=p[i*4]/100+e.o[0],y=p[i*4+1]/100+e.o[1],z=p[i*4+2]/100+e.o[2]
      if(berths.some(b=>Math.abs(x-b.x)<5&&Math.abs(z-b.z)<1.2&&y>.4&&y<3.2))left++
    }
  }
  assert.equal(left,0)
})
test('the bus model stays inside its phone budget',()=>{
  const file=fs.readFileSync(new URL('../public/assets/bus.glb',import.meta.url)),size=file.readUInt32LE(12),head=JSON.parse(file.subarray(20,20+size))
  assert.ok(file.length<400_000)
  for(const livery of ['orange','yellow']){
    const own=head.nodes.filter(n=>n.name.startsWith(livery));assert.equal(own.length,2)
    const triangles=own.flatMap(n=>head.meshes[n.mesh].primitives).reduce((s,p)=>s+head.accessors[p.indices].count/3,0)
    assert.ok(triangles>800&&triangles<1500,String(triangles))
  }
  assert.equal(new Set(berths.map(b=>b.livery)).size,2)
})
