import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frameWalks,pinPositions} from '../src/ui/chart.ts'
import {walks,regions} from '../src/world/walks.ts'
test('NAPE maps stay north-up and all touch pins fit tiny, portrait and landscape canvases',()=>{
  for(const region of regions)for(const [w,h] of [[290,132],[310,185],[345,295],[400,210],[315,280],[625,400],[960,672]]){
    const stops=walks.filter(s=>s.region===region)
    const plane=frameWalks(w,h,stops),pins=pinPositions(plane,stops)
    const [x,y]=plane.screen([.37578334,-.92670755])
    assert.ok(Math.abs(x-plane.dx)<1e-5&&y<plane.dy)
    for(const [i,[a,b]] of pins.entries()){
      assert.ok(a>=22&&b>=22&&w-a>=22&&h-b>=22)
      assert.ok(pins.every(([c,d],j)=>i===j||Math.hypot(c-a,d-b)>=47))
      const [u,v]=plane.screen(stops[i].point)
      assert.ok(Math.hypot(u-a,v-b)<80)
    }
  }
})
