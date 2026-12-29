import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {propModels} from '../src/life/throwable-model.ts'
import {ThrowImpact} from '../src/life/throw-impact.ts'

await Physics.init()
// Exercise the *street* constructor: both modes receive the same valid
// skin contact. Disabling cloth alone must not leak the measured point.
for(const surface of [false,true])test('projectile origin with street surface marks '+surface,t=>{
 const scene=new Group(),world=new Physics(),player=new Walker(world,24,-10.56)
 const hero=createPerson({variant:0}),resident=createPerson({variant:3})
 const life=new StreetLife(scene,[]),target={id:12,x:4,y:0,z:-3},body=resident.joints.pelvis.parent
 life.residentModel=id=>id===target.id?resident:undefined
 const play=new StreetPlay(world,player,life,hero,scene,()=>false,()=>{},surface)
 const models=propModels(),id='controlled-bin',kind='bin'
 const item={...models.create(kind,id,1),id,kind,state:'air',velocity:new Vector3(0,0,9)}
 const impact=new ThrowImpact(world,()=>body,()=>0)
 t.after(()=>{
  impact.reset();play.dispose();resident.dispose();hero.dispose();world.dispose();models.dispose()
 })
 scene.add(hero.root,resident.root,item.mesh)
 resident.root.position.copy(target);resident.root.rotation.y=Math.PI
 resident.pose({time:.31,speed:0,action:'idle'})
 item.position=item.mesh.position
 item.position.set(target.x,1.28,target.z-.15-item.half.z)
 item.mesh.rotation.set(.18,0,-.21)
 scene.updateMatrixWorld(true)
 const point={...item.position,id:target.id,item:id,kind,speed:9,impulse:20}
 impact.step(1/60,[target]);impact.queue(point,item);impact.step(1/60,[target])
 const receipt=impact.present()
 assert.equal(receipt?.body,body)
 scene.updateMatrixWorld(true)
 const fx=play.blood
 fx.emit({...target,amount:13,kind:'throw',point,dx:0,dz:1,down:false,toHero:false,bodyHook:false,offhand:false})
 fx.draw(0,receipt)
 assert.equal(fx.stats.hits,1)
 assert.equal(fx.stats.measuredThrows,Number(surface))
 assert.equal(fx.cloth?.stats.hits??0,Number(surface))
 if(surface)assert.ok(receipt.point.distanceTo(new Vector3().fromArray(fx.stats.point))<.002)
})
