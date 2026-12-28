import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'
import {studyEyes,lens35} from '../tools/roma/study-eyes.mjs'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const x=-787.44,z=-332.09
function visible(t,eye,night){
  const root=createLisboaHotel(scenery),meshes=[]
  t.after(()=>root.dispose())
  root.update(new Vector3(...eye),night,night)
  root.updateMatrixWorld(true)
  root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  return meshes
}

function profile(t,key,night){
  const [,eye,to,mm]=studyEyes.find(([id])=>id===key)
  const camera=new PerspectiveCamera(lens35(mm),4/3,.055,6200)
  camera.position.fromArray(eye);camera.lookAt(...to);camera.updateMatrixWorld()
  let left=Infinity,right=-Infinity,lip=Infinity,tip=Infinity,spray=Infinity
  const pt=new Vector3()
  const meshes=visible(t,eye,night)
  for(const m of meshes){
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
      const y=pt.y,r=Math.hypot(pt.x-x,pt.z-z)
      if(y<38||r>22.3)continue
      pt.project(camera)
      const u=(1+pt.x)*480,v=(1-pt.y)*360
      if(r>20.55&&y<48){
        left=Math.min(left,u);right=Math.max(right,u);lip=Math.min(lip,v)
      }
      if(r<1&&y>59.9)tip=Math.min(tip,v)
      if(r>1.1&&r<6.6&&y>56)spray=Math.min(spray,v)
    }
  }
  const D=right-left,H=lip-tip
  const metrics={key,night,D,H,ratio:H/D,gap:spray-tip}
  t.diagnostic(JSON.stringify(metrics))
  return {...metrics,meshes,camera}
}

for(const [key,width,rise,ratio] of [['lisboa-march',292.07,70,.240],['lisboa-wide',186.98,34.5,.185]]){
  for(const night of [0,1])test('raised fan clears a deeper eave in '+key+(night?' at night':' by day'),t=>{
    const p=profile(t,key,night)
    assert.ok(Math.abs(p.D/width-1)<.01,'keep the projected outer span')
    assert.ok(p.H>=rise&&p.ratio>=ratio,'crown still compressed at '+p.H+' px, H/D '+p.ratio)
  })
}

for(const key of ['lisboa-march','lisboa-wide']){
  for(const night of [0,1])test('central sphere clears every tier of spokes in '+key+(night?' at night':' by day'),t=>{
    const {D,gap}=profile(t,key,night)
    assert.ok(Number.isFinite(gap)&&gap>.01*D,'the outboard spray obscures the finial by '+(-gap)+' pixels')
  })
}
test('the lowest row of pendants extends below the broadest band of the bowl, including far LOD',t=>{
  for(const [distance,night] of [[1490,0],[360,1],[110,1]]){
    const meshes=visible(t,[x-distance,1.65,z],night),levels=new Set()
    for(const m of meshes){
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),r=Math.hypot(p.getX(i)-x,p.getZ(i)-z)
        if(r>5.75&&r<6.6&&y>54.6&&y<56.2){
          const angle=Math.atan2(p.getZ(i)-z,p.getX(i)-x)
          levels.add(Math.floor((angle/(2*Math.PI)+1)*32)%32)
        }
      }
    }
    t.diagnostic(JSON.stringify({distance,night,sectors:levels.size}))
    assert.ok(levels.size>=6,'missing lower side ornaments at '+distance)
  }
})

for(const [key,depth] of [['lisboa-march',.084],['lisboa-wide',.074]]){
  test('the lower brass facets can be seen over the white neck in '+key,t=>{
    const {D,camera,meshes}=profile(t,key,0)
    const center=new Vector3(x,60.85,z).project(camera)
    const ray=new Raycaster()
    const gold=[-.01,-.005,0,.005,.01].map(off=>{
      ray.setFromCamera({x:center.x+off*D/480,y:center.y-depth*D/360},camera)
      const hit=ray.intersectObjects(meshes,false)[0]
      assert.ok(hit,'open slot in the reflector')
      const p=hit.point,c=hit.object.geometry.attributes.color,j=hit.face.a
      return p.y>55.18&&p.y<56.5&&Math.hypot(p.x-x,p.z-z)<3.5&&
        c.getX(j)>1.25*c.getY(j)&&c.getY(j)>2*c.getZ(j)
    })
    t.diagnostic(JSON.stringify({key,depth,gold}))
    assert.ok(gold[2]&&gold.filter(Boolean).length>=4,'near white lip hides the lower bowl')
  })
}

test('a few tall blades punctuate the short folds in every quadrant of the eave',t=>{
  const meshes=visible(t,[-925.61,1.65,-328.22],0),ray=new Raycaster()
  const high=[0,0,0,0],low=[0,0,0,0]
  for(let j=0;j<88;j++){
    const a=2*Math.PI*j/88,quarter=Math.floor(j/22)
    ray.set(new Vector3(x+20.82*Math.cos(a),46,z+20.82*Math.sin(a)),new Vector3(0,-1,0))
    const hit=ray.intersectObjects(meshes,false)[0]
    assert.ok(hit&&hit.point.y>42,'missing fold or open joint at '+j)
    if(hit.point.y>42.95)high[quarter]++
    if(hit.point.y<42.59)low[quarter]++
  }
  t.diagnostic(JSON.stringify({high,low}))
  assert.ok(high.every(n=>n>0&&n<=4)&&low.every(n=>n>=14))
})
