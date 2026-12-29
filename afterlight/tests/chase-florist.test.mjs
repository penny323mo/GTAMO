import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Assembly,Face} from '../src/roma/hang-kei-kit.ts'
import {retail} from '../src/roma/hang-kei-retail.ts'
import {podiumFront} from '../src/roma/hang-kei-thresholds.ts'
import {Physics} from '../src/sim/physics.ts'

// Chromium, Rua de Roma F727–744. The walker slides down the florist's
// sloping pot while the stick and look direction stay fixed.
const fall=[
 [22.4070171,.9319180,-12.8469761],[22.4070342,.8864733,-12.8458324],
 [22.4071028,.8368137,-12.8446446],[22.4070426,.8025307,-12.8423628],
 [22.4069933,.8022938,-12.8380171],[22.4069083,.8018408,-12.8324292],
 [22.4068186,.8010663,-12.8248997],[22.4066907,.8000583,-12.8160569],
 [22.4065314,.7981364,-12.8040931],[22.4063374,.7951533,-12.7887484],
 [22.4060926,.7903501,-12.7692537],[22.4058616,.7823928,-12.7440353],
 [22.4053544,.7685333,-12.7118682],[22.4048056,.7453445,-12.6715531],
 [22.4042587,.7078448,-12.6253889],[22.4035256,.6526288,-12.5786420],
 [22.3920355,.6008102,-12.5185323],[22.3760693,.5319651,-12.4620969]
]

test('the florist slide keeps the feet visible without freezing the chase camera',async t=>{
 await Physics.init()
 const kit=new Assembly(),world=new Physics()
 t.after(()=>{world.dispose();kit.dispose()})
 retail(new Face(kit,podiumFront[0],podiumFront[1]),true)
 world.replace(kit.colliders)
 const {height,scale}=proportions(baseLook),look={yaw:1.8522195289119894,pitch:.087}
 const rig=new ChaseCamera(),cam=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const unsafe=[]
 for(const [i,[x,y,z]] of fall.entries()){
   const last=cam.position.clone()
   rig.update(cam,focus,{x,y,z,ground:.105},look,scale,kit.colliders,1/60)
   if(!rig.safe||i&&cam.position.equals(last))unsafe.push(727+i)
   const foot=new Vector3(x,y+.01*height,z)
   assert.ok(world.sight(cam.position,foot)>=cam.position.distanceTo(foot)-.0001)
   assert.ok(Math.abs(foot.project(cam).y)<.936)
 }
 assert.deepEqual(unsafe,[])
})
