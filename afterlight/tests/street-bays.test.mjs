import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {streetBays,paintBays,parkable} from '../src/world/street-bays.ts'
import {laneOffset} from '../src/world/lane-position.ts'
import {drivable} from '../src/world/network.ts'
import {KerbPool,seen,spareParking} from '../src/life/kerb-pool.ts'
import {createParked} from '../src/roma/parked.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const bays=streetBays(city,new Map())
test('bays all over town leave the traffic its lane',()=>{
  assert.ok(bays.length>5000,bays.length+' bays')
  const roads=new Map();for(const r of city.roads)if(!r.layer&&!r.tunnel&&drivable(r))for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]]
    for(let x=Math.floor((Math.min(a[0],b[0])-8)/40);x<=Math.floor((Math.max(a[0],b[0])+8)/40);x++)for(let z=Math.floor((Math.min(a[1],b[1])-8)/40);z<=Math.floor((Math.max(a[1],b[1])+8)/40);z++){const k=x+','+z,l=roads.get(k);if(l)l.push([r,a,b]);else roads.set(k,[[r,a,b]])}}
  for(const q of bays){const [w,d]=q.kind==='scooter'?[.33,.99]:[.9,2.41],s=Math.sin(q.yaw),c=Math.cos(q.yaw)
    for(const i of [-1,0,1])for(const j of [-1,1]){const x=q.x+c*j*w+s*i*d,z=q.z-s*j*w+c*i*d
      for(const [r,a,b] of roads.get(Math.floor(x/40)+','+Math.floor(z/40))??[]){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue
        const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,along=(x-a[0])*u+(z-a[1])*v;if(along<0||along>len)continue
        const right=-(x-a[0])*v+(z-a[1])*u,shift=laneOffset(r)
        for(const lane of r.oneway?[-shift]:[-shift,shift])assert.ok(Math.abs(right-lane)>1.35,`${q.key} is ${Math.abs(right-lane).toFixed(2)} m from the lane of ${r.zh}`)}}}
  let n=0;paintBays(bays,(...v)=>{assert.ok(v.every(Number.isFinite));n++});assert.ok(n>bays.length)
})
test('a small fixed fleet fills the bays round the player, and is never seen to move',()=>{
  const parked=createParked(spareParking()),pool=new KerbPool(parked),road=city.roads.filter(r=>parkable(r)&&r.zh==='俾利喇街')[0]??city.roads.find(parkable)
  const many=new Map();for(const b of bays){const k=Math.floor(b.x/150)+','+Math.floor(b.z/150);many.set(k,[...many.get(k)??[],b])}
  const full=[...many.values()].sort((a,b)=>b.length-a.length)[0],at={x:full[0].x,z:full[0].z}
  assert.equal(pool.standing,0);assert.ok(parked.colliders.every(c=>c.height===0))
  pool.district(bays);assert.ok(pool.update(at,true));assert.ok(pool.standing>60,pool.standing+' stand')
  let moves=0
  for(let k=0;k<60;k++){
    const before=parked.colliders.map(c=>[c.x,c.z,c.height]);at.x+=6;pool.update(at)
    parked.colliders.forEach((c,i)=>{const [x,z,h]=before[i];if(c.x===x&&c.z===z)return;moves++
      const r=c.width<1?seen.scooter:seen.car
      assert.ok(Math.hypot(c.x-at.x,c.z-at.z)>r,'appears in view');if(h)assert.ok(Math.hypot(x-at.x,z-at.z)>r,'vanishes in view')})
  }
  assert.ok(moves>10,moves+' moved');const shown=parked.colliders.filter(c=>c.height)
  for(let i=0;i<shown.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(shown[i].x-shown[j].x,shown[i].z-shown[j].z)>.8)
  // One in use stays with its driver.
  const seed=spareParking()[0].seed;assert.ok(parked.take(seed));assert.equal(parked.rehome(seed),false);parked.dispose()
})
