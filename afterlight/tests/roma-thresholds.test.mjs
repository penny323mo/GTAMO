import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {groundHeight} from '../src/roma/road-profile.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const hk=createHangKei(city.buildings)
hk.update(new Vector3(24,1.6,-10.56),0,0)
hk.updateMatrixWorld(true)
after(()=>hk.dispose())
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.25)
const surfaces=['hang-kei-stone','hang-kei-metal'].map(name=>hk.getObjectByName(name))
function top(x,z,metal=true){
  ray.ray.origin.set(x,.245,z)
  const hit=ray.intersectObjects(metal?surfaces:[surfaces[0]],false)[0]
  assert.ok(hit,'No physical threshold at '+JSON.stringify({x,z}))
  return hit.point.y
}
function supported(x,z,h=top(x,z)){
  const ground=groundHeight(x,z)
  assert.ok(Number.isFinite(ground)&&Math.abs(ground-h)<.0003,JSON.stringify({x,z,ground:ground??null,mesh:h}))
}
// Use projected podium vertices from the independently packaged OSM file. These local probe Xs
// straddle every recessed frontage bay, without importing its implementation or inferred height.
const podium=city.buildings.find(b=>b.id===328757037).points
const fronts=[7.69,58.11,82.38,131.91].map(x=>podium.find(p=>p[0]===x))
function faceAt(x,d){
  const [a,b]=x<58.11?fronts.slice(0,2):x<82.38?fronts.slice(1,3):fronts.slice(2)
  const slope=(b[1]-a[1])/(b[0]-a[0])
  return a[1]+(x-a[0])*slope+d*Math.hypot(1,slope)
}
const shops=[11,15.8,19.7,24,28.8,38.7,42.5,47.1,52.6,56.5,85.32,90.1,95.6,108.2,112.4,116.3,121.5,128.1]
const lobbies=[33.875,102.675],drives=[61.47,79.02]

test('both observed E-build flower shop stops are supported by the visible stone instead of road level',()=>{
  for(const x of [23.79338,23.79458]){
    const z=-12.87664,h=top(x,z)
    assert.ok(h>.16&&h<.17)
    supported(x,z,h)
  }
})
test('all 18 shop stoops and their metal nosings use the projected podium direction',()=>{
  for(const x of shops){
    hk.update(new Vector3(x,1.6,-10.56),0,0)
    for(const d of [.025,.109])supported(x,faceAt(x,d))
    assert.equal(groundHeight(x,faceAt(x,.46)),.105)
    assert.equal(groundHeight(x,faceAt(x,-1.2)),undefined)
  }
})
test('the two lobbies have matching outer lips, landing, and no extension beyond glass',()=>{
  for(const x of lobbies){
    hk.update(new Vector3(x,1.6,-10.56),0,0)
    for(const dx of [-.82,0,.82])for(const d of [.066,.022,-.022,-.21,-1.4]){
      supported(x+dx,faceAt(x+dx,d))
    }
    assert.equal(groundHeight(x,faceAt(x,-2.65)),undefined)
  }
})
test('the two vehicle portals keep their concrete floors, without opening up the planter or the far side of the gate',()=>{
  for(const x of drives){
    hk.update(new Vector3(x,1.6,-10.56),0,0)
    for(const dx of [-1.69,0,1.69])for(const d of [.138,-.56,-1.65,-2.04]){
      supported(x+dx,faceAt(x+dx,d))
    }
    assert.equal(groundHeight(x,faceAt(x,-3.1)),undefined)
  }
  assert.equal(groundHeight(70.245,-13.5),undefined)
  for(const x of [0,2.2,136.9,137.6])for(const z of [-10.56,-2,0,4,13]){
    assert.equal(groundHeight(x,z)??0,0)
  }
})
test('the real capsule can run into and back out of each recessed entrance with no drop through a landing',async()=>{
  await Physics.init()
  const scene=new Physics()
  const {height,radius}=proportions(baseLook)
  scene.sizePerson(height,radius)
  scene.replace(hk.colliders)
  try{
    for(const x of [...shops,...lobbies,...drives]){
      const runner=new Walker(scene,x,-10.56)
      runner.place(x,-10.56,.105)
      function run(right,forward=0){
        const prev=runner.ground
        runner.step({yaw:Math.PI/2,right,forward,run:true},1/60)
        runner.followGround(groundHeight(runner.x,runner.z)??0)
        assert.ok(runner.ground>=.105-.0001&&Math.abs(prev-runner.ground)<=.14,
          JSON.stringify({x,at:[runner.x,runner.z],prev,floor:runner.ground}))
        assert.ok(Math.abs(runner.y-runner.ground)<.0001)
      }
      for(let i=0;i<110;i++)run(-1)
      // Straight paths at the corner returns and the studio meet a real wall or planter first.
      // Keep that collision as a separate assertion, then steer around it with ordinary inputs.
      const detour=({11:24,90.1:9,128.1:-21})[x]
      if(detour){
        assert.ok(runner.speed<.2&&runner.z>faceAt(x,.29)&&runner.ground===.105,'first obstacle at '+x)
        for(let i=0;i<Math.abs(detour);i++)run(0,Math.sign(detour))
        for(let i=0;i<18;i++)run(0)
        for(let i=0;i<110;i++)run(-1)
      }
      assert.ok(runner.z<faceAt(x,.31)&&runner.speed<.2,'obstacle at '+x)
      hk.update(new Vector3(x,1.6,-10.56),0,0)
      supported(runner.x,runner.z)
      for(let i=0;i<110&&runner.z< -10.62;i++)run(1)
      assert.ok(Math.abs(runner.z+10.56)<.1&&runner.ground===.105,'must be able to leave '+x)
    }
  }finally{scene.dispose()}
})
