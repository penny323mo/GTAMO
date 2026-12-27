import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {sunApproach} from '../src/roma/sun-traffic.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
const focus={id:1,x:-445.5,z:255}
const v=selectView(new CityIndex(city),gradedRoads(city.roads),focus)
const control=sunApproach(v.district,v.altitude)
const {stop}=control
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const half=.075
const close=(n,m)=>assert.ok(Math.abs(n-m)<.0001,n+' ≠ '+m)
function road(t){
  const material=()=>{
    const map=new Texture();map.userData.sharedSurface=true
    t.after(()=>map.dispose())
    return {color:map,arm:map,normal:map}
  }
  const mats={road:material(),slab:material(),walk:material()}
  const street=new Avenue(v,kernel,mats)
  t.after(()=>street.dispose())
  street.updateMatrixWorld(true)
  const parts=[]
  for(const o of street.children)if(o.name==='furniture-stripe'){
    for(let i=0;i<o.count;i++){
      const m=new Matrix4(),c=new Color()
      o.getMatrixAt(i,m);o.getColorAt(i,c)
      const {x,z}=new Vector3().setFromMatrixPosition(m)
      if(Math.hypot(x+460,z-243)>34)continue
      const corners=[-.5,.5].flatMap(a=>[-.5,.5].map(b=>new Vector3(a,0,b).applyMatrix4(m)))
      parts.push({x,z,m,corners,color:c.getHex()})
    }
  }
  const surfaces=street.children.filter(o=>o.isMesh&&o.material.map===mats.road.color)
  return {street,parts,surfaces}
}

test('four signal-controlled crossings carry a pair of solid white lines each, directly on asphalt',t=>{
  const {parts,surfaces}=road(t)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1)
  const marks=v.district.crossings.filter(c=>c.crossing==='traffic_signals')
  assert.equal(marks.length,4)
  for(const {id,p:[x,z]} of marks){
    const bars=parts.filter(p=>p.color===0xebece2&&Math.hypot(p.x-x,p.z-z)<3)
    assert.equal(bars.length,2,'expected a pair of transverse lines at '+id)
    close((bars[0].x+bars[1].x)/2,x);close((bars[0].z+bars[1].z)/2,z)
    const width=Math.hypot(bars[0].x-bars[1].x,bars[0].z-bars[1].z)
    assert.ok(width>=3.98&&width<=4.17)
    for(const {m} of bars){
      const scale=new Vector3().setFromMatrixScale(m)
      close(Math.min(scale.x,scale.z),half*2)
      assert.ok(Math.max(scale.x,scale.z)>6)
      for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
        ray.ray.origin.set(a,0,b).applyMatrix4(m)
        const hit=ray.intersectObjects(surfaces,false)[0]
        assert.ok(hit&&hit.distance<.02&&hit.face.normal.y>.99,'uncovered end of '+id)
      }
    }
  }
})

test('the rendered stop bar clears both the near walk line and the trimmed centre dash',t=>{
  const {street,parts}=road(t)
  const {x,z,ux,uz}=stop
  const upstream=p=>(x-p.x)*ux+(z-p.z)*uz
  const local=parts.filter(p=>Math.abs((x-p.x)*uz-(z-p.z)*ux)<.5&&Math.abs(upstream(p))<12)
  const bar=local.filter(p=>p.color===0xf6f6f4)
  assert.equal(bar.length,1)
  close(bar[0].x,x);close(bar[0].z,z)
  const walk=local.filter(p=>p.color===0xebece2)
  const dash=local.filter(p=>p.color===0xeeeae1&&upstream(p)>0)
  assert.equal(walk.length,2);assert.ok(dash.length)
  const along=items=>items.flatMap(p=>p.corners.map(upstream))
  const footGap=Math.min(...along(bar))-Math.max(...along(walk))
  const dashGap=Math.min(...along(dash))-Math.max(...along(bar))
  t.diagnostic(JSON.stringify({footGap,dashGap}))
  assert.ok(footGap>=1.9999&&footGap<2.05)
  assert.ok(dashGap>.15)
  const posts=street.obstacles.filter(o=>Math.hypot(o.x-control.x,o.z-control.z)<.01)
  assert.equal(posts.length,1)
  assert.ok(posts[0].height>3.75)
})

test('the vehicle bumper stops at the new line in the enriched worker district',()=>{
  const sim=new Traffic(v.district,[],v.altitude,[],focus)
  const hero={...focus,y:0,yaw:0,speed:0,driving:false}
  let held=0
  for(let i=0;i<300;i++){
    sim.step(1/30,hero)
    for(const c of sim.cars){
      if(c.roadId!==708078919||c.stoppedFor!=='signal'||c.speed>0)continue
      const gap=(stop.x-c.x)*stop.ux+(stop.z-c.z)*stop.uz-stop.depth/2-vehicleFootprint(c).half
      assert.ok(gap>.45&&gap<.7)
      held++
    }
  }
  assert.ok(held>45)
})
