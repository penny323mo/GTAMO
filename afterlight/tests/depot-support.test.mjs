import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {parkCoaches} from '../src/roma/parked-coaches.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'

function match(actual,expected,label){
  const error=Math.max(...actual.elements.map((v,i)=>Math.abs(v-expected.elements[i])))
  assert.ok(error<.00005,label+' matrix drift '+error)
}

test('parking a depot coach preserves the final wheel support across draw gaps, LODs and reboarding',async t=>{
  await Physics.init()
  const world=new Physics(),support=new VehicleSupport(),yard=new Group(),yaw=.62
  const solid={x:800,z:800,base:8,width:2.42,depth:9.25,height:3.09,yaw}
  const bus={seed:221303,x:800,z:800,y:8,yaw,color:0x265349,active:false,damage:0,public:true,solid}
  const refresh=()=>world.replace([solid]),fleet=new DepotFleet([bus],world,refresh,support)
  const player=new Walker(world,800+1.84*Math.cos(yaw)+3.74*Math.sin(yaw),800-1.84*Math.sin(yaw)+3.74*Math.cos(yaw))
  player.place(player.x,player.z,bus.y);refresh()
  const draw=parkCoaches(yard,[bus]),camera=new Vector3(800,10,803)
  t.after(()=>{fleet.active?.model.dispose();freeGroup(yard);world.dispose()})
  const instance=name=>{
    const mesh=yard.getObjectByName('Zona B · '+name)
    assert.equal(mesh.count,1,name)
    const matrix=new Matrix4()
    mesh.getMatrixAt(0,matrix)
    return matrix
  }
  draw(camera,0,0)
  let ride=fleet.board(bus.seed,player)
  for(const grade of [.103,-.08,0]){
    const road={id:722,nodes:[2,3],points:[[800,680],[800,920]],kind:'residential',bridge:true,width:12,layer:1}
    const base=grade?8.06:8
    const view={district:{roads:[road],land:[],water:[]},altitude:new Map([[2,base-120*grade],[3,base+120*grade]])}
    const {motor,model}=ride,live=new Group()
    const pose=support.update(motor,view,0,model.root)
    if(grade)assert.ok(Math.abs(pose.pitch)>.04&&Math.abs(pose.roll)>.04)
    // Simulate an exit between simulation and draw. No render updates the retiring rig.
    support.apply(motor,live);live.updateMatrix()
    assert.ok(fleet.exit(player,p=>support.exitHeight(motor,view,p)))
    assert.equal(fleet.park(motor),bus.seed)
    assert.equal(solid.base,8)
    assert.equal(world.isClear(bus.x,bus.y,bus.z),false)
    const contact=live.matrix.clone().multiply(new Matrix4().makeTranslation(0,.006,0))
    for(const [distance,lod] of [[3,'close'],[33,'middle'],[173,'distance'],[3,'close']]){
      camera.z=bus.z+distance
      draw(camera,.3,.4)
      match(instance('coach '+lod),live.matrix,lod)
      match(instance('parked shade'),contact,'contact')
    }
    ride=fleet.board(bus.seed,player)
    ride.model.root.updateMatrix()
    match(ride.model.root.matrix,live.matrix,'reboard')
    assert.ok(world.isClear(bus.x,bus.y,bus.z))
  }
})
