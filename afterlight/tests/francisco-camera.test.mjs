import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,PerspectiveCamera} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {refineMarineRoads,refineAmaralApproach,isMarineRoad} from '../src/world/marine-roads.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {coachRun,surveyOrigin} from '../tools/roma/francisco-route.mjs'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(city);await clipNamVanBank(city);attachCrossingTags(city)
const roads=city.roads=refineAmaralApproach(refineMarineRoads(city.roads)),h=gradedRoads(roads)
const idx=new CityIndex(city),data=napePreload(idx,h,roads.filter(isMarineRoad))
await Physics.init()
const [x,z]=surveyOrigin
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
const waterfront=new Waterfront(data.scenery,kernel,mats),view=selectView(idx,h,{x,z,id:1})
const zone=new Zone(view,kernel,mats,true,data.resident,waterfront)
const camera=new PerspectiveCamera(59,1060/636,.055,6200)
zone.update(camera.position.set(x,4,z),0,0)
zone.updateMatrixWorld(true)

import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Ray,Triangle,Vector3} from 'three'
import {createFrancisco} from '../src/roma/francisco-viaduct.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
const far=createFrancisco(roads,city.paths,h,kernel,undefined,true)
const layers=[zone.street.getObjectByName('Francisco · structure'),far.mesh]
const take=coachRun(zone,camera)
const poses=[]
for(let k=0;k<1200;k++){
  const d=take.update()
  poses.push(d)
  if(d.end)break
}
after(()=>{
  take.dispose();zone.dispose();waterfront.dispose();tex.dispose()
  far.mesh.geometry.dispose();far.mesh.material.dispose()
})
test('the ground turn comes from 988 consecutive steering ticks through all three connected ways',()=>{
  assert.equal(poses.length,988)
  assert.deepEqual([...new Set(poses.map(q=>q.way))],[206824315,1125564093,192182431])
  assert.ok(poses.every(q=>q.level&&q.ground&&q.y===0&&q.offset<.16&&q.damage===0&&q.speed>=2.4))
  assert.ok(Math.abs(poses.at(-1).distance-39.520441)<.0001)
})
function spans(mesh){
  const g=mesh.geometry,positions=g.attributes.position
  const out=[],box=new Box3(),a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(let i=0;i<g.index.count;i+=3){
    a.fromBufferAttribute(positions,g.index.getX(i))
    b.fromBufferAttribute(positions,g.index.getX(i+1))
    c.fromBufferAttribute(positions,g.index.getX(i+2))
    box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
    if(box.min.x> -611||box.max.x< -693||box.min.z> -423||box.max.z< -499)continue
    out.push([new Triangle(a.clone(),b.clone(),c.clone()),box.clone()])
  }
  return out
}
function check(tris,rows){
  const ray=new Ray(),tip=new Vector3(),hit=new Vector3(),prev=new Vector3()
  let hidden=0,blocked=0,full=0,max=0,unsafe=0,first,last,turn=0
  for(let i=0;i<rows.length;i++){
    const r=rows[i],s=Math.sin(r.yaw),c=Math.cos(r.yaw)
    ray.origin.fromArray(r.eye)
    if(!r.safe)unsafe++
    if(i)max=Math.max(max,ray.origin.distanceTo(prev))
    prev.copy(ray.origin)
    const angle=Math.atan2(r.target[0]-r.eye[0],r.target[2]-r.eye[2])-r.yaw
    turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))))
    const mask=()=>{
      ray.direction.copy(tip).sub(ray.origin)
      const length=ray.direction.length()
      ray.direction.normalize()
      for(const [t,b] of tris){
        if(!ray.intersectsBox(b))continue
        if(ray.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.distanceTo(ray.origin)<length-.01)return true
      }
      return false
    }
    tip.fromArray(r.target)
    if(mask()){hidden++;first??=i;last=i}
    let count=0
    for(const x of [-.91,0,.91])for(const y of [.57,1.53,2.79]){
      tip.set(r.x+x*c-4.58*s,r.y+y,r.z-x*s-4.58*c)
      if(mask())count++
    }
    blocked+=count
    if(count===9)full++
  }
  return {hidden,blocked,full,first,last,max,unsafe,turn}
}
for(const layer of layers)test(layer.name+' does not hide the rear of the bus or its tracking target',t=>{
  const result=check(spans(layer),poses)
  t.diagnostic(JSON.stringify(result))
  assert.equal(result.hidden,0)
  assert.equal(result.blocked,0)
  assert.equal(result.unsafe,0)
  assert.ok(result.max<.20&&result.turn<.0001)
})

// Rebuild only the real chase pose for alternate aspect ratios. Leave the
// steering, steering reversal and vehicle path from the original tick stream.
function follow(steps,w,h,kind,traffic){
  const camera=new PerspectiveCamera(w/h<.78?69:w/h>1.85?56:59,w/h,.055,6200)
  const aim=new Vector3(),boom=new MotorCamera()
  const [width,length,height]=kind==='bus'?[2.42,9.25,3.36]:kind==='bike'?[.74,2.01,1.92]:[1.82,4.48,1.57]
  let edge=0
  const p=new Vector3()
  const rows=steps.map(d=>{
    const v={x:d.x,y:d.y,z:d.z,yaw:d.yaw,speed:d.speed,kind,width,length}
    boom.follow(camera,aim,v,zone.obstacles,zone.roma?.cameraBounds,1/60,traffic?.(d))
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw)
    for(const x of [-width/2,width/2])for(const z of [-length/2,length/2])for(const h of [0,height]){
      p.set(d.x+c*x+s*z,d.y+h,d.z+c*z-s*x).project(camera)
      edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
    }
    return {x:d.x,y:d.y,z:d.z,yaw:d.yaw,safe:boom.safe,eye:camera.position.toArray(),target:aim.toArray()}
  })
  return {rows,edge}
}
const visible=spans(layers[0])
for(const [w,tall] of [[320,568],[390,844],[669,867],[844,390],[951,585],[1365,768]]){
  test('the same uninterrupted turn fits '+w+' × '+tall+' without losing the coach',t=>{
    const {rows,edge}=follow(poses,w,tall,'bus')
    const result=check(visible,rows)
    t.diagnostic(JSON.stringify({...result,w,edge}))
    assert.equal(result.unsafe,0)
    assert.equal(result.hidden+result.blocked,0)
    assert.ok(edge<.98&&result.turn<.0001&&result.max<.2)
  })
}
for(const id of [183827690,183827699,206853635,714482012])test('the grade and normal driving camera above '+id+' remain intact',t=>{
  const road=roads.find(r=>r.id===id),steps=[]
  for(let i=1;i<road.nodes.length;i++){
    const [a,b]=[road.points[i-1],road.points[i]],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.4)
    const old=h.get(road.nodes[i-1]),dy=h.get(road.nodes[i])-old
    for(let j=0;j<=n;j++)steps.push({x:a[0]+(b[0]-a[0])*j/n,z:a[1]+(b[1]-a[1])*j/n,
      y:old+dy*j/n,yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),speed:6})
  }
  const {rows,edge}=follow(steps,1060,636,'bus')
  const expected=3.36*.77+.24
  const lower=rows.filter(r=>Math.abs(r.target[1]-r.y-expected)>.00001)
  t.diagnostic(JSON.stringify({id,n:steps.length,edge,lower:lower.length,first:lower[0]}))
  assert.equal(lower.length,0)
  assert.ok(edge<.98)
})

// Film uses one physics trajectory. The probes below only change the view,
// never write the car's pose, and do not score distance to other road users.
for(const [w,tall] of [[390,844],[844,390]]){
  for(const probe of ['following bus','reverse input','cross traffic']){
    test('the low structure stays clear at '+w+' × '+tall+' with '+probe,t=>{
      const steps=probe==='reverse input'?poses.map(r=>({...r,speed:-2.4})):poses
      const traffic=probe==='reverse input'?undefined:d=>{
        const crossing=probe==='cross traffic',u=crossing?d.distance-12:0
        const s=Math.sin(d.yaw),c=Math.cos(d.yaw)
        return [{kind:'bus',x:d.x+u*c-10*s,z:d.z-u*s-10*c,y:d.y,
          yaw:d.yaw+(crossing?Math.PI/2:0),speed:d.speed}]
      }
      const {rows,edge}=follow(steps,w,tall,'bus',traffic)
      const result=check(visible,rows)
      t.diagnostic(JSON.stringify({...result,w,tall,edge,probe}))
      assert.equal(result.hidden+result.blocked+result.unsafe,0)
      assert.ok(edge<.98&&result.turn<.0001&&result.max<.2)
    })
  }
}
