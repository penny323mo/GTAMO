import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {StreetPlay} from '../src/life/street-play.ts'
import {createPerson} from '../src/actors/person.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'

const dt=1/60,look={yaw:Math.PI/2,pitch:.087}
const {scale}=proportions(baseLook)
test('running past a fallen resident releases framing without dismissing the impact',t=>{
 const {scene,zone,physics,player,life,close}=setup()
 const rig=createPerson({variant:0})
 const play=new StreetPlay(physics,player,life,rig,scene,()=>false,()=>{})
 t.after(()=>{play.dispose();rig.dispose();close()})
 const other={id:77,x:27.8855,y:.105,z:-9.69,yaw:-2,visible:true,activity:'walk',speed:0}
 const people=[other]
 const results=[]
 for(const aspect of [669/867,390/844,1.18,844/390]){
  play.cancelActions();play.encounters.reset()
  player.place(27.42,-10.56,.105);player.yaw=look.yaw
  const camera=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
  const focus=new Vector3(),track=new ChaseCamera(),frame=new EncounterFraming()
  const keys=new Set()
  const controls={...look,down:()=>false,take:key=>keys.delete(key),reset:()=>keys.clear()}
  // Match the first populated StreetLife tick before taking input.
  play.advance(dt,undefined,people)
  const history=[]
  let release=0,wasDown=false,peak=0,pair=0,retained=false
  for(let k=0;k<312;k++){
   if([0,43,86].includes(k))keys.add('KeyG')
   play.input(controls)
   if(release){
    const run=k<release+46
    player.step({yaw:look.yaw,forward:run?1:0,run,right:k>release+47?1:0},dt)
    player.followGround(walkFloor(player.x,player.z)??0)
   }
   play.advance(dt,undefined,people)
   const hud=play.encounters.hud
   const target=play.cameraOpponent
   if(hud.targetHp===0&&!release){
    assert.equal(play.opponent,other)
    assert.equal(target,other)
    wasDown=true
    if(!hud.locked)release=k+1
   }
   if(release&&k>=release&&hud.targetHp===0){
    assert.equal(play.opponent,other);assert.equal(target,undefined)
    assert.equal(play.encounters.npcPose(other.id).action,'down')
    retained=true
   }
   const view=frame.update(dt,player,look,target,aspect)
   track.update(camera,focus,player,view,scale,zone.obstacles,dt)
   if(release&&k>=release){
    assert.ok(track.safe)
    peak=Math.max(peak,camera.position.distanceTo(history.at(-1)))
    pair=Math.max(pair,camera.position.distanceTo(history.at(-2)))
   }
   history.push(camera.position.clone())
  }
  assert.ok(wasDown&&retained&&player.x>31)
  results.push({aspect,release,peak,pair})
 }
 t.diagnostic(JSON.stringify(results))
 assert.ok(results.every(r=>r.peak<.23&&r.pair<.23))
})
