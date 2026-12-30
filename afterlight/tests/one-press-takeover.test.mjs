// The player walks up to occupied traffic and presses one button once.
// Nothing here may call the takeover steps directly.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Texture} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {surface} from '../src/world/street.ts'
import {setup} from './hail-world.mjs'

const dt=1/60,loader=new GLTFLoader()
loader.register(()=>({name:'untextured',loadTexture:()=>Promise.resolve(new Texture())}))
function load(name){
  const b=readFileSync(new URL('../public/assets/'+name+'.glb',import.meta.url))
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
async function stage(t){
  const [model,cuts]=await Promise.all([load('long'),load('cuts')])
  const hero=fitLead(model.scene,cuts.scenes),w=setup(),cars=[]
  const {view,zone,waterfront,physics,scene,life,player}=w
  const play=new StreetPlay(physics,player,life,hero,scene,
    (x,z,y)=>surface(view.district,view.altitude,x,z,y).kind==='sea',()=>{})
  play.fleet=new StreetFleet(physics,player,hero.root,scene,cars,waterfront.roma.parked,()=>physics.replace(zone.obstacles))
  scene.add(hero.root)
  t.after(()=>{play.dispose();hero.root.removeFromParent();hero.dispose();for(const c of cars)c.model.dispose();w.close()})
  const pressed=new Set(),keys={yaw:0,pitch:.08,forward:0,right:0,down:()=>false,take:k=>pressed.delete(k),reset(){pressed.clear()}}
  const camera=new PerspectiveCamera(63,1.6,.05,55)
  let drive
  const tick=(code,yaw=0,forward=0)=>{
    if(code)pressed.add(code)
    drive=play.input(keys,drive)
    if(drive)w.drive(drive,{forward:0});else if(play.approach!==undefined)w.walk(play.approach,1,true);else w.walk(yaw,forward)
    play.advance(dt,drive)
    hero.root.position.set(player.x,player.y,player.z);play.pose(dt,hero.root)
    camera.position.set(player.x+4,player.y+3,player.z+5);camera.lookAt(player.x,player.y,player.z);camera.updateMatrixWorld()
    life.draw(camera,0,0)
    return drive
  }
  // Walk from the pavement to the kerb of Rua de Roma.
  while(player.x<31.65)tick(undefined,Math.PI/2,1)
  while(player.z< -4.21)tick(undefined,0,1)
  return {...w,play,tick,get drive(){return drive}}
}

for(const [name,kind,ready,kerb=-4.21] of [
  ['a moving car','car',c=>c.speed>4],
  ['a car held up by the player, far from any signal line','car',c=>c.speed===0&&c.stoppedFor==='player',-2.2],
  ['a motorcycle','bike',c=>c.speed>2]
])test('one press takes '+name,async t=>{
  const s=await stage(t),{life,player,play}=s
  let target
  for(let i=0;i<120&&player.z<kerb;i++)s.tick(undefined,0,1)
  for(let i=0;i<150*60&&!target;i++){
    const near=life.traffic.cars.find(c=>c.kind===kind&&ready(c)&&Math.hypot(c.x-player.x,c.z-player.z)<6)
    const f=play.state()
    if(near&&f.action==='jack'&&f.near==='driver-'+near.id)target=near
    else s.tick()
  }
  assert.ok(target,'no prompt for '+name)
  assert.equal(play.state().prompt,'搶車')
  let ticks=0,drive=s.tick('KeyE')
  while(!drive&&ticks++<14*60){
    drive=s.tick()
  }
  assert.ok(drive,'never reached the driver seat')
  assert.equal(drive.kind,kind)
  assert.ok(drive.seated)
  assert.ok(Math.hypot(drive.x-target.x,drive.z-target.z)<.5,'took another vehicle')
  assert.ok(!life.traffic.cars.includes(target),'the old driver still controls it')
  if(kind==='car')assert.equal(life.formerDrivers.length,1,'the driver must be pulled out, not deleted')
  t.diagnostic(name+' '+(ticks/60).toFixed(1)+' s, driver on foot '+life.formerDrivers.length)
})
