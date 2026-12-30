import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const source=readFileSync(new URL('../src/life/story.ts',import.meta.url),'utf8')
test('the car waiting at the bus station points the way its one way street runs',()=>{
 const [,x,z,yaw]=source.match(/depot:\{x:([-\d.]+),z:([-\d.]+),yaw:([-\d.]+)\}/).map(Number)
 let best={gap:9}
 for(const r of map.roads)if(r.oneway&&r.kind!=='service')for(let i=1;i<r.points.length;i++){
  const [a,b]=[r.points[i-1],r.points[i]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l/l)),gap=Math.hypot(a[0]+t*dx-x,a[1]+t*dz-z)
  if(gap<best.gap)best={gap,way:Math.atan2(dx,dz)}
 }
 assert.ok(best.gap<4);assert.ok(Math.cos(best.way-yaw)>.95,'faces the traffic')
})
test('a journey that starts at the StarWorld Hotel is labelled with that name',async()=>{
 const {findWalk,journeyStart,walkAt}=await import('../src/world/walks.ts')
 const [x,z]=journeyStart(findWalk('star')).point
 assert.equal(walkAt(x,z).zh,'星際酒店')
})
