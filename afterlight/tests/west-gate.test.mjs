import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {createAmaralPortals} from '../src/roma/amaral-portals.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const pump=544119837,portal=826813152,site=id=>data.buildings.find(b=>b.id===id)
const lift=()=>createAmaralPortals({buildings:[site(portal)]})
const meshList=g=>{const out=[];g.traverseVisible(m=>{if(m.isMesh)out.push(m)});return out}
function local(d,b){
  const norm=Math.hypot(1.85,.87)
  return [-961.82+(-1.85*d+.87*b)/norm,-302.17+(-.87*d-1.85*b)/norm]
}
function pose(g,p=new Vector3(-963,1.76,-298)){
  g.update(p,0,0);g.updateMatrixWorld(true);return g
}
function ray(g,x,y,z,a,b,c){
  return new Raycaster(new Vector3(x,y,z),new Vector3(a,b,c).normalize(),0,25).intersectObjects(meshList(g),false)
}
test('EP6 and the P4 cover are assigned once and have independent dated observations',async()=>{
  const {manifest}=await import('../tools/gis/landmarks.mjs')
  assert.deepEqual(manifest.modules.ep6,[pump],'no verified EP6 geometry in this district')
  assert.ok(manifest.modules.amaralPortals.includes(portal))
  const r=JSON.parse(readFileSync('design/roma/landmark-register.json'))
  for(const [id,key,source] of [[pump,'ep6',187224742],[portal,'p4',187224760]]){
    assert.equal(manifest.owned.filter(k=>k===id).length,1)
    assert.ok(!manifest.fronts.includes(id))
    const b=r.sites.find(b=>b.id===id)
    assert.equal(b.ref,key);assert.equal(b.visualApproval,false)
    const s=r.references[key],p=s.photos.find(f=>f.url.endsWith('='+source))
    assert.equal(p.inGame,false);assert.equal(p.cameraAzimuth,null)
    assert.ok(p.captured.startsWith('2026-03-20 ')&&p.uploadedUTC.startsWith('2026-03-27T'))
    assert.ok(s.gap&&s.works)
  }
})

test('the full eighteen-point curved canopy shelters a recessed glazed enclosure and does not seal the path',t=>{
  const g=pose(lift())
  t.after(()=>g.dispose())
  const [x,z]=local(4.1,-2.4)
  const glass=meshList(g).filter(m=>m.material.transparent&&m.material.opacity<.84)
  const survey=site(portal).points
  const tops=[]
  for(const m of glass){
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)>3.5)tops.push([p.getX(i),p.getZ(i)])
  }
  const miss=survey.map(([x,z])=>Math.min(...tops.map(([a,b])=>Math.hypot(a-x,b-z))))
  assert.ok(Math.max(...miss)<.08,'roof misses surveyed outline by '+Math.max(...miss))
  let curved=0
  for(let i=0;i<24;i++){
    const dx=Math.cos(i*Math.PI/12),dz=Math.sin(i*Math.PI/12)
    const hit=ray(g,x,1.35,z,dx,0,dz).find(h=>glass.includes(h.object))
    if(hit&&hit.distance>=2&&hit.distance<5.5)curved++
  }
  assert.ok(curved>=20,'glass is missing around most of the entrance')
  for(const m of g.colliders){
    const c=Math.cos(m.yaw),s=Math.sin(m.yaw)
    for(let a=-2;a<=.44;a+=.1)for(let b=-1.19;b<=1.19;b+=.1){
      const [px,pz]=local(a,b),u=(px-m.x)*c-(pz-m.z)*s,v=(px-m.x)*s+(pz-m.z)*c
      assert.ok(Math.abs(u)>m.width/2||Math.abs(v)>m.depth/2||m.base>2.25,'entrance blocked '+[u,v,a,b])
    }
  }
  for(const b of [-1.18,0,1.18])for(const h of [.45,1.2,2.24]){
    const [px,pz]=local(-1,b)
    const [a,c]=local(1,b)
    const first=ray(g,px,h,pz,a-px,0,c-pz)[0]
    assert.ok(first&&first.distance>1.5,'P4 has to open toward the footway')
  }
})

test('P4 has a green bilingual pedestrian entrance board, independent of the red P2 plate',t=>{
  const fields=[],backgrounds=[]
  const ctx={
    fillRect(x,y,w,h){if(y>=384)backgrounds.push(this.fillStyle)},
    fillText(text,x,y){if(y>=384)fields.push(text)}
  }
  const before=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  const p=pose(lift())
  t.after(()=>p.dispose())
  for(const code of ['P4','行人隧道入口','亞馬喇前地停車場','ENTRADA DO TÚNEL PEDONAL','Ferreira do Amaral'])
    assert.ok(fields.some(s=>s.includes(code)),code)
  const green=backgrounds.filter(c=>/^#[0-9a-f]{6}$/i.test(c)).some(hex=>
    parseInt(hex.slice(3,5),16)>parseInt(hex.slice(1,3),16)*1.6)
  assert.ok(green)
})

test('all street-level lanes around the pump and P4 retain their full width',async t=>{
  const {createEp6,createWestParcel}=await import('../src/roma/ep6.ts')
  const {projectToSegment}=await import('../src/world/types.ts')
  const models=[lift(),createEp6(data.buildings),createWestParcel(data.buildings)]
  t.after(()=>{for(const g of models)g.dispose()})
  const roads=data.roads.filter(r=>!r.layer&&!r.tunnel&&
    r.points.some(([x,z])=>Math.abs(x+990)<92&&Math.abs(z+270)<75))
  const verified=new Set()
  let probes=0,min=Infinity
  for(const g of models)for(const o of g.colliders){
    const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
    const m=Math.ceil(o.width/.44),n=Math.ceil(o.depth/.44)
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const a=(i/m-.5)*o.width,b=(j/n-.5)*o.depth
      const x=o.x+a*c+b*s,z=o.z-a*s+b*c
      for(const r of roads)for(let k=1;k<r.points.length;k++){
        const gap=projectToSegment(x,z,r.points[k-1],r.points[k]).distance-r.width/2
        if(gap<18)verified.add(r.id)
        assert.ok(gap>.31,JSON.stringify({gap,road:r.id,x,z}))
        min=Math.min(min,gap)
      }
      probes++
    }
  }
  for(const id of [1254058440,1256924437,755010905,767754171])assert.ok(verified.has(id))
  t.diagnostic(JSON.stringify({probes,closestRoadEdgeM:min,nearbyRoads:verified.size}))
})
