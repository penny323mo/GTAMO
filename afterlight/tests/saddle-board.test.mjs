import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {SaddleBoard} from '../src/actors/saddle-board.ts'
import {createPerson} from '../src/actors/index.ts'

test('mounting carries the rider from the road into the saddle without a jump',()=>{
 for(const side of [1,-1])for(const yaw of [0,1.9]){
  const hero=createPerson({variant:0}),car=new Group(),seat=new Group(),scene=new Group()
  scene.add(car);car.add(seat);seat.position.set(0,.1,-.1);car.position.set(5,0,7);car.rotation.y=yaw
  const p={x:5+Math.cos(yaw)*side,y:0,z:7-Math.sin(yaw)*side,yaw:yaw-side*Math.PI/2}
  hero.pose({time:0,speed:0,action:'idle'});seat.add(hero.root)
  const motor={x:5,y:0,z:7,yaw,kind:'bike',seated:true,steer:0}
  const camera=new PerspectiveCamera(59,2,.05,900),focus=new Vector3(p.x,1.2,p.z),last=new Vector3(),lens=new Vector3(),at=new Vector3()
  camera.position.set(p.x-3,2,p.z-3)
  const board=new SaddleBoard(motor)
  assert.ok(board.begin(motor,hero,p,camera,focus));assert.ok(board.locked)
  const place=()=>{hero.pose({time:0,speed:0,action:'drive',vehicle:'bike'});board.pose();scene.updateMatrixWorld(true);return hero.joints.pelvis.getWorldPosition(at)}
  last.copy(place())
  assert.ok(Math.hypot(last.x-p.x,last.z-p.z)<.2,'starts where the walker stood');lens.copy(camera.position)
  let step=0,sweep=0,ticks=0
  while(board.tick(1/60)){
   step=Math.max(step,place().distanceTo(last));last.copy(at);ticks++
   camera.position.set(5-4.5*Math.sin(yaw),1.9,7-4.5*Math.cos(yaw));focus.set(5,1.2,7)
   board.camera(camera,focus,[]);sweep=Math.max(sweep,camera.position.distanceTo(lens));lens.copy(camera.position)
  }
  assert.ok(ticks>50);assert.ok(step<.06,'body moved '+step);assert.ok(sweep<.4,'lens moved '+sweep)
  assert.ok(hero.root.position.length()<1e-6);assert.ok(Math.abs(hero.root.rotation.y)<1e-6);assert.ok(!board.locked)
  hero.dispose()
 }
})
