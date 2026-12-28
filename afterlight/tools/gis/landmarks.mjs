// Generate runtime ownership and site identifiers for landmarks.py. No browser
// state or cached renderer snapshots are used.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {schoolIds} from '../../src/roma/school.ts'
import {hangKeiIds} from '../../src/roma/hang-kei.ts'
import {sightlineIds} from '../../src/roma/sightline.ts'
import {coastIds} from '../../src/roma/coast-district.ts'
import {xianIds} from '../../src/roma/xian-district.ts'
import {eastIds} from '../../src/roma/east-district.ts'
import {westIds,westCanopyIds} from '../../src/roma/west-district.ts'
import {promenadeIds} from '../../src/roma/promenade-district.ts'
import {walks,entryPoint,landmarks,approaches} from '../../src/world/walks.ts'
import {crossings} from '../../src/world/marine-roads.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../../src/world/index.ts'
import {gradedRoads,makeKernel} from '../../src/world/street.ts'
import {napePreload} from '../../src/world/district.ts'
import {Waterfront} from '../../src/render/zone.ts'
import {Texture} from 'three'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),heights=gradedRoads(city.roads)
const {scenery}=napePreload(index,heights)
const m=new Texture()
m.userData.sharedSurface=true
const mat={color:m,arm:m,normal:m}
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const root=new Waterfront(scenery,kernel,{road:mat,slab:mat,walk:mat})
const modules={
  school:schoolIds,hangKei:hangKeiIds,streets:sightlineIds.filter(id=>!westIds.includes(id)),
  xian:xianIds,east:eastIds,coast:coastIds,promenade:promenadeIds,casino:[...westIds,...westCanopyIds],
  lisboa:[...root.lisboa.claimed],hotel:[...root.hotel.claimed],boc:[...root.boc.claimed],
  amaral:[...root.amaral.claimed],
  amaralPortals:[...root.amaralPortals.claimed],
  yoho:[...root.yoho.claimed],
  guia:[...root.guia.claimed],
  covers:[...root.covers.claimed],station:[...root.station.claimed],seaView:[...root.seaview.claimed],
  oneCentral:[...root.oneCentral.claimed],lake:[...root.gardens.claimed],
  forum:[...root.forum.claimed],
  president:[...root.president.claimed],
  lakeview:[...root.lakeview.claimed],
  artsShelters:[...root.artsShelters.claimed],
  ep6:[...root.ep6.claimed],westParcel:[...root.westParcel.claimed],
  kuong:[...root.kuong.claimed],
  clube:[...root.clube.claimed],
  orient:[...root.orient.claimed],
  court:[...root.court.claimed],pavilion:[...root.pavilions.facades],deck:[...root.oneCentralDeck.facades],homes:[...root.homes.facades],
}
const order=(a,b)=>a-b
const owned=[...root.claimed].sort(order),fronts=[...root.customFronts].sort(order)
const groups=Object.values(modules).flat().sort(order)
assert.deepEqual(groups,[...owned,...fronts].sort(order),'unregistered or double-drawn parcel')
assert.equal(new Set(groups).size,groups.length)
assert.ok(Object.values(modules).every(g=>g.length>0))
const describe=v=>({
  id:v.id,zh:v.zh,pt:v.pt,x:v.point[0],z:v.point[1],yaw:v.yaw,writesStop:walks.includes(v)
})
const visits=[...walks,entryPoint('zone-b'),entryPoint('sun-yat-sen'),...landmarks].map(describe)
const arrivals=approaches.map(describe)
assert.equal(new Set([...visits,...arrivals].map(s=>s.id)).size,visits.length+arrivals.length)
const inventory={buildings:scenery.buildings.length,roads:scenery.roads.length,
  ordinary:scenery.buildings.filter(b=>!groups.includes(b.id)).length}
assert.equal(inventory.ordinary+groups.length,inventory.buildings)
// Surveyed lots have their own runtime record and must not claim an ordinary building.
const fuel=root.amizadeFuel
assert.ok(fuel.parent===root&&fuel.sourceParcel&&fuel.children.length&&fuel.colliders.length)
for(const c of fuel.colliders)assert.equal(root.colliders.filter(v=>v===c).length,1)
const parcels={amizadeFuel:fuel.sourceParcel}
assert.ok(!scenery.buildings.some(b=>b.id===fuel.sourceParcel.id))
export const manifest={inventory,owned,fronts,modules,parcels,visits,arrivals,crossings}
const sample={
  buildings:scenery.buildings.map(b=>b.id).sort(order),
  roads:scenery.roads.map(r=>r.id).sort(order),
}
root.dispose();m.dispose()
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify({manifest,sample}))
