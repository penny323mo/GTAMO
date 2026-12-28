import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Vector2,Vector3,Raycaster} from 'three'
import {atlasHeight,outerTop} from '../src/roma/amaral-info.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createFerreiraStation} from '../src/roma/ferreira-station.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
for(const [bay,x,z,count] of [['G',-916.16,-325.75,5],['H',-859.51,-315.05,2]]){
 test(bay+' street information is mounted on both sides of each real case',t=>{
  const station=createFerreiraStation(scenery),meshes=[]
  t.after(()=>station.dispose())
  station.update(new Vector3(x,1.6,z),0,0);station.updateMatrixWorld(true)
  station.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
  const board=meshes.find(o=>o.name==='M172 · signs')
  const {position,uv}=board.geometry.attributes
  const panels=[]
  for(let j=0;j<position.count;j+=4){
   const at=i=>new Vector3().fromBufferAttribute(position,j+i)
   const a=at(0),b=at(1),c=at(2),top=at(3),mid=a.clone().lerp(c,.5)
   if(Math.hypot(mid.x-x,mid.z-z)>4.6||mid.y<1||mid.y>1.35||top.y-a.y<1.32)continue
   const normal=b.clone().sub(a).cross(top.clone().sub(a)).normalize()
   const eye=mid.clone().addScaledVector(normal,.65);eye.y=1.55
   const ray=new Raycaster(eye,mid.clone().sub(eye).normalize(),0,1)
   const hit=ray.intersectObjects(meshes,false)[0]
   assert.ok(hit?.object===board&&hit.point.distanceTo(mid)<.005)
   const u=i=>uv.getX(j+i),v=i=>uv.getY(j+i)
   assert.ok((u(1)-u(0))*(v(3)-v(0))-(u(3)-u(0))*(v(1)-v(0))>.012,'mirrored or too small')
   panels.push({mid,normal,tile:[u(0),v(0)].join(',')})
  }
  assert.equal(panels.length,count*2)
  for(const p of panels){
   const opposite=panels.filter(q=>q.mid.distanceTo(p.mid)<.14&&q.normal.dot(p.normal)<-.99)
   assert.equal(opposite.length,1);assert.equal(opposite[0].tile,p.tile)
  }
  assert.equal(new Set(panels.map(p=>p.tile)).size,count)
  assert.equal(meshes.length,7)
 })
}

test('one shared map keeps all platform letters and both poster faces inside its real pixel bounds',t=>{
 const station=createFerreiraStation(scenery)
 t.after(()=>station.dispose())
 const panel=station.getObjectByName('M172 · signs')
 const {map,emissiveMap}=panel.material
 assert.equal(map,emissiveMap)
 const {uv,position}=panel.geometry.attributes
 const cells=new Set(),marks=new Set()
 map.updateMatrix()
 for(let i=0;i<uv.count;i+=4){
  const px=[]
  for(let j=0;j<4;j++){
   const v=new Vector2().fromBufferAttribute(uv,i+j).applyMatrix3(map.matrix)
   assert.ok(v.x>0&&v.x<1&&v.y>0&&v.y<1)
   px.push([Math.round(v.x*1024),Math.round((1-v.y)*atlasHeight)])
  }
  const p=px.map(q=>q[0]),v=px.map(q=>q[1])
  const x=Math.min(...p),y=Math.min(...v),w=Math.max(...p)-x,h=Math.max(...v)-y
  if(y<768){
   assert.ok(w===248&&h===152||w===1016&&h===120)
   if(w===248)marks.add(x+','+y)
  }else if(y<outerTop){
   assert.equal(w,164);assert.equal(h,110)
   assert.ok(position.getY(i+2)-position.getY(i)>1.5)
   cells.add(x)
  }else{
   assert.equal(w,248);assert.equal(h,120)
  }
 }
 assert.equal(cells.size,6)
 assert.equal(marks.size,16)
 assert.ok(atlasHeight<=1024)
})
