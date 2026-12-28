import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'

const dt=1/60,look=Object.freeze({yaw:Math.PI/2,pitch:.087})
const opponent=Object.freeze({x:27.8855,y:.105,z:-9.69})
const {scale,height}=proportions(baseLook)

test('sprint to curb after a counter keeps both phases of 30 Hz playback smooth',t=>{
 const {zone,player,physics,close}=setup()
 t.after(close)
 const focus=new Vector3(),foot=new Vector3(),rows=[]
 for(const aspect of [669/867,390/844,1.18,844/390])for(const sprint of [317,318,319,320,321])for(const lag of [1,2,3]){
  const cam=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
  const rig=new ChaseCamera(),framing=new EncounterFraming()
  player.place(27.42,-10.56,.105);player.yaw=look.yaw
  const history=[]
  let peak=0,tick=0
  for(let f=180;f<=507;f++){
   const run=f>272&&f<=sprint
   player.step({yaw:look.yaw,forward:run?1:0,run,right:f>sprint+lag&&f<=498?1:0},dt)
   player.followGround(walkFloor(player.x,player.z)??0)
   const request=framing.update(dt,player,look,f<=297?opponent:undefined,aspect)
   rig.update(cam,focus,player,request,scale,zone.obstacles,dt)
   const eye=cam.position
   if(player.x>=30.88&&f>sprint){
    assert.ok(rig.safe)
    const prev=history.at(-1)
    assert.ok(physics.sight(prev,eye)+.001>=prev.distanceTo(eye))
    for(const ratio of [.01,.51,1.03]){
     foot.set(player.x,player.y+ratio*height,player.z)
     assert.ok(physics.sight(eye,foot)+.02>=eye.distanceTo(foot))
     foot.project(cam)
     assert.ok(Math.max(Math.abs(foot.x),Math.abs(foot.y))<.936)
    }
    const step=eye.distanceTo(history.at(-2))
    if(step>peak){peak=step;tick=f}
   }
   history.push(eye.clone())
  }
  assert.ok(player.z>-4.26)
  rows.push({aspect,sprint,lag,peak,tick})
 }
 const bad=rows.filter(r=>r.peak>=.23)
 rows.sort((a,b)=>b.peak-a.peak)
 t.diagnostic(JSON.stringify({routes:rows.length,failures:bad.length,worst:rows[0],ticks:[...new Set(bad.map(r=>r.tick))]}))
 assert.equal(rows.length,60)
 assert.equal(bad.length,0)
})
