import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Raycaster,Texture,Vector2,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
const view=selectView(new CityIndex(city),gradedRoads(city.roads),{x:-460.2,z:247.4,id:1})
const {roads,paths,crossings}=view.district
const path=paths.find(p=>p.id===936392055)
const west=8676744419,east=8676744420
const point=id=>new Vector2(...path.points[path.nodes.indexOf(id)])
const walk=point(west).sub(point(east)).normalize()
const normal=v=>new Vector2(-v.y,v.x)
const project=(p,origin,u)=>p.clone().sub(origin).dot(u)
const close=(x,y)=>assert.ok(Math.abs(x-y)<.00005,x+' ≠ '+y)

function material(){
  const map=new Texture()
  map.userData.sharedSurface=true
  return {color:map,arm:map,normal:map}
}
const mats={road:material(),walk:material(),slab:material()}
const street=new Avenue(view,await makeKernel(readFileSync('public/ribbon.wasm')),mats)
after(()=>{street.dispose();for(const m of Object.values(mats))m.color.dispose()})
street.updateMatrixWorld(true)
const asphalt=street.children.filter(o=>o.isMesh&&o.material.map===mats.road.color)

// Read the actual instanced planes. Their long axis can be local X or local Z.
const paint=[]
for(const mesh of street.children)if(mesh.name==='furniture-stripe'){
  const verts=mesh.geometry.getAttribute('position')
  for(let i=0;i<mesh.count;i++){
    const m=new Matrix4(),color=new Color()
    mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld)
    const pos=new Vector3().setFromMatrixPosition(m)
    const centre=new Vector2(pos.x,pos.z)
    if(centre.distanceTo(point(east))>32)continue
    mesh.getColorAt(i,color)
    const quad=[0,1,3,2].map(k=>{
      const p=new Vector3().fromBufferAttribute(verts,k).applyMatrix4(m)
      return new Vector2(p.x,p.z)
    })
    const [a,b]=[1,3].map(k=>quad[k].clone().sub(quad[0])).sort((x,y)=>y.length()-x.length())
    paint.push({quad,centre,y:pos.y,dir:a.clone().normalize(),length:a.length(),depth:b.length(),
      white:Math.min(color.r,color.g,color.b)>.65,color:color.getHex()})
  }
}

// Separating axes catch crossing rectangles even when neither contains the other's corners.
// For disjoint rectangles the closest pair consists of a vertex and a closed edge.
function gap(a,b){
  let separated=false,distance=Infinity
  for(const [q,r] of [[a,b],[b,a]])for(let i=0;i<q.length;i++){
    const p=q[i],edge=q[(i+1)%q.length].clone().sub(p),n=normal(edge)
    const heights=q.map(v=>v.dot(n)),other=r.map(v=>v.dot(n))
    if(Math.max(...heights)<Math.min(...other)||Math.max(...other)<Math.min(...heights))separated=true
    for(const v of r){
      const t=Math.max(0,Math.min(1,project(v,p,edge)/edge.lengthSq()))
      distance=Math.min(distance,p.clone().addScaledVector(edge,t).distanceTo(v))
    }
  }
  return separated?distance:0
}

const bars=id=>paint.filter(p=>p.white&&p.centre.distanceTo(point(id))<3&&p.length>5)
const stop=()=>paint.filter(p=>p.white&&p.centre.distanceTo(point(west))<7&&p.length>5&&p.depth>.4)
for(const [id,way] of [[west,708078919],[east,206824232]]){
  test(id+' has two 15 cm lines parallel to footway 936392055 and centred on its node',()=>{
    assert.equal(crossings.find(m=>m.id===id).crossing,'traffic_signals')
    const road=roads.find(r=>r.id===way)
    assert.deepEqual(road.points[road.nodes.indexOf(id)],point(id).toArray())
    const pair=bars(id)
    assert.equal(pair.length,2)
    for(const bar of pair){
      close(bar.depth,.15)
      assert.ok(bar.length>=road.width-1&&bar.length<=road.width)
      close(bar.dir.cross(walk),0)
      close(project(bar.centre,point(id),walk),0)
    }
    close(pair[0].centre.clone().lerp(pair[1].centre,.5).distanceTo(point(id)),0)
  })

  test(id+' has four clear metres between inner edges, free of dashes and yellow hatching',()=>{
    const pair=bars(id)
    assert.equal(pair.length,2)
    close(gap(pair[0].quad,pair[1].quad),4)
    const ends=pair.map(p=>p.quad.slice().sort((a,b)=>b.distanceToSquared(point(id))-a.distanceToSquared(point(id))))
    const outside=ends.map(q=>q.slice(0,2).sort((a,b)=>a.dot(walk)-b.dot(walk)))
    const area=[...outside[0],...outside[1].reverse()]
    for(const p of paint)if(!pair.includes(p))assert.ok(gap(area,p.quad)>0,id+' overlaps '+p.color.toString(16)+' at '+p.centre.toArray())
  })
}

test('the 50 cm westbound stop bar clears the nearest actual walk-line edge by at least 2 m',t=>{
  const found=stop(),pair=bars(west)
  assert.equal(found.length,1);assert.equal(pair.length,2)
  const [bar]=found
  close(bar.depth,.50)
  const gapToWalk=Math.min(...pair.map(p=>gap(bar.quad,p.quad)))
  t.diagnostic('nearest stop-to-walk edge '+gapToWalk+' m')
  assert.ok(project(bar.centre,point(west),normal(walk))<0)
  assert.ok(gapToWalk>=2)
  for(const p of paint)if(p!==bar)assert.ok(gap(bar.quad,p.quad)>0,'stop overlaps '+p.color.toString(16))
})

test('three outgoing lanes at 8676744420 have two separated rows of dashes, no centre dash',()=>{
  const road=roads.find(r=>r.id===206824232)
  assert.equal(road.lanes,3)
  const origin=point(east),next=new Vector2(...road.points[road.nodes.indexOf(east)+1])
  const len=next.distanceTo(origin),along=next.sub(origin).normalize(),side=normal(along)
  const rows=[[],[]]
  for(const p of paint){
    const d=project(p.centre,origin,along),v=project(p.centre,origin,side)
    if(!p.white||d<=0||d>=len||Math.abs(v)>=road.width/2||Math.abs(p.dir.dot(along))<.9999)continue
    assert.ok(Math.abs(Math.abs(v)-road.width/6)<.2,'divider offset '+v)
    assert.ok(p.depth<.2&&p.length>.2&&p.length<4)
    rows[Number(v>0)].push([d-p.length/2,d+p.length/2])
  }
  for(const row of rows){
    row.sort((a,b)=>a[0]-b[0])
    assert.ok(row.length>=2,'missing a row of broken lane markings')
    for(let i=1;i<row.length;i++)assert.ok(row[i][0]>row[i-1][1])
  }
})

test('all five white bars lie on the asphalt and clear the yellow box and road edges',()=>{
  const all=[...bars(west),...bars(east),...stop()]
  assert.equal(all.length,5)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1)
  for(const color of [0xffc322,0xf7c555]){
    const yellow=paint.filter(p=>p.color===color)
    assert.ok(yellow.length)
    for(const bar of all)for(const line of yellow)assert.ok(gap(bar.quad,line.quad)>0)
  }
  for(const bar of all)for(let i=0;i<=12;i++)for(const j of [-.5,0,.5]){
    const v=bar.centre.clone().addScaledVector(bar.dir,(i/12-.5)*bar.length).addScaledVector(normal(bar.dir),j*bar.depth)
    ray.ray.origin.set(v.x,bar.y,v.y)
    const hit=ray.intersectObjects(asphalt,false)[0]
    assert.ok(hit&&hit.distance>0&&hit.distance<.02&&hit.face.normal.y>.99)
  }
})
