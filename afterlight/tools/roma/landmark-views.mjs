// Offline only. Work in game coordinates until the final WGS84 export.
// Use public/macao.json.gz and GEODATA.txt under OpenStreetMap's ODbL 1.0.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import {CityIndex,contains} from '../../src/world/index.ts'
import {distance} from '../../src/world/types.ts'
import {attachNamVan} from '../../src/world/nam-van.ts'
import {clipNamVanBank} from '../../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../../src/world/crossing-tags.ts'
import {isMarineRoad,refineAmaralApproach,refineMarineRoads,marinePart} from '../../src/world/marine-roads.ts'
import {gradedRoads,makeKernel,surface} from '../../src/world/street.ts'
import {napePreload,selectView} from '../../src/world/district.ts'
import {walkFloor,entryPoint} from '../../src/world/walks.ts'
import {Physics} from '../../src/sim/physics.ts'
import {Zone,Waterfront} from '../../src/render/zone.ts'

const sha=data=>createHash('sha256').update(data).digest('hex')
const round=x=>Number(x.toFixed(3))
const save=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
const json=file=>JSON.parse(readFileSync(file,'utf8'))

export function sourceCheck(source,meta,bytes,book){
  assert.equal(source.sha256,meta.sha256,'OSM source changed')
  assert.equal(source.asOf,meta.asOf,'OSM date changed')
  assert.equal(source.citySha256,sha(bytes),'city pack changed')
  assert.equal(source.supplementSha256,sha(book),'OSM supplement changed')
}

export function bearing([c,s],dx,dz){
  assert.ok(Math.hypot(dx,dz)>.00001,'empty sightline')
  return Math.round((Math.atan2(c*dx+s*dz,s*dx-c*dz)*180/Math.PI+360)*1000)%360000/1000
}

// Return distance to the *first* planar boundary hit, not the ring's centre.
// A courtyard or a concave outline may have more than one crossing.
export function front([px,pz],[x,z],ring){
  let first=Infinity
  const ux=x-px,uz=z-pz
  for(let i=0;i<ring.length;i++){
    const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length]
    const vx=c-a,vz=d-b,cross=ux*vz-uz*vx
    if(Math.abs(cross)<1e-8)continue
    const t=((a-px)*vz-(b-pz)*vx)/cross,u=((a-px)*uz-(b-pz)*ux)/cross
    if(t>=0&&t<=1&&u>=0&&u<=1)first=Math.min(first,t)
  }
  return first===Infinity?undefined:first*Math.hypot(ux,uz)
}

export function walkSource(r,isPath){
  if(r.layer!==0||r.bridge||r.tunnel||['no','private','permit'].includes(r.access)||r.foot==='no')return null
  if(isPath)return ['footway','pedestrian','path'].includes(r.kind)?'mapped-path':null
  return /^(primary|secondary|tertiary|residential|living_street|unclassified|service)$/.test(r.kind)?'estimated-verge':null
}

export function bridgeSample(road,alt,s){
  assert.ok(s>=0)
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],len=distance(a,b)
    if(s<=len&&len>.001){
      const y=alt.get(road.nodes[i-1]),h=alt.get(road.nodes[i])
      assert.ok(Number.isFinite(y+h),'missing bridge altitude')
      return [a[0]+(b[0]-a[0])*s/len,y+(h-y)*s/len,a[1]+(b[1]-a[1])*s/len]
    }
    s-=len
  }
  throw Error('outside bridge segment '+road.id)
}

// Heights are framing hints in model metres, never new measurements.
const hints={
  oneCentral:165.3,yoho:72,amaral:12,amaralPortals:4,covers:5,station:4,coast:5,promenade:5,
  pavilion:8,amizadeFuel:6.4,homes:85,deck:18,kuong:55,hotel:37
}
const titles={
  yoho:'金銀島',amaral:'亞馬喇前地',amaralPortals:'亞馬喇出入口',guia:'東望洋山構件',
  lisboa:'新葡京構件',hotel:'葡京酒店構件',boc:'中銀大廈構件',amizadeFuel:'友誼大馬路加油站',
  station:'亞馬喇巴士站',covers:'站亭',school:'學校',pavilion:'湖畔建築',coast:'海濱構件',promenade:'海濱建築',
  deck:'壹號湖畔平台',homes:'壹號湖畔住宅',hangKei:'恆基花園構件',streets:'街區建築',casino:'酒店區構件'
}
// Relations use source outer rings, plus an explicit camera aim when a
// centroid of several disconnected rings would point at the wrong building.
const focus={
  science:[300.96,484.38,26],wynn:[-670.42,-149.84,94.5],namVan:[-1468,302.32,2],
  venue:[-1770,364,22],east:[182,110,35],park:[-185.61,76,7],
  hotel:[-787,-353,37],tower:[-1900.23,366.24,338]
}
const mean=points=>[0,1].map(i=>points.reduce((s,p)=>s+p[i],0)/points.length)
const crossingNames={saiVan:'西灣大橋',macau:'澳門大橋',amizade:'友誼大橋',carvalho:'嘉樂庇總督大橋'}
// The museum and Lisboa outlines are stored as several open ways.
// Check both ends before trusting the closing segment.
function complete(ids,sup){
  const ends=new Map()
  for(const id of ids){
    const way=sup.ways[id]
    if(!way||way.points.length<(way.closed?3:2))return false
    if(!way.closed)for(const p of [way.points[0],way.points.at(-1)]){
      const key=p.join(',')
      ends.set(key,(ends.get(key)??0)+1)
    }
  }
  return ids.length>0&&[...ends.values()].every(n=>n===2)
}

export function pool(reg,city,sup){
  const buildings=new Map(city.buildings.map(b=>[b.id,b]))
  const roads=new Map(city.roads.map(b=>[b.id,b]))
  const result=[],ids=new Set()
  function add(type,raw,fields){
    const key=type+'-'+raw.id
    assert.match(key,/^[a-z0-9-]+$/)
    assert.ok(!ids.has(key),'duplicate '+key)
    ids.add(key)
    if(raw.ref)assert.ok(reg.references[raw.ref],'unregistered reference '+raw.ref)
    const osm=type==='relation'?'relation':['visit','arrival'].includes(type)?null:'way'
    result.push({key,type,id:raw.id,ref:raw.ref??null,osm:osm?'https://www.openstreetmap.org/'+osm+'/'+raw.id:null,
      edited:raw.edited??null,version:raw.version??null,...fields})
  }
  for(const raw of [...reg.sites,...reg.parcelSites]){
    const isSite=reg.sites.includes(raw)
    const b=isSite?buildings.get(raw.id):reg.scene.parcels[raw.module]
    const name=raw.zh||raw.pt,ring=b?.points
    const height=raw.module==='guia'?(raw.id===230576208?15:8):raw.heightInputM??(b?.kind==='roof'?7:hints[raw.module]??12)
    add(isSite?'site':'parcel',raw,{module:raw.module,label:name||(titles[raw.module]??raw.module)+' · '+raw.id,
      nameMissing:!name,zh:raw.zh||null,pt:raw.pt||null,heightHint:height,
      ...(ring?.length>=3&&b.id===raw.id?{ring,target:mean(ring)}:{missing:'missing-footprint'})})
  }
  for(const raw of reg.relations){
    const outer=raw.members.filter(([,part])=>part==='outer').map(([id])=>id)
    const [x,z,h]=focus[raw.ref]??[]
    const ok=complete(outer,sup)
    add('relation',raw,{label:raw.name||titles[raw.ref]+' · '+raw.id,nameMissing:!raw.name,outer,
      ...(!ok?{missing:'missing-outer'}:!h?{missing:'missing-aim'}:{target:[x,z],heightHint:h})})
  }
  for(const raw of reg.bridges){
    const road=roads.get(raw.id)
    add('bridge',raw,{bridge:raw.bridge,role:raw.role,label:road?.zh||crossingNames[raw.bridge]+' · '+raw.role,
      nameMissing:!road?.zh,access:road?.access??null,foot:road?.foot??null,...(road?{road}:{missing:'missing-road'})})
  }
  for(const [type,rows] of [['visit',reg.visits],['arrival',reg.arrivals]])for(const a of rows){
    const w=entryPoint(a.id)
    add(type,a,{label:a.zh,pt:a.pt,source:'src/world/walks.ts',...(w?{pin:w}:{missing:'missing-pin'})})
    if(w){assert.deepEqual(w.point,[a.x,a.z]);assert.equal(w.yaw,a.yaw)}
  }
  return result
}

// Work from real way segments. A verge is a hypothesis beside an open
// surface street, never a claim of a mapped footway or legal public access.
function options(row,district){
  const {target:[x,z],ring=[],heightHint:h}=row
  const radius=Math.max(0,...ring.map(p=>distance(p,row.target)))
  const ideal=Math.min(182,Math.max(18,radius*.92+h*.62+8))
  const max=Math.min(206,Math.max(86,ideal*2.4))
  const rows=[]
  for(const [items,path] of [[district.paths,true],[district.roads,false]])for(const way of items){
    const basis=walkSource(way,path)
    if(!basis)continue
    for(let i=1;i<way.points.length;i++){
      const a=way.points[i-1],b=way.points[i],l=distance(a,b)
      if(l<.5)continue
      const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
      for(let j=Math.min(3,l/2);j<l;j+=6)for(const side of path?[0]:[-1,1]){
        const off=side*(way.width/2+1.6)
        const px=round(a[0]+j*u-v*off),pz=round(a[1]+j*v+u*off),p=[px,pz]
        const len=distance(p,row.target)
        if(len<Math.max(7,ideal*.27)||len>max||contains(px,pz,ring))continue
        const near=ring.length?front(p,row.target,ring):len
        if(near===undefined||near<Math.max(3,Math.min(12,h*.19)))continue
        const cost=Math.abs(Math.log(len/ideal))+(path?0:.28)
        rows.push({basis,p,wayId:way.id,wayName:way.zh||way.pt||null,cost,len,near})
      }
    }
  }
  // Do not let the denser side of a street consume every candidate.
  const slots=Array(24).fill(0)
  return rows.sort((a,b)=>a.cost-b.cost).filter(({p:[px,pz]})=>{
    const i=Math.floor((Math.atan2(px-x,pz-z)+Math.PI)*12/Math.PI)%24
    return ++slots[i]<=6
  })
}

function standing(env,p,needRoom=true){
  const [x,z]=p,{district:d,altitude:a}=env.view
  const base=surface(d,a,x,z,0)
  if(base.kind==='sea'||needRoom&&base.kind==='road')return null
  const floor=walkFloor(x,z)??base.y
  if(!env.physics.isClear(x,floor,z,.36))return null
  if(needRoom){
    if(d.buildings.some(b=>b.base<=floor+1.74&&contains(x,z,b.points)))return null
    // Check a short, walkable neighbourhood on either axis. This certifies
    // a local spot only, not pathfinding, traffic safety or public access.
    const room=([u,v])=>[-1,1].every(s=>{
      const a=x+s*u,b=z+s*v,g=surface(d,env.view.altitude,a,b,floor)
      const y=walkFloor(a,b)??g.y
      return g.kind!=='sea'&&Math.abs(y-floor)<=.14&&env.physics.isClear(a,y,b,.32)
    })
    if(!room([.73,0])&&!room([0,.73]))return null
  }
  return [x,round(floor+1.64),z]
}

function screen(row,op,camera,env){
  const {target:[x,z],heightHint:h}=row,[px,py,pz]=camera
  const base=row.module==='guia'?walkFloor(x,z)??84:0
  const blocks=[],free=Math.max(0,op.near-1.2)/op.len
  let count=0,score=-op.cost-Math.max(0,Math.abs(base-py)/op.len-.28)*2
  // A conservative near facade. Colliders can be coarser than the visible
  // geometry or absent for foliage. These are screening hints only.
  for(const fraction of [.14,.43,.8]){
    const y=base+Math.max(1.5,fraction*h)
    const target={x:px+(x-px)*free,y:py+(y-py)*free,z:pz+(z-pz)*free}
    const length=Math.hypot(target.x-px,target.y-py,target.z-pz)
    let hit=env.physics.sight({x:px,y:py,z:pz},target)
    // Guia's sloping ground is rendered by a triangular height field, not
    // the vertical colliders. A sight ray through the hill is obstructed.
    if(row.module==='guia')for(let m=.5;m<hit;m+=.5){
      const f=m/length
      const ground=walkFloor(px+f*(target.x-px),pz+f*(target.z-pz))
      if(ground!==undefined&&ground>py+f*(target.y-py)){hit=m;break}
    }
    const short=Math.max(0,length-hit)
    if(short<.12){count++;score+=3}
    score+=hit/length
    blocks.push(round(short))
  }
  const aim=base+Math.max(1.58,Math.min(h*.4,.52*op.len))
  return {camera,look:[x,aim,z].map(round),basis:op.basis,wayId:op.wayId,wayName:op.wayName,
    probes:{frontM:round(op.near),shortfallM:blocks,clear:count},score}
}

function choices(row,env){
  if(row.pin){
    const {point:p,yaw,pitch}=row.pin
    const camera=standing(env,p,false)
    if(!camera)return {missing:'guide-ground-or-capsule'}
    return {basis:'game-guide',camera,look:[p[0]+48*Math.sin(yaw),camera[1]-48*Math.tan(pitch),p[1]+48*Math.cos(yaw)].map(round)}
  }
  if(row.road){
    const road=row.road
    assert.deepEqual(marinePart(road),{bridge:row.bridge,role:row.role})
    const l=road.points.slice(1).reduce((d,p,i)=>d+distance(p,road.points[i]),0)
    for(const t of [.27,.44,.61,.15]){
      const [x,y,z]=bridgeSample(road,env.heights,t*l)
      const base=surface(env.view.district,env.heights,x,z,y)
      if(base.road?.id!==road.id||Math.abs(y-base.y)>.01||!env.physics.isClear(x,y,z,.34))continue
      const [a,b,c]=bridgeSample(road,env.heights,Math.min(l*.96,t*l+85))
      return {basis:'road-axis',wayId:road.id,camera:[x,y+1.51,z].map(round),look:[a,b+1.68,c].map(round)}
    }
    return {missing:'bridge-deck-or-capsule'}
  }
  let best,valid=0
  const list=options(row,env.view.district)
  for(const op of list){
    const camera=standing(env,op.p)
    if(!camera)continue
    valid++
    const q=screen(row,op,camera,env)
    if(!best||q.score>best.score)best=q
  }
  return {...(best??{missing:list.length?'no-clear-standing-point':'no-way-point'}),candidates:list.length,valid}
}

async function resolve(rows,city){
  await Physics.init()
  await attachNamVan(city)
  await clipNamVanBank(city)
  attachCrossingTags(city)
  const heights=gradedRoads(city.roads),index=new CityIndex(city),physics=new Physics()
  const {resident,scenery}=napePreload(index,heights,city.roads.filter(isMarineRoad))
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm')),texture=new Texture()
  texture.userData.sharedSurface=true
  const mat={color:texture,arm:texture,normal:texture},surfaces={road:mat,slab:mat,walk:mat}
  const waterfront=new Waterfront(scenery,kernel,surfaces)
  const result=[]
  let zone
  try{
    function focus(x,z){
      const view=selectView(index,heights,{x,z,id:result.length+1})
      if(!zone?.retain(view)){
        zone?.dispose()
        zone=new Zone(view,kernel,surfaces,true,resident,waterfront)
        physics.replace(zone.obstacles)
      }
      return {view,physics,heights}
    }
    for(const item of rows){
      const {pin,road,ring,...row}=item
      if(!row.missing){
        const [x,z]=row.target??pin?.point??road.points[Math.floor(road.points.length*.27)]
        const env=focus(x,z)
        const {score,...pick}=choices(item,env)
        if(pick.camera){
          const [a,y,b]=pick.camera
          const local=focus(a,b)
          if(road){
            const s=surface(local.view.district,heights,a,b,y-1.51)
            if(s.road?.id!==road.id||!physics.isClear(a,s.y,b,.34))row.missing='local-bridge-surface'
          }else{
            const checked=standing(local,[a,b],!pin)
            if(!checked||checked[1]!==y)row.missing='local-ground-or-capsule'
          }
        }
        if(!row.missing)Object.assign(row,pick)
        else row.rejected=pick
      }
      if(row.camera)row.azimuth=bearing(city.meta.rotation,row.look[0]-row.camera[0],row.look[2]-row.camera[2])
      result.push({...row,visualApproval:false,releaseCredit:0})
      if(result.length%20===0)console.log('screened',result.length,'/',rows.length)
    }
  }finally{
    zone?.dispose();waterfront.dispose();physics.dispose();texture.dispose()
  }
  return result
}

function coordinates(rows,{crs,rotation}){
  const views=rows.filter(r=>r.camera)
  const points=views.flatMap(({camera:[x,,z],look:[a,,b]})=>[[x,z],[a,b]])
  // The packer uses a local transverse Mercator projection rotated to Rua
  // de Roma. One batch through pyproj preserves its exact inverse.
  const code=`import json,sys
from pyproj import Transformer
from pyproj.enums import TransformDirection
crs,(c,s),points=json.load(sys.stdin)
proj=Transformer.from_crs('EPSG:4326',crs,always_xy=True)
def geod(x,z):
 lon,lat=proj.transform(c*x+s*z,s*x-c*z,direction=TransformDirection.INVERSE)
 return dict(lon=round(lon,7),lat=round(lat,7))
print(json.dumps([geod(x,z) for x,z in points],allow_nan=False))`
  const out=JSON.parse(execFileSync('python3',['-B','-c',code],{input:JSON.stringify([crs,rotation,points])}))
  assert.equal(out.length,2*views.length)
  for(const [i,row] of views.entries()){
    row.cameraWGS84=out[2*i]
    row.lookWGS84=out[2*i+1]
  }
}

async function plan(source,dir){
  const bytes=readFileSync('public/macao.json.gz'),book=readFileSync('public/GEODATA.txt')
  const reg=json(source),city=JSON.parse(gunzipSync(bytes))
  sourceCheck(reg.source,city.meta,bytes,book)
  const sup=JSON.parse(book.toString().split('--- ODbL supplement / JSON ---\n')[1])
  const {manifest}=await import('../gis/landmarks.mjs')
  assert.deepEqual(reg.scene,manifest,'different scene owners or guide points')
  assert.deepEqual(reg.sites.map(s=>s.id).sort(),Object.values(manifest.modules).flat().sort(),'missing building')
  assert.deepEqual(reg.parcelSites.map(s=>s.id).sort(),Object.values(manifest.parcels).map(p=>p.id).sort(),'missing parcel')
  assert.deepEqual(reg.bridges.map(s=>s.id).sort(),Object.values(manifest.crossings).flatMap(c=>Object.values(c).flat()).sort(),'missing bridge')
  assert.deepEqual(reg.relations.map(s=>String(s.id)).sort(),Object.keys(sup.relations).sort(),'missing relation')
  assert.deepEqual(reg.visits.map(s=>s.id),manifest.visits.map(s=>s.id))
  assert.deepEqual(reg.arrivals.map(s=>s.id),manifest.arrivals.map(s=>s.id))
  city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
  const targets=pool(reg,city,sup)
  const rows=await resolve(targets,city)
  coordinates(rows,city.meta)
  const views=rows.filter(r=>r.camera),missing=rows.filter(r=>r.missing)
  assert.equal(missing.length+views.length,targets.length)
  const summary={rows:rows.length,views:views.length,missing:missing.map(r=>[r.key,r.missing]),releaseCredit:0,physicalDevice:false}
  mkdirSync(dir,{recursive:true})
  save(join(dir,'plan.json'),{source:reg.source,registry:sha(readFileSync(source)),references:reg.references,summary,rows})
  save(join(dir,'choices.json'),views.map(({key,camera,look})=>({key,camera,look})))
  console.log(JSON.stringify(summary))
}

export function review(views,report,image){
  assert.deepEqual(report.errors,[])
  assert.equal(report.releaseCredit,0)
  assert.equal(report.physicalDevice,false)
  assert.equal(views.length,report.results.length)
  return views.map((view,i)=>{
    const name=view.key+'-'+i
    assert.match(name,/^[a-z0-9-]+$/)
    const shot=report.results[i]
    assert.equal(shot.id,name)
    assert.equal(shot.backend,'WebGL2')
    assert.deepEqual(shot.eye,view.camera)
    assert.deepEqual(shot.to,view.look)
    assert.ok(shot.triangles>0&&shot.draws>0)
    const png=image(name)
    assert.ok(png.bytes>40000)
    assert.equal(png.width,1060)
    assert.equal(png.height,636)
    assert.match(png.sha256,/^[a-f0-9]{64}$/)
    return {key:view.key,name,triangles:shot.triangles,draws:shot.draws,...png,visualApproval:false,releaseCredit:0}
  })
}


// Keep the original 1060 × 636 frames intact. The contact pages link to
// those originals, including any problem frames and unlocated targets.
const text=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const kindNames={'game-guide':'遊戲導覽點','mapped-path':'OSM 步道','estimated-verge':'推算路旁','road-axis':'橋上車道'}
const pageStyle=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GTAmo · 地標街面視線</title>
<style>
*{box-sizing:border-box}body{font:15px/1.45 system-ui;margin:0 auto;padding:22px;max-width:1550px;background:#101a24;color:#fff4dd}
header{padding:0 0 14px}h1{font-size:22px;margin:0}p,small{color:#c3d0df;margin:4px 0}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,344px),1fr));gap:12px}
article{background:#1c2a38;padding-bottom:9px;overflow-wrap:anywhere}
a{color:#88e6d4}article div{padding:8px 11px 0}
img{width:100%;display:block;height:auto}em{color:#ffb474;font-style:normal}b{font-size:16px}
small{display:block;font-size:13px;font-variant-numeric:tabular-nums}footer{padding-top:14px}
</style>`
function gallery(plan,frames,items,which){
  const found=new Map(frames.map(f=>[f.key,f]))
  const cards=items.map(row=>{
    const f=found.get(row.key)
    const title='<b>'+text(row.label)+'</b>'+(row.nameMissing?'　<em>缺原名</em>':'')
    const ref=row.osm?'<a href="'+text(row.osm)+'">'+text(row.key)+'</a>':text(row.key)
    if(!f)return '<article><div>'+title+'<p>'+ref+'</p><em>'+text(row.missing)+'</em></div></article>'
    const id=f.name+'.png',q=row.probes
    const warning=q&&q.clear<2?'<em>　可能有遮擋</em>':''
    return '<article><a href="'+id+'"><img alt="'+f.name+'" src="'+id+'"></a><div>'+title+
     '<small>'+ref+'　'+text(kindNames[row.basis])+'　'+row.azimuth.toFixed(1)+'°</small>'+
     '<small>'+row.cameraWGS84.lon.toFixed(6)+' E　'+row.cameraWGS84.lat.toFixed(6)+' N'+
     (q?'　探線 '+q.clear+'/3':'')+warning+'</small></div></article>'
  })
  return pageStyle+'<header><h1>GTAmo　地標街面視線　'+text(which)+'</h1>'+
   '<p>共 '+plan.rows.length+' 列　WebKit 鏡位 '+frames.length+'　缺鏡位 '+plan.summary.missing.length+
   '　點圖可睇原尺寸。路旁位置及遮擋探線只供排查，未經實景驗收。</p></header>'+
   '<main>'+cards.join('\n')+'</main><footer>© OpenStreetMap contributors · ODbL 1.0　'+
   '地圖同步 '+text(plan.source.asOf)+'　遊戲模擬畫面，非實地相片。</footer></html>\n'
}

function imageInfo(file){
  const b=readFileSync(file)
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(b.toString('ascii',12,16),'IHDR')
  assert.equal(b.toString('ascii',b.length-8,b.length-4),'IEND')
  return {sha256:sha(b),bytes:b.length,width:b.readUInt32BE(16),height:b.readUInt32BE(20)}
}

function inspect(file,dir){
  const plan=json(file),report=join(dir,'report.json'),views=plan.rows.filter(r=>r.camera)
  assert.equal(plan.summary.rows,plan.rows.length)
  assert.equal(plan.summary.views,views.length)
  assert.equal(plan.summary.missing.length+views.length,plan.rows.length)
  const frames=review(views,json(report),name=>imageInfo(join(dir,name+'.png')))
  const info={...plan.summary,plan:sha(readFileSync(file)),report:sha(readFileSync(report)),
    clear:views.filter(r=>r.probes?.clear===3).length,
    possibleObstruction:views.filter(r=>r.probes?.clear<2).map(r=>r.key),frames}
  save(join(dir,'views.json'),info)
  const write=(name,items,title)=>writeFileSync(join(dir,name+'.html'),gallery(plan,frames,items,title),{flag:'wx'})
  write('index',plan.rows,'總表')
  for(let i=0;i<plan.rows.length;i+=12){
    const num=String(1+i/12).padStart(2,'0')
    write('sheet-'+num,plan.rows.slice(i,i+12),num+' / '+Math.ceil(plan.rows.length/12))
  }
  console.log('WebKit image sets are unverified until reviewed against field sources.',frames.length)
}

const [mode,input,output]=process.argv.slice(2)
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(mode==='plan'&&input&&output)await plan(input,output)
  else if(mode==='inspect'&&input&&output)await inspect(input,output)
  else throw Error('plan <registry.json> <new directory> | inspect <plan.json> <district directory>')
}
