import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {furnishingPlan,romaCurb} from '../src/roma/furnish-layout.ts'
import {garages,podiumFront} from '../src/roma/hang-kei-thresholds.ts'
import {markingLayout} from '../src/roma/marking-layout.ts'
import {romaBays} from '../src/roma/parked-layout.ts'
import {cuts,groundHeight} from '../src/roma/road-profile.ts'

// Relative placement in the model. DSAT 2138/2026 identifies the side and
// junction only. It supplies no individual coordinates, space count or widths.
const db=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roma=db.roads.find(r=>r.id===170528195)
const school=db.buildings.find(b=>b.id===192179930)
const podium=db.buildings.find(b=>b.id===328757037)
const bays=romaBays(romaCurb)
const furniture=furnishingPlan([school,podium])
const {paint,signs}=markingLayout()
const overlap=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)

test('the school-side scooter row is on Roma before the Xian Xing Hai crossing, clear of its stripes',()=>{
  const east=roma.nodes.at(-1)
  assert.ok(db.roads.some(r=>r.id===297728952&&r.nodes.includes(east)))
  const cross=db.crossings.find(v=>v.id===14055995805)
  assert.ok(roma.nodes.includes(cross.id))
  const [x]=cross.p
  const approach=paint.filter(p=>p.kind==='zebra'&&p.points.some(([u])=>Math.abs(u-x)<2))
  assert.ok(approach.length)
  const limit=Math.min(...approach.flatMap(p=>p.points.map(([u])=>u)))
  const schoolZ=Math.min(...school.points.map(p=>p[1]))
  assert.ok(schoolZ>0)
  const seen=bays.filter(b=>b.kind==='scooter'&&b.x>roma.points.at(-1)[0]/2&&b.z>0)
  assert.ok(seen.length>0)
  for(const b of seen){
    assert.equal(b.side,'south')
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw)
    for(const u of [-b.width/2,b.width/2])for(const v of [-b.depth/2,b.depth/2]){
      const px=b.x+u*c+v*s,pz=b.z-u*s+v*c
      assert.ok(px<limit&&pz>0&&pz<schoolZ&&pz<romaCurb(px,b.side),b.id)
    }
  }
})

test('each Hang Kei driveway cut aligns to a separate projected opening with a clear approach',()=>{
  const [a,b]=podiumFront.slice(1,3)
  for(const p of [a,b])assert.ok(podium.points.some(([x,z])=>x===p[0]&&z===p[1]))
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/length
  const front=garages(length).entries
  const ramps=cuts.north.filter(r=>r.garage)
  assert.equal(ramps.length,2)
  const matches=new Set()
  for(const e of front){
    const x=a[0]+e.x*c
    const r=ramps.find(r=>r.low<x&&x<r.high)
    assert.ok(r)
    matches.add(r)
    const half=e.stone.width*c/2
    // The sloping edges returning to full kerb height must lie outside the portal.
    assert.ok(x-half>=r.start&&x+half<=r.end)
    const z=romaCurb(x,'north')
    assert.ok(Math.abs(groundHeight(x,z))<1e-6)
    assert.ok(groundHeight(x,z-r.depth)>0)
    const wallZ=a[1]+(b[1]-a[1])*e.x/length
    for(const p of [...furniture,...signs]){
      assert.ok(p.x<=r.low||p.x>=r.high||p.z<wallZ||p.z>z,'obstructs driveway '+JSON.stringify(p))
    }
    for(const row of paint.filter(p=>p.kind==='outline'&&p.points.every(([,v])=>v<0))){
      const xs=row.points.map(([u])=>u)
      assert.ok(overlap(Math.min(...xs),Math.max(...xs),r.low,r.high)<=0,row.id)
    }
  }
  assert.equal(matches.size,2)
})
