import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Texture,Vector3,Raycaster} from 'three'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {selectView,napePreload} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {refineAmaralApproach,refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'

test('Taipa approaches have one floor when the far shore and local ground trade places',async t=>{
  const data=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const city=JSON.parse(gunzipSync(data('macao.json.gz')))
  city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
  const index=new CityIndex(city),alt=gradedRoads(city.roads),kernel=await makeKernel(data('ribbon.wasm'))
  const {scenery,resident}=napePreload(index,alt,city.roads.filter(isMarineRoad))
  const contour=city.land.find(p=>p.id===2).points
  const texture=new Texture(),atlas={color:texture,arm:texture,normal:texture}
  texture.userData.sharedSurface=true
  const mats={road:atlas,slab:atlas,walk:atlas},waterfront=new Waterfront(scenery,kernel,mats)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1)
  let live,probes=0
  try{
    for(const [z,camera] of [[1415,1506],[1505,1510],[1560,1560],[1636,1717],[1637,1637],[2104,2104],[2323.77,2323],[1636,1555]]){
      const x=-1367.19+(2323.77-z)*.182
      const view=selectView(index,alt,{x,z,id:1})
      assert.equal(view.district.land.some(p=>p.id===2),z>=1636.04)
      const next=new Zone(view,kernel,mats,true,resident,waterfront)
      live?.dispose();live=next
      waterfront.update(new Vector3(x,2.8,camera),0,0)
      assert.equal(waterfront.bank.visible,false)
      const ground=[]
      live.street.updateMatrixWorld(true)
      live.street.traverseVisible(o=>{if(o.isMesh&&o.material===live.street.sidewalk)ground.push(o)})
      function count(x,z){
        ray.ray.origin.set(x,.2,z)
        return ray.intersectObjects(ground,false).filter(h=>Math.abs(h.point.y+.024)<.00001).length
      }
      for(const id of [138278270,241738665]){
        const r=scenery.roads.find(f=>f.id===id)
        for(let i=1;i<r.points.length;i++){
          const [x0,z0]=r.points[i-1],[x1,z1]=r.points[i]
          for(const t of [.1,.5,.9]){
            const x=x0+(x1-x0)*t,z=z0+(z1-z0)*t
            assert.ok(contains(x,z,contour))
            assert.equal(count(x,z),1,'ground at '+[view.z,id,x,z])
            probes++
          }
        }
      }
      assert.equal(count(-1274.15,1730.15),0,'sea under bridge')
    }
    t.diagnostic(JSON.stringify({probes}))
  }finally{live?.dispose();waterfront.dispose();texture.dispose()}
})
