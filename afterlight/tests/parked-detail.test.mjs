import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3,MeshBasicMaterial,DoubleSide,Mesh} from 'three'
import {Loft} from '../src/roma/parked-geometry.ts'
import {fourWheeler} from '../src/roma/parked-cars.ts'
import {scooter} from '../src/roma/parked-scooter.ts'
import {identifier} from '../src/roma/parked-plates.ts'
const ray=new Raycaster(),material=new MeshBasicMaterial({side:DoubleSide})
function section(geo,x,y,side){
 const mesh=new Mesh(geo,material)
 ray.set(new Vector3(x,y,3*side),new Vector3(0,0,-side))
 return ray.intersectObject(mesh,false)[0]?.point.z*side??-999
}
for(const van of [false,true])for(const level of [0,1,2]){
 test((van?'van':'car')+' LOD'+level+' bonnet and boot closures meet the deck',()=>{
   const g=new Loft(level)
   fourWheeler(g,van,0)
   const {coat}=g.finish()
   const length=van?2.35:2.31
   for(const side of [1,-1]){
     const y=side===1?(van?.821:.765):(van?1.042:.927)
     const distance=section(coat,.129,y,side)
     assert.ok(Math.abs(length-distance)<.027,JSON.stringify({side,y,length,distance}))
   }
 })
 test((van?'van':'car')+' LOD'+level+' outer lamp and its bezel sit proud of bumper',()=>{
   const g=new Loft(level)
   fourWheeler(g,van,1)
   const {coat,trim}=g.finish()
   const y=van?.773:.693
   const body=section(coat,.724,y,1),light=section(trim,.724,y,1)
   assert.ok(light>body+.002 && light<body+.098,JSON.stringify({body,light}))
 })
}
test('scooter headlamp continues over the leg shield',()=>{
 const g=new Loft(2)
 scooter(g,0)
 const {coat,trim}=g.finish()
 const body=section(coat,.136,.759,1),light=section(trim,.136,.759,1)
 assert.ok(light>body+.003&&light<body+.076,JSON.stringify({body,light}))
})
test('plates have a fictional prefix and stable seed-specific digits',()=>{
 for(let i=0;i<160;i++)assert.match(identifier(i),/^M◇-\d\d-\d\d$/u)
 assert.notEqual(identifier(95),identifier(53))
 assert.equal(identifier(82),identifier(82))
})
test('chrome grille bars do not run across the inner projector',()=>{
 const g=new Loft(2)
 fourWheeler(g,false,0)
 const {trim}=g.finish()
 const x=.472,y=.649
 const outside=section(trim,x,y,1)
 // At this point the blade can reach 29 mm from the bumper. The much
 // thicker radiator bar must stop before the lens, clear of its silver rim.
 const base=2.31-.103*(x/.897)**2-.114*(x/.897)**7-.074*(y-.5)**2
 assert.ok(outside<base+.038,JSON.stringify({base,outside}))
})
