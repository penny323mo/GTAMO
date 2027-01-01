import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Matrix4,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {parkedSedan,plateMounts,readHatch,readSedan,readVan,reshape} from '../src/actors/sedan.ts'
import {createParked} from '../src/roma/parked.ts'
import {strokes} from '../src/roma/parked-plates.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
await Physics.init()
const load=name=>{const b=readFileSync(new URL('../public/assets/'+name+'.bin',import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}

/** Two cars a door's width apart; the player stands between them at the driver's side of the first. */
function bays(t,narrow){
 const world=new Physics(),scene=new Group(),{rig}=actor(baseHeight)
 const parked=createParked([{kind:'car',seed:6601,x:0,z:0,yaw:0,style:0},{kind:'car',seed:6602,x:-2.6,z:0,yaw:0,style:0}])
 const player=new Walker(world,-1.3,.1);player.yaw=1.57;scene.add(rig.root,parked)
 const sync=()=>world.replace(parked.colliders);sync()
 const fleet=new StreetFleet(world,player,rig.root,scene,[],parked,sync);fleet.animateBays=true
 if(narrow)fleet.narrowDoor=.4
 t.after(()=>{rig.dispose();parked.dispose();world.dispose()})
 return {fleet,parked,player}
}
test('between two parked cars the door opens part way and the driver still gets in',t=>{
 const {fleet,player}=bays(t,true),door=fleet.nearest();assert.ok(door)
 player.place(door.target.x-1.3,.3);const m=fleet.board(fleet.nearest())
 assert.ok(m,'refused at the door');assert.equal(fleet.doorReach,.4);assert.ok(fleet.exit(m));assert.equal(fleet.doorReach,1)
})
test('without the narrow door the same bay refuses, and a free bay opens wide',t=>{
 const {fleet}=bays(t,false);assert.equal(fleet.board(fleet.nearest()),undefined)
 const free=bays(t,true);free.player.place(1.3,.1);assert.ok(free.fleet.board(free.fleet.nearest()));assert.equal(free.fleet.doorReach,1)
})
test('someone in the way of the landing itself still stops the boarding',t=>{
 const {fleet,parked}=bays(t,true);fleet.exitFloor=()=>undefined
 assert.equal(fleet.board(fleet.nearest()),undefined);assert.ok(parked.colliders.every(c=>c.height>0))
})
test('the small hatchback is a body of its own, with its own plates and size',()=>{
 readSedan(load('sedan'));readVan(load('van'));const saloon=plateMounts('saloon'),pack=readHatch(load('hatch'))
 const g=parkedSedan(2,'hatch').coat;g.computeBoundingBox();const {min,max}=g.boundingBox
 assert.ok(max.y>1.55&&max.y<1.64,'height '+max.y);assert.ok(max.z-min.z<4.35&&max.z-min.z>4);assert.deepEqual(reshape('hatch',[.5,1.3,0]),[.5,1.3,0])
 const own=plateMounts('hatch');assert.notDeepEqual(own,saloon)
 const ends=style=>{const z=strokes('car',5,new Matrix4(),style).map(m=>new Vector3().setFromMatrixPosition(m).z);return [Math.min(...z),Math.max(...z)]}
 const [rear,front]=ends(1);assert.ok(Math.abs(front-own.front)<.06&&Math.abs(rear-own.rear)<.06,`plates at ${rear} ${front}`)
 const parked=createParked([{kind:'car',seed:5,x:0,z:0,yaw:0,style:1},{kind:'car',seed:6,x:9,z:0,yaw:0,style:0}]);assert.equal(parked.colliders[0].depth,4.3);assert.ok(parked.colliders[1].depth>4.6);parked.dispose()
 const sizes=pack.map(l=>l.reduce((n,s)=>n+s.index.length/3*(s.part==='wheel'?4:1),0));assert.ok(sizes[0]<18000&&sizes[1]<7000&&sizes[2]<2600,sizes.join())
 for(const level of pack)for(const s of level){let bad=0;for(let i=0;i<s.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>s.index[i+k]*3),u=[0,1,2].map(k=>s.p[b+k]-s.p[a+k]),v=[0,1,2].map(k=>s.p[c+k]-s.p[a+k])
  const f=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...f);if(l>1e-5&&[0,1,2].reduce((t,k)=>t+f[k]*(s.n[a+k]+s.n[b+k]+s.n[c+k]),0)<-.2*l)bad++}
  assert.ok(bad<=s.index.length/3*.01,`${s.part}:${s.kind} ${bad} of ${s.index.length/3} face inward`)}
})
