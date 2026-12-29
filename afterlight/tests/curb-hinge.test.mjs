import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,Raycaster} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

for(const style of [0,1])test('a real right-hand front door reveals the cabin, recloses and never edits the parked shell, style '+style,t=>{
 const list=romaParking(romaCurb),p=list.find(c=>c.kind==='car'&&c.style===style)
 assert.ok(p)
 const parked=createParked([p])
 t.after(()=>parked.dispose())
 const car=parked.take(p.seed),root=car.root
 root.position.set(0,0,0);root.rotation.set(0,0,0)
 const body=root.children.find(o=>o.name.endsWith('.coat')),glass=root.children.find(o=>o.name.endsWith('.glass'))
 const old=body.geometry,oldIndex=Array.from(old.index.array)
 const ray=new Raycaster(new Vector3(-1.82,.61,.175),new Vector3(1,0,0),0,1.06)
 const hits=()=>{root.updateMatrixWorld(true);return ray.intersectObject(body,false).length}
 assert.ok(hits()>0)
 assert.equal(typeof car.doorAngle,'function')
 car.doorAngle(.5)
 const hinge=root.getObjectByName('curb-door')
 assert.ok(hinge?.visible&&hinge.rotation.y>.4)
 assert.equal(hits(),0)
 const doorSkin=hinge.children.find(o=>o.name.endsWith('.coat'))
 assert.ok(doorSkin?.geometry.index.count>90&&doorSkin.material===body.material)
 assert.ok(hinge.children.some(o=>o.name.endsWith('.glass')&&o.material===glass.material))
 const handle=new Vector3(-.915,.84,.149).sub(hinge.position)
 car.doorAngle(1)
 root.updateMatrixWorld(true)
 assert.ok(hinge.localToWorld(handle).x< -1.47)
 assert.ok(hinge.rotation.y>.9&&hinge.rotation.y<1.4)
 assert.ok(body.geometry.morphAttributes.position[0]&&doorSkin.geometry.morphAttributes.position[0])
 assert.deepEqual(Array.from(old.index.array),oldIndex)
 const panels=hinge.children.map(o=>o.geometry)
 const released=new Set()
 for(const panel of panels)panel.addEventListener('dispose',()=>released.add(panel))
 car.doorAngle(0)
 assert.ok(!hinge.visible&&hits()>0)
 assert.equal(old,body.geometry)
 car.doorAngle(.75);car.doorAngle(0)
 assert.equal(root.getObjectsByProperty('name','curb-door').length,1)
 assert.equal(parked.park({...car.target,speed:0}),true)
 assert.equal(new Set(panels).size,released.size)
})
