import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MapNames} from '../src/ui/map-names.ts'
import {AtlasPlane} from '../src/world/atlas.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz'))),names=new MapNames(city.roads,city.buildings)
const show=(scale,at=[24,-5],w=390,h=844)=>{const p=new AtlasPlane(w,h);p.scale=scale;p.center(at);return names.choose(q=>p.screen(q),scale,w,h,(t,s)=>t.length*s)}
test('the streets round the start are named, upright and on the screen',()=>{
 const list=show(.8),texts=list.map(n=>n.text);assert.ok(texts.includes('羅馬街'),texts.join());assert.ok(list.length>8&&list.length<=70)
 for(const n of list){assert.ok(Math.abs(n.turn)<=Math.PI/2+1e-9);assert.ok(n.x>0&&n.x<390&&n.y>0&&n.y<844);assert.ok(!/[（(]/.test(n.text))}
 assert.equal(new Set(texts).size,texts.length,'no name twice')
})
test('names never cover one another, and the far view keeps to the great roads',()=>{
 for(const s of [.12,.3,.8,2]){const list=show(s);for(const [i,a] of list.entries())for(const b of list.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>10,a.text+' '+b.text)}
 assert.ok(show(.12).every(n=>n.kind==='road'))
})
test('a pan is redrawn within a frame',()=>{show(.4);const t=performance.now();for(let i=0;i<20;i++)show(.4,[i*20,0],1000,1400);assert.ok((performance.now()-t)/20<12)})
