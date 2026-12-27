import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Texture,Vector2,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const index=new CityIndex(city),altitude=gradedRoads(city.roads)
const view=(x=-678.97,z=332.96)=>selectView(index,altitude,{x,z,id:1})
const material=()=>{const t=new Texture();t.userData.sharedSurface=true;return {color:t,normal:t,arm:t}}
const mats={road:material(),slab:material(),walk:material()}
after(()=>{for(const m of Object.values(mats))m.color.dispose()})
const link=562896852,west=488299630,bridge=138279930
const roads=[west,link,488299629,562896851,138279929,bridge].map(id=>city.roads.find(r=>r.id===id))

function emitted(v,replaced){
  const street=new Avenue(v,kernel,mats,replaced)
  try{
    const items=[],m=new Matrix4(),c=new Color()
    for(const mesh of street.children){
      if(!mesh.isInstancedMesh||!mesh.instanceColor)continue
      for(let i=0;i<mesh.count;i++){
        mesh.getColorAt(i,c)
        const color=c.getHex()
        const kind=color===0xb0ada5?'kerb':color===0xf7c555?'yellow':color===0x9a9da2?'rail':undefined
        if(!kind)continue
        mesh.getMatrixAt(i,m)
        const quad=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,z])=>{
          const p=new Vector3(x,0,z).applyMatrix4(m)
          return new Vector2(p.x,p.z)
        })
        // Identify each emitted edge by its actual bearing and perpendicular
        // setback from the OSM segment. Retain the full-width footprint.
        const p=quad[0].clone().lerp(quad[2],.5),edge=quad[1].clone().sub(quad[0])
        for(const r of roads)for(let j=1;j<r.points.length;j++){
          const a=new Vector2(...r.points[j-1]),d=new Vector2(...r.points[j]).sub(a)
          const len=d.length(),u=d.normalize(),q=p.clone().sub(a)
          if(q.dot(u)<0||q.dot(u)>len||Math.abs(u.cross(edge))>.0002)continue
          const offset=r.width/2+(kind==='kerb'?.07:kind==='yellow'?-.15:.03)
          if(Math.abs(Math.abs(u.cross(q))-offset)>.0002)continue
          items.push({id:r.id,j,kind,side:Math.sign(u.cross(q)),length:edge.length(),quad})
        }
      }
    }
    return items
  }finally{street.dispose()}
}

// Positive overlap on every separating axis means a real intersection.
function intersects(a,b){
  for(const poly of [a,b])for(let i=0;i<poly.length;i++){
    const axis=poly[(i+1)%poly.length].clone().sub(poly[i]).rotateAround(new Vector2(),Math.PI/2).normalize()
    const p=a.map(v=>v.dot(axis)),q=b.map(v=>v.dot(axis))
    if(Math.min(Math.max(...p),Math.max(...q))-Math.max(Math.min(...p),Math.min(...q))<.0001)return false
  }
  return true
}
function triangles(r){
  const strip=ribbonData(kernel,r,altitude,-r.width/2,r.width/2)
  const p=i=>new Vector2(strip[i],strip[i+2]),out=[]
  for(let i=7;i<strip.length;i+=7)out.push([p(i-7),p(i-4),p(i)],[p(i),p(i-4),p(i+3)])
  return out
}
const decks=roads.map(r=>({id:r.id,tris:triangles(r)}))
const label=e=>[e.id,e.j,e.kind,e.side].join('/')
test('westbound fork leaves no kerb or yellow stripe inside the other rendered road',t=>{
  const items=emitted(view())
  for(const kind of ['kerb','yellow'])for(const id of [west,link]){
    assert.ok(items.some(e=>e.id===id&&e.kind===kind),'no '+id+' '+kind)
  }
  const hits=[]
  for(const e of items)for(const road of decks){
    if((e.id===link)===(road.id===link))continue
    if(road.tris.some(tri=>intersects(e.quad,tri)))hits.push([label(e),road.id])
  }
  t.diagnostic(hits.length+' kerb / paint instances entering another road')
  assert.deepEqual(hits,[])
})

test('outer kerbs survive and the fork opens identically in four streaming windows',()=>{
  const fork=e=>e.id===link||(e.id===west&&e.j===1)
  const items=emitted(view()).filter(fork)
  for(const branch of items.filter(e=>e.id===link))for(const road of items.filter(e=>e.id===west)){
    assert.ok(!intersects(branch.quad,road.quad),label(branch)+' touches '+label(road))
  }
  for(const kind of ['kerb','yellow']){
    const lengths=(id,side)=>items.filter(e=>e.id===id&&e.kind===kind&&e.side===side).reduce((n,e)=>n+e.length,0)
    assert.ok(lengths(west,-1)>15.5,'outer edge of the main road')
    assert.ok(lengths(west,1)>1,'tip of the central reservation')
    assert.ok(lengths(link,-1)>4&&lengths(link,1)>11,'both sides of the slip lane')
  }
  for(const q of [[-602.92,303.44],[-756.40,360.36],[-837.70,371.04]]){
    assert.deepEqual(emitted(view(...q)).filter(fork),items)
  }
})

test('a missing, disconnected or elevated connector cannot remove the main road edge',()=>{
  const v=view(),d=v.district,r=d.roads.find(way=>way.id===link)
  const first=e=>e.id===west&&e.j===1
  const intact=emitted(v,link).filter(first)
  assert.equal(intact.length,4)
  assert.ok(intact.every(e=>e.length>15.5))
  for(const patch of [null,{bridge:true},{tunnel:true},{layer:1},{nodes:r.nodes.with(0,-42)}]){
    const roads=d.roads.flatMap(way=>way===r?(patch?[{...r,...patch}]:[]):[way])
    const changed={...v,district:{...d,roads},altitude:new Map(v.altitude).set(-42,0)}
    assert.deepEqual(emitted(changed).filter(first),intact,JSON.stringify(patch))
  }
  for(const y of [undefined,2]){
    const altitude=new Map(v.altitude)
    if(y===undefined)altitude.delete(r.nodes[1])
    else altitude.set(r.nodes[1],y)
    assert.deepEqual(emitted({...v,altitude}).filter(first),intact)
  }
})

test('the next bridge retains both approach edges and all guard rails',()=>{
  const v=view(-837.70,371.04),mouth=e=>e.id===bridge||(e.id===west&&e.j===9)
  const items=emitted(v).filter(mouth)
  assert.deepEqual(items,emitted(v,link).filter(mouth))
  for(const side of [-1,1])for(const kind of ['kerb','yellow','rail']){
    assert.ok(items.some(e=>e.side===side&&e.id===bridge&&e.kind===kind&&e.length>190))
    if(kind!=='rail')assert.ok(items.some(e=>e.side===side&&e.id===west&&e.kind===kind&&e.length>13))
  }
})
