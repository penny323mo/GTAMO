import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Group,Matrix4,Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Props,freeGroup} from '../src/render/geometry.ts'
import {Avenue} from '../src/render/avenue.ts'
import {paintSunStop,sunStop} from '../src/roma/sun-stop.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const here=selectView(index,alt,{x:-460.2,z:247.4,id:1})
const {roads,crossings}=here.district
const way=roads.find(r=>r.id===708078919),marker=crossings.find(m=>m.id===8676744419)
const [bx,bz]=marker.p,[ax,az]=way.points[way.nodes.indexOf(marker.id)-1]
const len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len
const upstream=p=>(bx-p.x)*ux+(bz-p.z)*uz
const offset=p=>(p.x-bx)*uz-(p.z-bz)*ux
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.0001,actual+' ≠ '+expected)

test('east approach has one stable westbound reference across resident and street views',()=>{
  const stop=sunStop(roads,crossings,here.altitude)
  assert.ok(stop&&stop.ux<0&&stop.uz>0)
  close(stop.ux,ux);close(stop.uz,uz)
  close(upstream(stop),stop.setback);close(offset(stop),0)
  close(stop.setback,3.42);close(stop.depth,.50);close(stop.width,way.width-.70)
  const {resident}=napePreload(index,alt)
  assert.deepEqual(sunStop(resident.district.roads,resident.district.crossings,resident.altitude),stop)
})

test('missing, altered, reversed or grade-separated features cannot leave a floating bar',()=>{
  for(const patch of [undefined,{id:-1},{width:8},{lanes:1},{bridge:true},{tunnel:true},{layer:1},
    {oneway:false},{nodes:way.nodes.toReversed()},{points:way.points.toReversed()},
    {points:way.points.with(1,[ax+.2,az])},{nodes:way.nodes.with(2,-1)}]){
    const modified=roads.flatMap(r=>r!==way?[r]:patch?[{...r,...patch}]:[])
    assert.equal(sunStop(modified,crossings,alt),undefined,JSON.stringify(patch))
  }
  for(const list of [[],[{...marker,id:-1}],[{...marker,p:[bx+.5,bz]}]]){
    assert.equal(sunStop(roads,list,alt),undefined)
  }
  assert.equal(sunStop(roads,crossings,new Map(alt).set(marker.id,2)),undefined)
  assert.equal(sunStop(roads,crossings,new Map()),undefined)
})

function measure(mesh,i){
  const m=new Matrix4(),c=new Color()
  mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
  const centre=new Vector3().setFromMatrixPosition(m),corners=[]
  for(const x of [-.5,.5])for(const z of [-.5,.5])corners.push(new Vector3(x,0,z).applyMatrix4(m))
  return {m,centre,corners,color:c.getHex(),u:upstream(centre),v:offset(centre)}
}

test('one white two-triangle instance sits on asphalt with clearance to all existing paint',async t=>{
  const props=new Props(),g=new Group()
  t.after(()=>freeGroup(g))
  props.stripe(0,.003,0,1,.1,0xeeeae1)
  paintSunStop(props,sunStop(roads,crossings,here.altitude))
  props.emit(g)
  assert.equal(g.children.length,1)
  const batch=g.children[0]
  assert.equal(batch.name,'furniture-stripe');assert.equal(batch.count,2)
  assert.equal(batch.geometry.index.count,6)
  const bar=measure(batch,1)
  assert.equal(bar.color,0xf6f6f4)
  close(bar.centre.y,.003)
  for(const p of bar.corners){
    close(Math.abs(upstream(p)-3.42),.25);close(Math.abs(offset(p)),3.125)
  }

  function material(){
    const tex=new Texture()
    tex.userData.sharedSurface=true
    t.after(()=>tex.dispose())
    return {color:tex,arm:tex,normal:tex}
  }
  const mats={road:material(),walk:material(),slab:material()}
  const street=new Avenue(here,await makeKernel(readFileSync('public/ribbon.wasm')),mats)
  t.after(()=>street.dispose())
  street.updateMatrixWorld(true)
  const asphalt=street.children.filter(o=>o.isMesh&&o.material.map===mats.road.color)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1)
  for(let i=0;i<=12;i++)for(const j of [-.5,0,.5]){
    ray.ray.origin.set(i/12-.5,0,j).applyMatrix4(bar.m)
    const hit=ray.intersectObjects(asphalt,false)[0]
    assert.ok(hit&&hit.distance>0&&hit.distance<.02&&hit.face.normal.y>.99)
  }
  const items=[]
  for(const o of street.children)if(o.name==='furniture-stripe'){
    for(let i=0;i<o.count;i++){
      const p=measure(o,i)
      if(Math.abs(p.u)<12&&Math.abs(p.v)<3.5)items.push(p)
    }
  }
  const zebra=items.filter(p=>p.color===0xebece2&&Math.abs(p.u)<.1)
  const dashes=items.filter(p=>p.color===0xeeeae1&&p.u>0&&Math.abs(p.v)<.1)
  const yellow=items.filter(p=>p.color===0xf7c555&&p.u>0)
  assert.equal(zebra.length,9);assert.ok(dashes.length);assert.ok(yellow.length>=2)
  const gap=Math.min(...bar.corners.map(upstream))-Math.max(...zebra.flatMap(p=>p.corners.map(upstream)))
  const dashGap=Math.min(...dashes.flatMap(p=>p.corners.map(upstream)))-Math.max(...bar.corners.map(upstream))
  const edgeGap=Math.min(...yellow.flatMap(p=>p.corners.map(q=>Math.abs(offset(q)))))-3.125
  t.diagnostic(JSON.stringify({centre:bar.centre,gap,dashGap,edgeGap}))
  assert.ok(gap>=1.4&&gap<=2)
  assert.ok(dashGap>.15&&edgeGap>.14)
})
