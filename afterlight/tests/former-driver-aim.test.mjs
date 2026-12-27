import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {FormerDrivers} from '../src/life/former-drivers.ts'
import {DriverEscape} from '../src/life/driver-escape.ts'
import {assistedThrow} from '../src/life/throwable-aim.ts'
test('culling a former driver suspends throw assistance but preserves the actor and contacts',()=>{
 const root=new Group(),cast=new FormerDrivers(root,()=>false),person=createPerson({variant:1})
 const e=new DriverEscape({kind:'car',x:0,y:0,z:0,yaw:0},person,{isClear:()=>true})
 const can={kind:'can',mass:.34,half:{x:.038,y:.089,z:.038}}
 const aim=()=>assistedThrow({x:0,y:0,z:0},can,cast.people,{sight:()=>Infinity},0,-.15)
 Object.assign(e,{x:.21,y:0,z:4,speed:0})
 let released=0
 const free=person.dispose.bind(person)
 person.dispose=()=>{released++;free()}
 try{
   cast.add(e)
   assert.equal(aim()?.id,e.id)
   cast.draw(e,false,16,0)
   assert.equal(person.root.parent,null)
   assert.ok(cast.blocks(.21,0,4))
   assert.equal(aim(),undefined)
   assert.equal(released,0)
   cast.draw(e,true,16,.51)
   assert.equal(person.root.parent,root)
   assert.equal(aim()?.id,e.id)
   cast.draw(e,false,16,.92)
 }finally{cast.dispose()}
 assert.equal(released,1)
})
