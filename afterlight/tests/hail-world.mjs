import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Scene} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {walkFloor,walks} from '../src/world/walks.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(data),alt=gradedRoads(data.roads),circuit=new StreetNetwork(data).routeThrough(testCircuit)
const {resident,scenery}=napePreload(index,alt)
const kernel=await makeKernel(readFileSync(new URL('../public/ribbon.wasm',import.meta.url)))
// Only material objects are stand-ins. This test never creates a renderer.
const t=new Texture();t.userData.sharedSurface=true
const mat={color:t,arm:t,normal:t},mats={road:mat,slab:mat,walk:mat}
await Physics.init()
export function setup(){
 const [x,z]=walks[0].point,view=selectView(index,alt,{x,z,id:0})
 const physics=new Physics()
 const {height,radius}=proportions(baseLook)
 physics.sizePerson(height,radius)
 const scene=new Scene(),waterfront=new Waterfront(scenery,kernel,mats)
 const zone=new Zone(view,kernel,mats,true,resident,waterfront)
 physics.replace(zone.obstacles)
 const life=new StreetLife(scene,circuit)
 life.updateDistrict(view,zone.street.obstacles)
 const player=new Walker(physics,x,z)
 player.place(x,z,walkFloor(x,z));player.yaw=walks[0].yaw
 const body={x:0,z:0}
 function ground(p,height){
  const h=surface(view.district,view.altitude,p.x,p.z,height)
  if(h.kind==='sea')throw new Error('Rua de Roma path leaves the street')
  return h.y
 }
 function walk(yaw=0,forward=0,run=false){
  body.x=player.x;body.z=player.z
  player.step({yaw,forward,run},1/60)
  const y=ground(player,player.ground)
  player.followGround(walkFloor(player.x,player.z)??y)
  life.step(1/60,player,undefined,body)
 }
 function drive(motor,cmd){
  body.x=motor.x;body.z=motor.z
  motor.step(cmd,1/60)
  motor.y=ground(motor,motor.y)
  life.step(1/60,player,motor,body)
 }
 const close=()=>{life.dispose();physics.dispose();zone.dispose();waterfront.dispose();t.dispose()}
 return {view,zone,waterfront,physics,scene,life,player,walk,drive,close}
}
