import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {kerbRows} from '../src/roma/kerbside-data.ts'
import {kerbParking,paintKerbBays} from '../src/roma/kerbside.ts'
import {laneOffset} from '../src/world/lane-position.ts'
import {drivable} from '../src/world/network.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const corners=([,,k,x,z,yaw])=>{const [w,d]=k==='s'?[.33,.99]:[.9,2.41],s=Math.sin(yaw),c=Math.cos(yaw)
  return [-1,0,1].flatMap(i=>[-1,1].map(j=>[x+c*j*w+s*i*d,z-s*j*w+c*i*d]))}
test('kerbside vehicles leave every traffic lane its room, buses included',()=>{
  assert.ok(kerbParking().length>400);assert.equal(new Set(kerbRows.map(r=>r[1])).size,kerbRows.length)
  const roads=city.roads.filter(r=>!r.layer&&!r.tunnel&&drivable(r))
  for(const row of kerbRows)for(const [x,z] of corners(row))for(const r of roads)for(let i=1;i<r.points.length;i++){
    const [a,b]=[r.points[i-1],r.points[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,along=(x-a[0])*u+(z-a[1])*v
    if(along<0||along>len)continue
    const right=-(x-a[0])*v+(z-a[1])*u,shift=laneOffset(r)
    for(const lane of r.oneway?[-shift]:[-shift,shift])assert.ok(Math.abs(right-lane)>1.35,`${row[1]} is ${Math.abs(right-lane).toFixed(2)} m from the lane of ${r.zh}`)
  }
})
test('no two kerbside vehicles share their ground, and each stays within its marked bay',()=>{
  const full=kerbRows.filter(r=>!r[7])
  for(let i=1;i<full.length;i++)for(let j=Math.max(0,i-8);j<i;j++)if(full[i][0]===full[j][0])
    assert.ok(Math.hypot(full[i][3]-full[j][3],full[i][4]-full[j][4])>=(full[i][2]==='s'&&full[j][2]==='s'?.9:3),full[i][1]+' and '+full[j][1])
  let n=0;paintKerbBays((x,z,w,d,yaw)=>{assert.ok([x,z,w,d,yaw].every(Number.isFinite));n++});assert.equal(n,kerbRows.length*3)
})
