import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2} from 'three'
import {actor} from './height-fixture.mjs'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {tailor} from '../src/actors/body.ts'
import {baseLook} from '../src/actors/appearance.ts'

test('the sleeve covers the leading shoulder on the low hook',t=>{
 const {root,rig}=actor(1.79)
 t.after(()=>rig.dispose())
 root.traverse(node=>{if(node.geometry)node.geometry=node.geometry.clone()})
 tailor(root).fit(baseLook)
 const overlay=createEncounterPose(rig),game=createEncounters({physics:{sight:()=>Infinity}})
 const n={x:0,y:0,z:1.08,yaw:Math.PI,id:1181122989,variant:5,visible:true},player={x:0,y:0,z:0,yaw:0}
 const cloth=root.getObjectByName('Polo'),skin=root.getObjectByName('BodySkin')
 // Screen samples on the right shoulder from the 640 × 640 comparison reel.
 const camera=new PerspectiveCamera(32,640/550,.05,90)
 camera.position.set(-4.16,1.48,.56)
 camera.lookAt(0,.98,.56);camera.updateMatrixWorld(true)
 const ray=new Raycaster(),ndc=new Vector2()
 const shots=new Map([[64,[[170,253],[178,255],[174,257]]],[66,[[212,265],[216,269],[220,271]]]])
 for(let k=-20;k<=66;k++){
  if(k>=0)game.step(1/60,player,[n],{punch:k===0||k%30===19})
  rig.pose({time:(k+98)/60,action:'idle',speed:0})
  overlay.apply(1/60,game.playerPose)
  if(!shots.has(k))continue
  assert.equal(game.playerPose.bodyHook,true)
  root.updateMatrixWorld(true)
  for(const mesh of [cloth,skin])mesh.computeBoundingSphere()
  for(const [x,y] of shots.get(k)){
   ray.setFromCamera(ndc.set(x/320-1,1-(y-45)/275),camera)
   const nearest=ray.intersectObjects([cloth,skin],false)[0]
   assert.equal(nearest?.object.name,'Polo','visible deltoid at tick '+k+' ('+x+','+y+')')
  }
 }
})
