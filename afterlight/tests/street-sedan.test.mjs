import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createVehicle} from '../src/actors/vehicle.ts'
import {parkedSedan,plateMounts,readSedan,reshape} from '../src/actors/sedan.ts'
import {createParked} from '../src/roma/parked.ts'
import {strokes} from '../src/roma/parked-plates.ts'
import {Matrix4} from 'three'
const plain=createVehicle('car',0x123456),before=plain.root.getObjectByName('body').geometry.index.count/3
const b=readFileSync(new URL('../public/assets/sedan.bin',import.meta.url));readSedan(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
const styles=['saloon','hatch','mpv','taxi']
test('every modelled car keeps to its footprint, stands on its wheels and clears the driver\'s head',()=>{
 for(const style of styles){
  const car=createVehicle('car',0xe9ebea,style),body=car.root.getObjectByName('body'),g=body.geometry,p=g.attributes.position
  g.computeBoundingBox();const {min,max}=g.boundingBox
  assert.ok(max.x<1&&min.x>-1&&max.z<2.4&&min.z>-2.4,style);assert.ok(min.y>-.03&&min.y<.03,style+' '+min.y)
  let roof=0;for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)+.4)<.2&&Math.abs(p.getZ(i)+.1)<.3)roof=Math.max(roof,p.getY(i))
  assert.ok(roof>1.44,style+' roof '+roof)
  for(const n of ['position','normal','color','uv','skinWeight'])for(const v of g.attributes[n].array)if(!Number.isFinite(v))assert.fail(style+' '+n)
  car.dispose()
 }
 assert.ok(reshape('mpv',[0,1.4,-1.6])[1]>reshape('saloon',[0,1.4,-1.6])[1]+.1)
})
test('cars far off are drawn with fewer triangles than before, and a struck car keeps its dents',()=>{
 const car=createVehicle('car',0x304b69),body=car.root.getObjectByName('body'),far=body.geometry
 assert.ok(far.index.count/3<before,far.index.count/3+' '+before)
 const look=z=>body.onBeforeRender(null,null,{isPerspectiveCamera:true,matrixWorld:new Matrix4().makeTranslation(0,1.6,z)})
 look(8);car.pose({distance:0,steer:0});const near=body.geometry;assert.notEqual(near,far)
 look(40);car.pose({distance:0,steer:0});assert.equal(body.geometry,far)
 car.crush(0,.6,2.1,0,-1,.3);const bent=body.geometry;assert.equal(bent.index.count,near.index.count)
 look(40);car.pose({distance:0,steer:0});assert.equal(body.geometry,bent);car.dispose()
})
test('both front doors open outwards, one at a time',()=>{
 const car=createVehicle('car',0x304b69),find=n=>{let r;car.root.traverse(o=>{if(o.name===n)r=o});return r}
 car.pose({distance:0,steer:0,door:1});assert.ok(find('door').rotation.y>1);assert.equal(Math.abs(find('door.L').rotation.y),0)
 car.pose({distance:0,steer:0,door:1,left:true});assert.equal(find('door').rotation.y,0);assert.ok(find('door.L').rotation.y<-1);car.dispose()
})
test('a parked car keeps its registration, paint and shape when it is driven off',()=>{
 const parked=createParked([{kind:'car',seed:4,x:0,z:0,yaw:0,style:1,color:0xa33936}]),{front,rear}=plateMounts()
 const z=strokes('car',4,new Matrix4()).map(m=>m.elements[14]);assert.ok(Math.max(...z)-front<.05&&rear-Math.min(...z)<.05)
 const drive=parked.take(4);assert.ok(drive.root.getObjectByName('curb.car.4.marks').count>20)
 drive.sync({x:1,y:0,z:2,yaw:.4,damage:.2},true);assert.equal(drive.root.position.x,1)
 assert.ok(parked.park({x:1,y:0,z:2,yaw:.4}));parked.dispose()
 for(const q of [0,1,2])assert.ok(parkedSedan(q,'saloon').coat.index.count>300)
})
