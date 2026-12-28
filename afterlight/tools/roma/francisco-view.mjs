// Standalone QA entry. The worker, city, coach, camera, renderer and sky are the game's own.
import {display} from '../../src/render/engine.ts'
import {loadSurfaces} from '../../src/render/materials.ts'
import {Sky,nightFactor} from '../../src/render/sky.ts'
import {ContactPools} from '../../src/render/ground-light.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Stream} from '../../src/world/stream.ts'
import {makeKernel} from '../../src/world/street.ts'
import {Physics} from '../../src/sim/physics.ts'
import {loadLead} from '../../src/actors/lead.ts'
import {coachRun,surveyOrigin,dt} from './francisco-route.mjs'

const displayView=await display(document.querySelector('canvas'))
const {renderer,camera,scene}=displayView
const stream=new Stream(true)
const [map,mats,kernel,actor]=await Promise.all([stream.open(),loadSurfaces(displayView),
  fetch('./ribbon.wasm').then(r=>r.arrayBuffer()).then(makeKernel),loadLead(),Physics.init()])
const data=await new Promise((resolve,reject)=>{
  stream.onView=resolve;stream.onError=reject;stream.focus(...surveyOrigin)
})
const sky=new Sky(scene),pools=new ContactPools(scene),waterfront=new Waterfront(map.scenery,kernel,mats)
const zone=new Zone(data,kernel,mats,true,map.resident,waterfront)
scene.add(zone);sky.use(zone.street)
const run=coachRun(zone,camera),hour=15.9,night=nightFactor(hour)
const {bus,v,focus}=run
bus.seat.add(actor.root)
actor.root.position.set(0,0,0);actor.root.rotation.set(0,0,0)
scene.add(bus.root)
const frames=[],steps=[]
let current
function draw(elapsed){
  actor.pose({action:'drive',vehicle:'bus',speed:v.speed,steer:v.steer,time:steps.length*dt})
  pools.begin(night,0);pools.atBody(v,night)
  pools.street(zone.street,zone.block.shops,zone.block.colliders,focus)
  pools.end()
  zone.update(camera.position,night,0)
  sky.update(camera.position,focus,hour,0,dt)
  renderer.render(scene,camera)
  const stats=renderer.info.render
  frames.push([steps.length-1,elapsed,stats.triangles,stats.calls])
}
const tick=()=>new Promise(requestAnimationFrame)
let done=false
async function take(){
  if(done)throw Error('Duplicate run')
  done=true
  steps.push(current=run.update())
  draw(null)
  // Warm shader compilation before starting the clock. The first frame and
  // the initial page load stay on the original video, including any stalls.
  for(let i=0;i<4;i++){await tick();draw(null)}
  const began=await tick()
  while(!current.end&&steps.length<1600){
    const elapsed=(await tick())-began
    const count=1+Math.floor(elapsed/(dt*1000))
    while(steps.length<count&&!current.end&&steps.length<1600)steps.push(current=run.update())
    draw(elapsed)
  }
  const end=await tick()
  return {runMs:end-began,source:'simulation',physicalDevice:false,backend:displayView.backend,
    geometry:zone.street.getObjectByName('Francisco · structure')?.geometry.index.count,frames,steps}
}
Object.assign(window,{take})
addEventListener('pagehide',()=>{
  stream.dispose();actor.dispose();run.dispose();pools.dispose();zone.dispose()
  waterfront.dispose();sky.dispose();mats.dispose();displayView.dispose()
},{once:true})
