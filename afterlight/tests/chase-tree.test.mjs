import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'
import {duo} from '../tools/hero/duo-sizes.mjs'

const dt=1/60,look=Object.freeze({yaw:Math.PI/2,pitch:.087})
const opponent=Object.freeze({x:27.8855,y:.105,z:-9.69})
const {scale,height}=proportions(baseLook)

// Trace from the running game after the kick. The returning encounter
// camera matters here. A fresh lateral walk alone cannot reproduce it.
test('Roma curb after combat keeps the player clear of the real bark across portrait and landscape',t=>{
 const {zone,player,physics,close}=setup()
 t.after(close)
 const group=zone.roma.furnish,bark=group.children.filter(m=>m.name.startsWith('roma:bark:'))
 const tree=group.getObjectByName('roma:bark:2')
 assert.ok(tree?.isInstancedMesh&&tree.count>0&&tree.visible)
 const focus=new Vector3(),target=new Vector3(),direction=new Vector3(),last=new Vector3()
 const ray=new Raycaster(),results=[]
 for(const size of [...duo,{id:'wide',width:926,height:428},{id:'phone',width:390,height:844}]){
   const aspect=size.width/size.height,cam=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
   const rig=new ChaseCamera(),framing=new EncounterFraming()
   player.place(27.42,-10.56,.105);player.yaw=look.yaw
   let prior=0
   const report={id:size.id,rays:0,blocked:0,first:0,peak:0,zoom:0,short:10,rise:0}
   for(let f=180;f<=510;f++){
     const run=f>272&&f<=319
     player.step({yaw:look.yaw,forward:run?1:0,run,right:f>321&&f<=498?1:0},dt)
     player.followGround(walkFloor(player.x,player.z)??0)
     last.copy(cam.position)
     const request=framing.update(dt,player,look,f<=297?opponent:undefined,aspect)
     rig.update(cam,focus,player,request,scale,zone.obstacles,dt)
     const arm=cam.position.distanceTo(focus)
     if(f>=322){
       assert.ok(rig.safe,'unsafe pose at '+f)
       assert.ok(physics.sight(last,cam.position)+.001>=last.distanceTo(cam.position),'solid crossing at '+f)
       report.peak=Math.max(report.peak,last.distanceTo(cam.position))
       report.zoom=Math.max(report.zoom,Math.abs(arm-prior))
       report.short=Math.min(report.short,arm)
       report.rise=Math.max(report.rise,cam.position.y-player.y)
       if(f===379)assert.ok(Math.abs(player.x-31.65)<.001&&Math.abs(player.z+8.50833)<.001)
       if(f<=448){
         group.update(cam.position,0,0);group.updateMatrixWorld(true)
         assert.ok(tree.visible&&tree.count>0&&tree.material.opacity===1)
         for(const side of [-.19,0,.19])for(const level of [.1,.45,.86,1.21,1.6,1.78]){
           target.set(player.x,player.y+level,player.z+side)
           direction.subVectors(target,cam.position);ray.near=cam.near;ray.far=direction.length()
           ray.set(cam.position,direction.normalize())
           const hit=ray.intersectObjects(bark,false)[0]
           if(hit){report.blocked++;report.first||=f}
           report.rays++
         }
       }
       for(const ratio of [.01,.51,.83,1.03]){
         target.set(player.x,player.y+ratio*height,player.z)
         assert.ok(physics.sight(cam.position,target)+.02>=cam.position.distanceTo(target))
         target.project(cam)
         assert.ok(Math.max(Math.abs(target.x),Math.abs(target.y))<.936)
       }
     }
     prior=arm
   }
   results.push(report)
 }
 console.log('after combat',JSON.stringify(results))
 for(const r of results){
   assert.equal(r.rays,127*18)
   assert.equal(r.blocked,0,JSON.stringify(r))
   assert.ok(r.peak<.23&&r.zoom<.094&&r.short>3.2&&r.rise<2.56,JSON.stringify(r))
 }
})
