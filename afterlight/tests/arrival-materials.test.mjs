import {gradedRoads} from '../src/world/street.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {planting} from '../src/roma/east-planting.ts'
import {createOrientWalk} from '../src/roma/orient-walk.ts'
import {createLandmarkPlaza} from '../src/roma/landmark-plaza.ts'
import {prepareArrivalView} from '../src/render/arrival-view.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {buildings,roads,parks,land,paths,water}=city
const scenery={buildings,roads,altitude:gradedRoads(roads),ground:{parks,land,paths,water}}
for(const gl of [true,false])test('warm only the cold arrival material variants without drawing hidden objects on '+(gl?'WebGL':'WebGPU'),t=>{
 const camera=new PerspectiveCamera(59,951/585,.055,6200),scene=new Scene(),focus=new Vector3(24,1.37,-10.17)
 camera.position.set(20.17,2.01,-10.17)
 camera.lookAt(focus);camera.updateMatrixWorld()
 const east=new Group(),plant=planting(east,[]),landmark=createLandmarkPlaza(buildings)
 const court=createOrientWalk(scenery,landmark.claimed)
 t.after(()=>{plant.dispose();court.dispose();landmark.dispose()})
 scene.add(east,court,new Group())
 plant.update(camera.position,0,0);court.update(camera.position,0,0)
 const expected=['east:gallery-trunk','east:gallery-leaf','Orient · coping','Orient · hedges']
 assert.ok(expected.every(name=>scene.getObjectByName(name)?.visible===false))
 const calls=[],initial=new Vector4(4,8,951,585)
 let draws=0
 const renderer={isWebGLRenderer:gl,getScissor:v=>v.copy(initial),getScissorTest:()=>false,
   setScissorTest(){},setScissor(){},render(){draws++},
   compile(obj,eye,stage){
     assert.equal(eye,camera)
     assert.equal(stage,scene)
     assert.equal(draws,0)
     assert.equal(obj.visible,false)
     calls.push(obj.name)
   }}
 prepareArrivalView({scene,camera,renderer},focus,()=>{})
 assert.deepEqual(calls,gl?expected:[])
 assert.equal(draws,3)
 assert.ok(expected.every(name=>scene.getObjectByName(name)?.visible===false))
 assert.equal(east.parent,scene);assert.equal(court.parent,scene)
})
