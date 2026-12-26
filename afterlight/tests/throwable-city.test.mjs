import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3,PerspectiveCamera,Raycaster} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {createThrowables} from '../src/life/throwable-street.ts'

function clearance(box,p,half){
  const base=box.base??0
  if(base>p.y+half.y+.1||base+(box.height??32)<p.y-half.y)return Infinity
  const dx=p.x-box.x,dz=p.z-box.z,c=Math.cos(box.yaw),s=Math.sin(box.yaw)
  const u=Math.max(0,Math.abs(dx*c-dz*s)-box.width/2)
  const v=Math.max(0,Math.abs(dx*s+dz*c)-box.depth/2)
  return Math.hypot(u,v)-Math.hypot(half.x,half.z)
}

test('all eleven extra starts are clear on actual land, unobstructed in portrait and outside a running capsule',async t=>{
  await Physics.init()
  const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(asset('ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const physics=new Physics(),city=new Waterfront(scenery,kernel,mats)
  let view
  const props=createThrowables({physics,city:true,ground:walkFloor,
    isWater:(x,z,y)=>surface(view.district,view.altitude,x,z,y).kind==='sea'})
  const homes=props.items.map(i=>i.position.clone())
  let zone,id=0
  t.after(()=>{props.dispose();zone?.dispose();city.dispose();physics.dispose();texture.dispose()})
  const checked=[]
  for(const w of walks.slice(1)){
    const [x,z]=w.point,v=selectView(index,heights,{x,z,id:++id})
    view=v
    if(!zone?.retain(v)){
      const old=zone
      zone=new Zone(v,kernel,mats,true,resident,city)
      physics.replace(zone.obstacles);old?.dispose()
    }
    const floor=(x,z)=>walkFloor(x,z)??surface(v.district,v.altitude,x,z,0).y
    const player=new Walker(physics,x,z)
    player.place(x,z,floor(x,z));player.yaw=w.yaw
    physics.sizePerson(1.98,.37)
    props.step(1/60,player)
    const item=props.nearest(player)
    assert.ok(item,w.id+' no reachable object')
    assert.ok(item.mesh.visible);assert.equal(item.id,'walk-'+w.id+'-'+item.kind)
    const {position:p,half}=item,base=p.y-half.y
    const gap=zone.obstacles.reduce((m,b)=>Math.min(m,clearance(b,p,half)),Infinity)
    assert.ok(gap>.1,w.id+' solid gap '+gap)
    const offset=Math.abs((p.x-x)*Math.cos(w.yaw)-(p.z-z)*Math.sin(w.yaw))
    assert.ok(offset>.5+Math.hypot(half.x,half.z),w.id+' player route')
    const camera=new PerspectiveCamera(56,390/844,.05,6200)
    new ChaseCamera().update(camera,new Vector3(),player,w,1,zone.obstacles,0)
    camera.updateMatrixWorld(true)
    const clip=p.clone().project(camera)
    assert.ok(Math.abs(clip.x)<.87&&Math.abs(clip.y)<.91&&clip.z>0&&clip.z<1,w.id+' portrait frame')
    zone.update(camera.position,0,0);zone.updateMatrixWorld(true)
    const scene=[]
    zone.traverseVisible(o=>{if(o.isMesh)scene.push(o)})
    const cue=new Raycaster(camera.position,p.clone().sub(camera.position).normalize(),.001,p.distanceTo(camera.position)-.02)
    assert.equal(cue.intersectObjects(scene,false).length,0,w.id+' blocked sightline')
    const down=new Raycaster(new Vector3(),new Vector3(0,-1,0),.001,1.6)
    let high=-Infinity,low=Infinity,error=0
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const at=margin=>new Vector3(i*(half.x+margin),0,j*(half.z+margin)).applyQuaternion(item.mesh.quaternion).add(p)
      const q=at(.055),land=surface(v.district,v.altitude,q.x,q.z,base)
      assert.equal(land.kind,'land',w.id+' footprint')
      assert.ok(!v.district.buildings.some(b=>b.base<base+2&&contains(q.x,q.z,b.points)),w.id+' inside a building')
      high=Math.max(high,floor(q.x,q.z));low=Math.min(low,floor(q.x,q.z))
      const contact=at(0)
      down.ray.origin.set(contact.x,base+1.4,contact.z)
      const hit=down.intersectObjects(scene,false)[0]
      assert.ok(hit,w.id+' missing support')
      error=Math.max(error,Math.abs(hit.point.y-base))
    }
    assert.ok(high-low<.011,w.id+' unstable grade')
    assert.ok(error<.005,w.id+' contact gap '+error)
    assert.ok(props.pickup(player));assert.ok(props.drop())
    for(let f=0;f<360;f++)props.step(1/60,player)
    assert.equal(item.state,'rest',w.id+' restless')
    assert.ok(props.pickup(player),w.id+' cannot re-grip')
    assert.ok(props.throw(w.yaw,-.17))
    let flight=0
    for(let f=0;f<600;f++){
      props.step(1/60,player)
      flight=Math.max(flight,Math.hypot(p.x-x,p.z-z))
      if(item.state==='rest')break
    }
    assert.ok(flight>1.8,w.id+' failed to clear hands')
    assert.equal(item.state,'rest',w.id+' throw never settled')
    assert.notEqual(surface(v.district,v.altitude,p.x,p.z,p.y).kind,'sea',w.id+' submerged')
    props.reset()
    for(let f=0;f<60;f++){
      player.step({yaw:w.yaw,forward:1,run:true},1/60)
      player.followGround(floor(player.x,player.z))
      props.step(1/60,player)
    }
    const run=(player.x-x)*Math.sin(w.yaw)+(player.z-z)*Math.cos(w.yaw)
    assert.ok(run>4,w.id+' blocked run '+run)
    assert.ok(props.items.every((q,i)=>q.position.equals(homes[i])),w.id+' disturbed a prop')
    checked.push({id:w.id,type:item.kind,solids:zone.obstacles.length,gap,run,flight,error,ndc:[clip.x,clip.y]})
  }
  assert.equal(checked.length,11)
  console.log(JSON.stringify({walks:checked}))
})
