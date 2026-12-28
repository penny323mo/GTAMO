import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Texture,Vector3,Raycaster} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {Horizon} from '../src/render/horizon.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView,napePreload} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {refineAmaralApproach,refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {frames} from '../src/roma/straits-frames.ts'

test('Carvalho asphalt covers both chord changes through each visible near/far handoff',async t=>{
  const data=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const city=JSON.parse(gunzipSync(data('macao.json.gz')))
  city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
  const alt=gradedRoads(city.roads),index=new CityIndex(city),kernel=await makeKernel(data('ribbon.wasm'))
  const bridge=city.roads.find(r=>r.id===22988070),run=frames('carvalho',[bridge],alt)
  const {scenery}=napePreload(index,alt,city.roads.filter(isMarineRoad))
  const far=new Horizon({...scenery,buildings:scenery.buildings.slice(0,2)},kernel,new Set())
  const road=far.getObjectByName('NAPE road continuations')
  const texture=new Texture(),atlas={color:texture,normal:texture,arm:texture}
  texture.userData.sharedSurface=true
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.4)
  const checks=new Set(),missing=[]
  try{
    for(const [x,z] of [[30,5],[-926,-331],[-930.64,-72.62],[-1068,686],[-1367.19,2323.77],[-1367.19,2555]]){
      const view=selectView(index,alt,{id:1,x,z})
      const near=new Avenue(view,kernel,{road:atlas,walk:atlas,slab:atlas})
      try{
        near.updateMatrixWorld(true)
        far.replace(view.district);far.updateMatrixWorld(true)
        const owner=id=>view.district.roads.some(r=>r.id===id)?'A':far.visibleRoad(id)?'H':''
        const asphalt=road.visible?[road]:[]
        near.traverseVisible(o=>{if(o.isMesh&&o.material===near.asphalt)asphalt.push(o)})
        for(const [id,z,dir,edge] of [[1463993665,run.start,-1,.0253],[138278270,run.end,1,.0966]]){
          if(!owner(id)||!owner(bridge.id))continue
          const s=run.at(z),key=id+'-'+owner(bridge.id)+owner(id)
          checks.add(key)
          if(id===138278270){
            ray.ray.origin.set(-1367.180210007685,.2,2323.7720579466295)
            assert.ok(ray.intersectObjects(asphalt,false).length,'Taipa centreline float32 seam')
          }
          for(const u of [-3.375,-3.35,-3,-1.7,0,1.7,3,3.35,3.375]){
            const length=edge*u/3.375
            for(const distance of [-.012,.0004,length*.15,length*.5,length*.85,length-.0004,edge+.012]){
              ray.ray.origin.fromArray(s.q(u,.2,dir*distance))
              const hit=ray.intersectObjects(asphalt,false)[0]
              if(!hit||hit.point.y<-.011)missing.push({key,u,distance})
            }
          }
        }
      }finally{near.dispose()}
    }
  }finally{far.dispose();texture.dispose()}
  t.diagnostic(JSON.stringify({checks:[...checks],misses:missing.length,first:missing[0]}))
  for(const key of ['1463993665-HH','1463993665-HA','1463993665-AH','1463993665-AA',
    '138278270-HH','138278270-HA','138278270-AH','138278270-AA'])assert.ok(checks.has(key),key)
  assert.equal(missing.length,0)
})

test('the far bridge retains both mapped Taipa approaches without adding them to the marine span',()=>{
  const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
  const index=new CityIndex(city),alt=gradedRoads(city.roads),marine=city.roads.filter(isMarineRoad)
  const {scenery}=napePreload(index,alt,marine)
  const without=napePreload(index,alt,marine.filter(r=>r.id!==22988070)).scenery
  for(const id of [138278270,241738665]){
    const selected=scenery.roads.filter(r=>r.id===id)
    assert.equal(selected.length,1)
    assert.ok(selected[0].nodes.includes(247812353))
    for(const n of selected[0].nodes)assert.equal(scenery.altitude.get(n),alt.get(n))
    assert.ok(!scenery.marine.some(r=>r.id===id))
    assert.ok(!without.roads.some(r=>r.id===id))
  }
})
