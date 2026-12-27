import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3,Raycaster} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {makeKernel,gradedRoads} from '../src/world/street.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
const live=selectView(new CityIndex(city),gradedRoads(city.roads),{x:-445.5,z:255,id:1})
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
function surface(){
  const t=new Texture()
  t.userData.sharedSurface=true
  return {color:t,normal:t,arm:t}
}
const materials={road:surface(),slab:surface(),walk:surface()}
const street=new Avenue(live,kernel,materials)
street.updateMatrixWorld(true)
const land=street.children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.material.map)
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2)
function sample(x,z){
  ray.ray.origin.set(x,1,z)
  const hit=ray.intersectObjects(land,false)[0]
  if(!hit)return 'void'
  for(const [name,item] of Object.entries(materials))if(item.color===hit.object.material.map)return name
  return hit.object.name
}
after(()=>{street.dispose();for(const item of Object.values(materials))item.color.dispose()})
for(const [label,id,from,to] of [['east',936392055,8676744420,8676744419],['north',936392054,1942291743,8676728116]]){
  test(label+' refuge carries the whole four-metre passage between paired signal lines',t=>{
    const path=live.district.paths.find(r=>r.id===id)
    const first=path.nodes.indexOf(from),last=path.nodes.indexOf(to)
    assert.ok(first>=0&&last>first)
    for(const node of [from,to])assert.ok(live.district.crossings.some(m=>m.id===node&&m.crossing==='traffic_signals'))
    const totals={},bad=[]
    for(let i=first;i<last;i++){
      const [x,z]=path.points[i],[a,b]=path.points[i+1],len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len
      for(let step=.1;step<len;step+=.2)for(const side of [-1.95,-1.6,0,1.6,1.95]){
        const X=x+u*step-v*side,Z=z+v*step+u*side,kind=sample(X,Z)
        totals[kind]=(totals[kind]??0)+1
        if(!['road','slab','walk'].includes(kind))bad.push([+X.toFixed(3),+Z.toFixed(3),kind])
      }
    }
    t.diagnostic(JSON.stringify({id,totals,firstThree:bad.slice(0,3)}))
    assert.ok(totals.road&&totals.walk)
    assert.equal(bad.length,0,'exposed lawn or gap in the walkable refuge')
  })
}
test('the island tips outside the passage stay green, and the yellow box stays paved',()=>{
  for(const [x,z] of [[-447.865,245.115],[-460.274,235.112],[-458.894,224.43],[-490,254.6]]){
    assert.equal(sample(x,z),'NAPE · planted ground',x+' '+z)
  }
  for(const [x,z] of [[-460.2,247.4],[-451.57,250.27],[-468.83,244.67],[-451.62,240.4],[-468.79,254.25]])assert.equal(sample(x,z),'road')
})

test('the NPC foot sampler and rendered land agree across both refuge aprons and retained grass',async()=>{
  const {pedestrianFloor}=await import('../src/life/pedestrian-floor.ts')
  const floor=pedestrianFloor(live)({x:-445.5,y:0,z:255,plan:{}})
  assert.ok(floor)
  for(const [x,z,kind,y] of [
    [-443.875,244.029,'walk',-.014],[-446.938,245.15,'walk',-.014],
    [-461.571,232.303,'walk',-.014],[-458.394,229.699,'walk',-.014],
    [-447.865,245.115,'NAPE · planted ground',-.019],[-460.274,235.112,'NAPE · planted ground',-.019],
    [-446.25,239.24,'road',-.008],[-468.90,229.01,'road',-.008],
  ]){
    assert.equal(floor(x,z),y,'footing at '+[x,z])
    assert.equal(sample(x,z),kind,'surface at '+[x,z])
  }
})

test('only the paired spans grow, without changing the feeder paths, route data or ordinary paths',async()=>{
  const {sunRefugePaths}=await import('../src/roma/sun-refuge.ts')
  const d=live.district,original=JSON.stringify(d)
  const output=[...sunRefugePaths(d,live.altitude)]
  for(const [id,from,to] of [[936392055,8676744420,8676744419],[936392054,1942291743,8676728116]]){
    const source=d.paths.find(p=>p.id===id),runs=output.filter(p=>p.id===id)
    const segments=runs.flatMap(r=>r.nodes.slice(1).map((node,i)=>[r.nodes[i],node,r.width]))
    const first=source.nodes.indexOf(from),last=source.nodes.indexOf(to)
    assert.deepEqual(segments,source.nodes.slice(1).map((node,i)=>[source.nodes[i],node,i>=first&&i<last?4:source.width]))
  }
  for(const p of d.paths)if(![936392054,936392055].includes(p.id))assert.ok(output.includes(p))
  assert.equal(JSON.stringify(d),original)
})

test('old, interrupted, raised or displaced crossing pairs keep their source widths',async()=>{
  const {sunRefugePaths}=await import('../src/roma/sun-refuge.ts')
  const d=live.district
  for(const [id,node,road] of [[936392055,8676744420,206824232],[936392054,1942291743,488336079]]){
    const changed=fn=>({...d,paths:d.paths.map(p=>p.id===id?fn(p):p)})
    const stale=[
      {...d,crossings:d.crossings.filter(m=>m.id!==node)},
      {...d,crossings:d.crossings.map(m=>m.id===node?{...m,crossing:'marked'}:m)},
      {...d,crossings:d.crossings.map(m=>m.id===node?{...m,p:[m.p[0]+.03,m.p[1]]}:m)},
      {...d,roads:d.roads.filter(r=>r.id!==road)},
      {...d,roads:d.roads.map(r=>r.id===road?{...r,bridge:true}:r)},
      changed(p=>({...p,points:p.points.map(([x,z],i)=>[x+(i===1?.1:0),z])})),
      changed(p=>({...p,nodes:p.nodes.slice(1)})),changed(p=>({...p,width:3,widthSource:'tag'})),
      changed(p=>({...p,layer:1})),changed(p=>({...p,tunnel:true})),
    ]
    for(const [data,altitude,replaced] of [...stale.map(q=>[q,live.altitude]),
        [d,new Map(live.altitude).set(node,1)],[d,live.altitude,road],[d,live.altitude,708079739]]){
      const source=data.paths.find(p=>p.id===id)
      const actual=[...sunRefugePaths(data,altitude,replaced)].filter(p=>p.id===id)
      assert.equal(actual.length,1)
      assert.equal(actual[0],source)
    }
  }
})
