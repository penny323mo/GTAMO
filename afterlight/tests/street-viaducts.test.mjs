import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {gradedRoads} from '../src/world/street.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {createViaducts,parapetRuns} from '../src/render/viaducts.ts'

const source=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const roads=refineMarineRoads(source.roads),alt=gradedRoads(roads),runs=parapetRuns(roads,alt)
const size=r=>Math.hypot(r.a[0]-r.b[0],r.a[1]-r.b[1])
test('every lone flyover in the city has a parapet along both sides',()=>{
  const by=new Map();for(const r of runs)by.set(r.road,(by.get(r.road)??0)+size(r))
  for(const id of [554181220,138279940,496825017]){
    const r=roads.find(r=>r.id===id);let high=0
    for(let i=1;i<r.points.length;i++)if(Math.min(alt.get(r.nodes[i-1]),alt.get(r.nodes[i]))>.35)high+=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])
    assert.ok(by.get(r)>high*1.55,id+' fenced '+Math.round(by.get(r)??0)+' of '+Math.round(high*2))
  }
  assert.ok(runs.reduce((n,r)=>n+size(r),0)>50000)
})
test('no parapet crosses the lanes of a road at the same height',()=>{
  let bad=0
  for(const r of runs)for(const t of [.1,.5,.9]){
    const x=r.a[0]+(r.b[0]-r.a[0])*t,z=r.a[1]+(r.b[1]-r.a[1])*t,y=r.y0+(r.y1-r.y0)*t
    for(const q of near(x,z)){
      if(q.r===r.road)continue
      const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],l=dx*dx+dz*dz;if(l<1)continue
      const k=((x-q.a[0])*dx+(z-q.a[1])*dz)/l;if(k<0||k>1)continue
      if(Math.abs(q.y0+(q.y1-q.y0)*k-y)<1&&Math.hypot(x-q.a[0]-dx*k,z-q.a[1]-dz*k)<q.r.width/2-.8)bad++
    }
  }
  assert.ok(bad<runs.length*3*.004,bad+' of '+runs.length*3+' samples stand in a lane')
})
const tiles=new Map()
for(const r of roads)if(!r.tunnel)for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],s={r,a,b,y0:alt.get(r.nodes[i-1]),y1:alt.get(r.nodes[i])}
  for(let x=Math.floor((Math.min(a[0],b[0])-9)/40);x<=Math.floor((Math.max(a[0],b[0])+9)/40);x++)for(let z=Math.floor((Math.min(a[1],b[1])-9)/40);z<=Math.floor((Math.max(a[1],b[1])+9)/40);z++){const k=x+','+z;if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(s)}
}
function near(x,z){return tiles.get(Math.floor(x/40)+','+Math.floor(z/40))??[]}
test('piers keep out of the streets below and rails stop a car',()=>{
  const {obstacles,mesh}=createViaducts(roads,alt),piers=obstacles.filter(o=>o.base===undefined),rails=obstacles.filter(o=>o.rail)
  assert.ok(piers.length>300,String(piers.length));assert.ok(rails.length&&rails.every(o=>o.height>1.04&&o.width<.3))
  for(const o of piers)for(const q of near(o.x,o.z)){
    const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],l=dx*dx+dz*dz;if(l<1)continue
    const k=((o.x-q.a[0])*dx+(o.z-q.a[1])*dz)/l;if(k<0||k>1||q.y0+(q.y1-q.y0)*k>o.height-1.2)continue
    assert.ok(Math.hypot(o.x-q.a[0]-dx*k,o.z-q.a[1]-dz*k)>q.r.width/2+.4,'pier in '+(q.r.zh||q.r.id)+' at '+[o.x,o.z])
  }
  assert.ok(mesh.geometry.getAttribute('position').array.every(Number.isFinite))
})
test('a bridge laid level over the sea has rails from shore to shore, a street on land has none',()=>{
 const way=(id,x,bridge)=>({id,kind:'primary',points:[[x,-60],[x,60]],nodes:[id*10,id*10+1],width:7,layer:0,bridge,tunnel:false,zh:'',pt:''})
 const roads=[way(1,0,true),way(2,80,false)],alt=new Map(roads.flatMap(r=>r.nodes.map(n=>[n,0]))),sea=(x,z)=>Math.abs(z)<40
 assert.equal(parapetRuns(roads,alt).length,0)
 const runs=parapetRuns(roads,alt,()=>false,undefined,sea)
 assert.ok(runs.length>=2&&runs.every(r=>r.road.id===1&&Math.abs(r.a[1])<=42&&Math.abs(r.b[1])<=42))
 for(const side of [-1,1])assert.ok(runs.filter(r=>r.side===side).reduce((s,r)=>s+Math.abs(r.a[1]-r.b[1]),0)>76)
})
