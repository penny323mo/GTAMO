import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Vector3,Raycaster,Box3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const site=city.buildings.filter(b=>[164195448,667429625,1201888817].includes(b.id))
const scene=()=>{
  const g=createSightline(site)
  g.update(new Vector3(323,1.7,-140),0,0)
  g.updateMatrixWorld(true)
  return g
}
const surface=[...city.roads,...city.paths].filter(p=>p.layer===0&&!p.tunnel)
const corridors=surface.flatMap(r=>r.points.slice(1).map(([x,z],i)=>{
  const [a,b]=r.points[i],w=r.width/2
  return {id:r.id,a,b,x,z,w,x0:Math.min(a,x)-w,x1:Math.max(a,x)+w,z0:Math.min(b,z)-w,z1:Math.max(b,z)+w}
})).filter(q=>q.x0<400&&q.x1>250&&q.z0<32&&q.z1> -286)
function distance(x,z,a,b,c,d){
  const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
  return Math.hypot(x-a-u*t,z-b-v*t)
}
function crossing(r,x,z,u,v){
  const s=(r.x-r.a)*(v-z)-(r.z-r.b)*(u-x)
  if(s===0)return false
  const a=((x-r.a)*(v-z)-(z-r.b)*(u-x))/s
  const b=((x-r.a)*(r.z-r.b)-(z-r.b)*(r.x-r.a))/s
  return a>0&&a<1&&b>0&&b<1
}
function audit(){
  const overlaps=new Set()
  let strips=0
  function edge(x,z,u,v){
    strips++
    for(const r of corridors){
      if(Math.min(x,u)>r.x1||Math.max(x,u)<r.x0||Math.min(z,v)>r.z1||Math.max(z,v)<r.z0)continue
      if(crossing(r,x,z,u,v)||Math.min(distance(x,z,r.a,r.b,r.x,r.z),distance(u,v,r.a,r.b,r.x,r.z),
        distance(r.a,r.b,x,z,u,v),distance(r.x,r.z,x,z,u,v))<r.w)overlaps.add(r.id)
    }
  }
  return {edge,check:label=>{assert.ok(strips>80);assert.deepEqual([...overlaps],[],label+' '+[...overlaps])}}
}
test('Monte Carlo, both Sun Yat-Sen directions and hotel drop-off clear all street-level collision walls',()=>{
  assert.equal(site.length,3)
  for(const id of [297728678,666495748,696532178,488298999,1034491629,408278893,708548656])
    assert.ok(corridors.some(r=>r.id===id))
  const g=scene(),scan=audit()
  for(const w of g.colliders){
    if(w.base>=4.5)continue
    const c=Math.cos(w.yaw),s=Math.sin(w.yaw)
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[
      w.x+(c*w.width*a+s*w.depth*b)/2,w.z+(-s*w.width*a+c*w.depth*b)/2])
    for(let i=0;i<4;i++)scan.edge(...corners[i],...corners[(i+1)%4])
  }
  g.dispose()
  scan.check('collision wall intersects')
})
test('rendered supports also stay off the full ground network through 4.5 m vertical clearance',()=>{
  const g=scene(),scan=audit(),m=new Matrix4(),q=new Matrix4()
  const points=[new Vector3(),new Vector3(),new Vector3()]
  g.traverse(o=>{
    if(!o.isMesh)return
    const {index,attributes:{position:p}}=o.geometry
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
      if(o.isInstancedMesh){o.getMatrixAt(k,q);m.multiplyMatrices(o.matrixWorld,q)}
      else m.copy(o.matrixWorld)
      for(let i=0;i<(index?.count??p.count);i+=3){
        for(let j=0;j<3;j++)points[j].fromBufferAttribute(p,index?.getX(i+j)??i+j).applyMatrix4(m)
        for(let j=0;j<3;j++){
          let a=points[j],b=points[(j+1)%3]
          if(a.y>b.y)[a,b]=[b,a]
          if(a.y>4.5)continue
          const t=b.y<=4.5?1:(4.5-a.y)/(b.y-a.y)
          scan.edge(a.x,a.z,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)
        }
      }
    }
  })
  g.dispose()
  scan.check('3D street geometry intersects')
})
const firstHit=(g,x,y,z,dx,dy,dz,limit=120)=>{
  const r=new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz).normalize(),0,limit)
  return r.intersectObject(g,true).find(hit=>hit.object.parent.visible)
}
test('from Largo de Monte Carlo the northern drum steps back above the road and carries a separate open crown',()=>{
  const g=scene(),at=y=>firstHit(g,361.18,y,-333,0,0,1)
  assert.ok(at(51)?.point.z< -272,'tall glazed face above the podium')
  assert.ok(at(54)?.point.z< -276,'silver projecting cornice')
  assert.ok(at(2)?.point.z-at(12)?.point.z>2.2,'arrival recess')
  const datum=city.buildings.find(b=>b.id===1418312721).height
  assert.ok(Math.abs(firstHit(g,361.18,80,-251.52,0,-1,0)?.point.y-datum)<.01,'upper dish at surveyed OSM height')
  const gaps=Array.from({length:31},(_,i)=>firstHit(g,346+i,60,-300,0,0,1,63))
  assert.ok(gaps.some(Boolean)&&gaps.filter(v=>!v).length>=14,'sky visible through the crown')
  const bounds=new Box3().setFromObject(g)
  assert.ok(Math.abs(bounds.max.y-116.7)<.05)
  g.dispose()
})
test('entrance sits behind a framed display, canopy lanterns and a walkable south colonnade',()=>{
  const g=scene()
  const front=(x,y)=>firstHit(g,x,y,-300,0,0,1)?.point.z
  assert.ok(front(302,16)<-263&&front(302,3)>-258,'display projects above doors')
  assert.ok(front(291,16)<front(302,16)-.55&&front(314,16)<front(302,16)-.55,'projecting piers')
  const cover=firstHit(g,317.45,1.6,21.5,0,1,0,6)
  assert.ok(cover&&cover.point.y>4.5,'southern entrance canopy')
  assert.ok(g.colliders.some(o=>o.z>18&&o.x>305&&o.x<326),'canopy supports have solid footing')
  const fixtures=[]
  g.traverse(o=>{if(o.isMesh&&o.material.name.includes('-lit-'))fixtures.push(o.material)})
  assert.ok(fixtures.length)
  const daylight=fixtures[0].emissiveIntensity
  g.update(new Vector3(317,1.6,25),1,1)
  assert.ok(fixtures[0].emissiveIntensity>daylight+.25)
  g.dispose()
})
test('seaward crown carries real open lettering seen at distance, with fewer near-only draw submissions',()=>{
  const g=scene(),faces=()=>{
    let draws=0,total=0
    g.getObjectByName('roma:sands').traverseVisible(o=>{
      if(!o.isMesh)return
      draws++;total+=(o.count??1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    })
    return {draws,total}
  }
  const near=faces()
  g.update(new Vector3(820,3,-165),0,0)
  const far=faces()
  const hits=[]
  for(let z=-210;z<=-105;z+=.5){
    const hit=firstHit(g,520,54,z,-1,0,0,190)
    if(hit&&hit.point.x>340)hits.push(z)
  }
  assert.ok(hits.length>20&&hits.length<100,'porous letters and truss')
  assert.ok(hits.at(-1)-hits[0]>65,'roof sign spans central seafront')
  assert.ok(far.draws<=18&&far.total<30000&&near.total<72000,JSON.stringify({near,far}))
  assert.ok(far.total<near.total*.65)
  g.dispose()
})
test('hotel ridge has a curved top on the west face, and stepped gilt returns extend to both wings',()=>{
  const g=scene()
  const roof=z=>firstHit(g,294,146,z,0,-1,0,44)?.point.y
  const west=[-98,-94,-90,-86,-82,-78,-74,-70,-66,-62,-58].map(roof)
  assert.ok(west.every(Number.isFinite))
  assert.ok(Math.max(...west)-Math.min(...west)>1.65,'changing roof elevation above western rooms')
  const sea=z=>firstHit(g,450,25,z,-1,0,0,140)?.point.x
  const depth=[]
  for(let i=0;i<=220;i++){
    const z=-101-i*.55,x=sea(z)
    if(Number.isFinite(x))depth.push(x-349.48-(-95.41-z)*25.94/130.19)
  }
  assert.ok(depth.length>190&&Math.max(...depth)-Math.min(...depth)>2.7,'piers flank the seafront')
  g.dispose()
})
test('the unnamed 61.8 m Monte Carlo drum appears exactly once without a generic housing shell',async()=>{
  const {sightlineIds}=await import('../src/roma/sightline.ts')
  const drum=city.buildings.find(b=>b.id===1418312721)
  assert.equal(drum.height,61.8)
  assert.equal(drum.points.length,19)
  assert.equal(sightlineIds.filter(n=>n===drum.id).length,1)
  for(const buildings of [[drum],[...site,drum,drum],site]){
    const g=createSightline(buildings)
    g.update(new Vector3(360,1.6,-330),0,0)
    g.updateMatrixWorld(true)
    assert.equal(g.children.filter(o=>o.name==='roma:sands').length,1)
    const roof=firstHit(g,362.34,80,-252.55,0,-1,0)
    assert.ok(Math.abs(roof?.point.y-drum.height)<.01,'north dish PBF datum')
    assert.ok(Math.abs(firstHit(g,362.34,33,-315,0,0,1)?.point.z+273.33)<.3,'north face setback')
    assert.ok(Math.abs(firstHit(g,410,33,-252.55,-1,0,0)?.point.x-383.1)<.3,'east face setback')
    g.dispose()
  }
})
test('all four Sands footprints share the same trace without assuming a street acceptance',async()=>{
  const register=JSON.parse(readFileSync(new URL('../design/roma/landmark-register.json',import.meta.url)))
  const {manifest}=await import('../tools/gis/landmarks.mjs')
  const selection=register.sites.filter(o=>[164195448,667429625,1201888817,1418312721].includes(o.id))
  assert.equal(selection.length,4)
  for(const s of selection){
    assert.equal(s.ref,'sands')
    assert.equal(s.visualApproval,false)
    assert.ok(manifest.modules.streets.includes(s.id))
  }
  assert.ok(register.references.sands.photos.some(p=>p.captured.startsWith('2025-06-13')&&p.cameraAzimuth>262&&p.cameraAzimuth<263))
  assert.equal(register.source.streetsAccepted,0)
})
test('Rapier permits driving the complete drop-off loop and walking the northern frontage',async()=>{
  const {Physics}=await import('../src/sim/physics.ts')
  await Physics.init()
  const g=scene(),world=new Physics()
  try{
    world.replace(g.colliders)
    let steps=0
    for(const r of [1034491629,408278893,297728678,696532178,696532177,708548656].map(id=>surface.find(w=>w.id===id))){
      for(let i=1;i<r.points.length;i++){
        const [x,z]=r.points[i-1],[a,b]=r.points[i]
        const n=Math.ceil(Math.hypot(a-x,b-z)),yaw=Math.atan2(a-x,b-z)
        const d={x:(a-x)/n,y:0,z:(b-z)/n}
        const vehicle=r.kind==='footway'?undefined:{width:1.94,length:4.7,roof:1.88,yaw}
        for(let k=0;k<n;k++){
          const move=world.move({x:x+d.x*k,y:0,z:z+d.z*k},d,undefined,vehicle)
          assert.ok(Math.hypot(move.x-d.x,move.z-d.z)<.001,[r.id,i,k].join('/'))
          steps++
        }
      }
    }
    assert.ok(steps>420)
  }finally{world.dispose();g.dispose()}
})
test('west curtain has recessed seams, illuminated doorway trim and a canopy fascia visible from the plaza',()=>{
  const g=scene()
  const cuts=[]
  for(let i=0;i<=126;i++){
    const z=-98+i*.16
    const hit=firstHit(g,257,18.45,z,1,0,0,36)
    assert.ok(hit)
    cuts.push(hit.point.x)
  }
  const relief=cuts.slice(1,-1).map((x,i)=>Math.abs(cuts[i]+cuts[i+2]-2*x))
  assert.ok(relief.filter(v=>v>.036).length>8,'flat uninterrupted ribbon')
  const fascia=firstHit(g,242,8.73,-92,1,0,0,36)
  assert.ok(fascia?.point.x<269,'hotel name sits over the shaded door')
  const lanterns=[]
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24
    const hit=firstHit(g,317.45+18*Math.cos(a),2,4.12+18*Math.sin(a),0,1,0,4)
    if(hit?.object.material.name.includes('lit'))lanterns.push(i)
  }
  assert.ok(lanterns.length>=15,'south entrance soffit lights')
  g.dispose()
})
test('a partial, reordered footprint cannot put a second wall across Sun Yat-Sen or move the tower',()=>{
  const baseline=scene()
  const b=site.find(s=>s.id===164195448)
  const partial={...b,points:[[369,-212],[396,-206],[399,-5],[313,5]]}
  const reversed={...b,points:b.points.toReversed()}
  for(const shape of [partial,reversed]){
    const g=createSightline([shape])
    g.update(new Vector3(321,1.6,-125),0,0)
    g.updateMatrixWorld(true)
    const expected=new Box3().setFromObject(baseline),actual=new Box3().setFromObject(g)
    assert.ok(actual.max.distanceTo(expected.max)<.002&&actual.min.distanceTo(expected.min)<.002)
    assert.deepEqual(g.colliders,baseline.colliders)
    g.dispose()
  }
  baseline.dispose()
})
