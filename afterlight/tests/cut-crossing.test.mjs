import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {gradedRoads} from '../src/world/street.ts'
import {jointed,outline,roofed,trenches} from '../src/world/cuts.ts'
import {drivable} from '../src/world/network.ts'
import {contains} from '../src/world/index.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=jointed(refineMarineRoads(city.roads)),alt=gradedRoads(roads)
test('no open cutting lies deep across a street that stays on the ground',()=>{
  const cuts=trenches(roads,alt).filter(t=>t.open&&Math.min(t.y0,t.y1)<-.5),bad=new Set()
  for(const t of cuts){
    const o=outline(t,-.4)
    for(const r of roads){
      if(r.id===t.road.id||!drivable(r)||['footway','steps','path','cycleway','pedestrian'].includes(r.kind))continue
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
        for(let d=0;d<=l;d++){
          const k=d/(l||1),x=a[0]+k*(b[0]-a[0]),z=a[1]+k*(b[1]-a[1]);if(!contains(x,z,o))continue
          const y=(alt.get(r.nodes[i-1])??0)*(1-k)+(alt.get(r.nodes[i])??0)*k,f=Math.min(1,Math.hypot(x-t.a[0],z-t.a[1])/Math.hypot(t.b[0]-t.a[0],t.b[1]-t.a[1])),gap=y-t.y0-(t.y1-t.y0)*f
          if(gap>2&&gap<4)bad.add(`${t.road.id} under ${r.id} at ${x.toFixed(0)},${z.toFixed(0)}`)
        }
      }
    }
  }
  assert.deepEqual([...bad],[])
})
test('the Guia tunnel is under its roof before 海邊馬路, on a slope a car can take',()=>{
  const r=roads.find(r=>r.id===139012871);let at
  for(let i=1;i<r.points.length;i++){
    const y0=alt.get(r.nodes[i-1]),y1=alt.get(r.nodes[i]),l=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])
    assert.ok(Math.abs(y1-y0)<=.105*l+1e-6)
    if(at===undefined&&y1<=roofed){const k=(roofed-y0)/(y1-y0);at=r.points[i-1][1]+k*(r.points[i][1]-r.points[i-1][1])}
  }
  assert.ok(at>-793.1,'roof starts at z '+at)
})
