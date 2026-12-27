import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Raycaster,Texture,Vector2,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const material=()=>{const t=new Texture();t.userData.sharedSurface=true;return {color:t,normal:t,arm:t}}
const mats={road:material(),slab:material(),walk:material()}
const view=selectView(new CityIndex(city),gradedRoads(city.roads),{x:-445.5,z:255,id:1})
const original=new Avenue(view,kernel,mats)
attachCrossingTags(city)
const live=selectView(new CityIndex(city),gradedRoads(city.roads),{x:-445.5,z:255,id:2})
const street=new Avenue(live,kernel,mats)
after(()=>{original.dispose();street.dispose();for(const m of Object.values(mats))m.color.dispose()})

// Use the emitted geometry, including the thickness and angle of each edge.
// A centre-point test misses long runs and the skew at the central reservation.
function edges(avenue){
  avenue.updateMatrixWorld(true)
  const items=[]
  for(const mesh of avenue.children){
    if(!mesh.isInstancedMesh||!mesh.instanceColor)continue
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox
    for(let i=0;i<mesh.count;i++){
      const c=new Color(),m=new Matrix4()
      mesh.getColorAt(i,c)
      const kind=c.getHex()===0xb0ada5?'kerb':c.getHex()===0xf7c555?'yellow':undefined
      if(!kind)continue
      mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld)
      const quad=[[min.x,min.z],[max.x,min.z],[max.x,max.z],[min.x,max.z]].map(([x,z])=>{
        const p=new Vector3(x,0,z).applyMatrix4(m)
        return new Vector2(p.x,p.z)
      })
      items.push({kind,quad})
    }
  }
  return items
}
const old=edges(original),current=edges(street)
const asphalt=street.children.filter(o=>o.isMesh&&o.material.map===mats.road.color)

// Clip a footprint against the two sides of a 1 m deep strip centred on
// the road edge. Project only the clipped part across the walking direction.
function clip(points,sign){
  const out=[]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    const u=.5-sign*a.y,v=.5-sign*b.y
    if(u>=0)out.push(a)
    if((u<0)!==(v<0))out.push(a.clone().lerp(b,u/(u-v)))
  }
  return out
}
function spans(items,kind,origin,walk,side,half){
  const out=[]
  for(const item of items)if(item.kind===kind){
    const local=item.quad.map(p=>{
      const q=p.clone().sub(origin)
      return new Vector2(walk.cross(q),side*q.dot(walk)-half)
    })
    const x=clip(clip(local,1),-1).map(p=>p.x)
    if(x.length)out.push([Math.min(...x),Math.max(...x)])
  }
  return out.sort(([a],[b])=>a-b)
}
function blocked(intervals){
  let end=-2,length=0
  for(const [a,b] of intervals){
    length+=Math.max(0,Math.min(2,b)-Math.max(end,a))
    end=Math.max(end,b)
  }
  return length
}
const {roads,paths,crossings}=live.district
for(const [id,way,pathId] of [[8676744419,708078919,936392055],[8676744420,206824232,936392055],
  [8676728116,819061611,936392054],[1942291743,488336079,936392054]]){
  const marker=crossings.find(m=>m.id===id),origin=new Vector2(...marker.p)
  const path=paths.find(p=>p.id===pathId),i=path.nodes.indexOf(id)
  const neighbour=path.points[i+1]??path.points[i-1]
  const walk=new Vector2(...neighbour).sub(origin).normalize()
  const half=roads.find(r=>r.id===way).width/2
  const samples=[]
  for(const side of [-1,1])for(const kind of ['kerb','yellow']){
    const at=items=>spans(items,kind,origin,walk,side,half)
    samples.push({side,kind,before:at(old),now:at(current)})
  }
  test(id+' leaves both four-metre walk-line openings clear of raised edges and yellow paint',t=>{
    assert.equal(marker.crossing,'traffic_signals')
    const failures=[]
    for(const {side,kind,now} of samples){
      const m=blocked(now)
      t.diagnostic(side+' '+kind+' '+m.toFixed(4)+' m / 4 m ('+(m*25).toFixed(2)+'%)')
      if(m>.001)failures.push({side,kind,blockedMetres:m})
    }
    assert.deepEqual(failures,[])
  })
  test(id+' preserves existing edges outside the opening and asphalt across the carriageway',()=>{
    for(const {side,kind,before,now} of samples){
      const covers=(list,x)=>list.some(([lo,hi])=>lo<=x&&x<=hi)
      let probes=0
      for(let d=3;d<=8;d+=.5)for(const x of [-d,d])if(covers(before,x)){
        probes++
        assert.ok(covers(now,x),'lost '+kind+' on side '+side+' at '+x+' m')
      }
      assert.ok(probes>0,'missing original '+kind+' control samples on side '+side)
    }
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2)
    for(const d of [-1.9,0,1.9])for(const u of [-half+.5,0,half-.5]){
      const p=origin.clone().addScaledVector(walk,u).addScaledVector(new Vector2(-walk.y,walk.x),d)
      ray.ray.origin.set(p.x,1,p.y)
      const hit=ray.intersectObjects(asphalt,false)[0]
      assert.ok(hit&&hit.face.normal.y>.99&&Math.abs(hit.point.y)<.02,'missing road at '+p.toArray())
    }
  })
}
