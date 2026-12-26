import './ui/style.css'
import {enableOffline} from './ui/offline.ts'
import {Vector3} from 'three'
import {createPerson,createVehicle} from './actors/index.ts'
import {display,type Display} from './render/engine.ts'
import {Sky,nightFactor} from './render/sky.ts'
import {Zone} from './render/zone.ts'
import {Physics} from './sim/physics.ts'
import {Walker,wrap} from './sim/walk.ts'
import {Motor,type VehicleKind} from './sim/motor.ts'
import {Controls,el} from './ui/input.ts'
import {radar} from './ui/radar.ts'
import {Stream,type MapData,type View} from './world/stream.ts'
import {makeKernel,roadAt,surface,type RoadKernel} from './world/street.ts'
import {clamp,type Point} from './world/types.ts'

const dt=1/60,spawn:Point=[24,-5.65]
const initialFleet:[VehicleKind,number,number,number,number][]=[
  ['car',29,2.02,Math.PI/2,0x2e747e],['bike',34,-2.44,1.12,0xf3ad49],
  ['car',47,2.02,Math.PI/2,0xa23c33],['car',59,2.02,Math.PI/2,0xd7dadf],
  ['bike',36.4,-2.44,1.12,0x5f7295],['bike',38.25,-2.44,1.12,0x885740],
  ['bus',-147.2,-29,.004,0x277771]
]
function notice(message:string){
  const t=el('toast')
  t.textContent=message;t.hidden=false
  clearTimeout(noticeTimer);noticeTimer=window.setTimeout(()=>{t.hidden=true},3200)
}
let noticeTimer=0
function fail(e:unknown){
  console.error(e)
  el('loading').hidden=false
  el('progress').textContent='未能啟動遊戲。'+(e instanceof Error?e.message:String(e))
  el('retry').hidden=false
}
el('retry').onclick=()=>location.reload()
class Game {
  view:Display
  input=new Controls()
  physics=new Physics()
  hero=createPerson({hero:true})
  friend=createPerson({variant:2})
  player=new Walker(this.physics,...spawn)
  cars=initialFleet.map(([kind,x,z,yaw,color])=>({motor:new Motor(this.physics,kind,x,z,yaw),model:createVehicle(kind,color)}))
  drive?:Motor
  sky:Sky
  stream:Stream
  data:MapData
  kernel:RoadKernel
  zone?:Zone
  focus=new Vector3()
  target:Point=[52,-7.35]
  route:Point[]=[]
  hour=19.2
  wet=0
  age=0
  frames=0
  paused=false
  firstFrame=true
  last=0
  accumulator=0
  request=0
  debug=new URLSearchParams(location.search).get('diagnostics')==='1'
  constructor(view:Display,kernel:RoadKernel,stream:Stream,data:MapData){
    this.view=view;this.kernel=kernel;this.stream=stream;this.data=data
    this.sky=new Sky(view.scene)
    view.scene.add(this.hero.root,this.friend.root)
    this.friend.root.position.set(...[this.target[0],0,this.target[1]] as const)
    this.friend.root.rotation.y=-1.13
    for(const car of this.cars)view.scene.add(car.model.root)
    this.stream.onError=fail
    this.stream.onView=v=>{
      try{this.enterDistrict(v)}catch(e){fail(e)}
    }
    this.stream.onPath=p=>{this.route=p??[]}
    el('engine').textContent=view.backend+' · 工程試景'
    el('menu').onclick=()=>this.pause(true)
    el('resume').onclick=()=>this.pause(false)
    el('time').onclick=()=>{
      this.hour=this.hour>=6 && this.hour<18?19.2:11
      el('time').querySelector('span')!.textContent=this.hour>18?'入夜':'日間'
    }
    el('weather').onclick=()=>{
      this.wet=1-this.wet
      el('weather').querySelector('span')!.textContent=this.wet?'下雨':'晴天'
    }
    el('homeStreet').onclick=()=>this.home()
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause(true)})
    this.stream.focus(...spawn)
  }
  enterDistrict(v:View){
    const next=new Zone(v,this.kernel)
    this.physics.replace(next.obstacles)
    this.zone?.dispose()
    this.zone=next;this.view.scene.add(next);this.sky.use(next.street)
    if(this.firstFrame){
      this.firstFrame=false
      this.loop(performance.now())
    }
  }
  home(){
    if(this.drive){this.drive.seated=false;this.drive.speed=0;this.drive=undefined}
    this.view.scene.add(this.hero.root)
    this.player.place(...spawn)
    this.input.yaw=this.player.yaw=Math.PI/2-.115;this.input.pitch=.15
    this.stream.focus(...spawn,true);this.pause(false)
  }
  pause(value:boolean){
    this.paused=value
    el('pause').hidden=!value
    this.input.reset()
    this.last=performance.now();this.accumulator=0
  }
  get current(){return this.drive??this.player}
  nearestCar(){
    return this.cars.filter(c=>c.motor.canEnter(this.player))
      .sort((a,b)=>Math.hypot(a.motor.x-this.player.x,a.motor.z-this.player.z)-Math.hypot(b.motor.x-this.player.x,b.motor.z-this.player.z))[0]
  }
  interact(){
    if(this.drive){
      if(!this.drive.exit(this.player)){notice('停定架車，留返少少位落車');return}
      this.drive=undefined;this.view.scene.add(this.hero.root)
      return
    }
    const near=this.nearestCar()
    if(near?.motor.enter(this.player)){
      this.drive=near.motor
      near.model.seat.add(this.hero.root)
      this.hero.root.position.set(0,0,0);this.hero.root.rotation.set(0,0,0)
      this.input.yaw=this.drive.yaw
    }else if(Math.hypot(this.player.x-this.target[0],this.player.z-this.target[1])<2.7){
      notice('阿澄　你嚟得啱，有件嘢想托你送。')
    }else notice('行近街坊或車門再試')
  }
  step(){
    const scene=this.zone!.data,ctrl=this.input
    if(ctrl.take('KeyE'))this.interact()
    const a=this.current
    const x=a.x,z=a.z
    if(!this.drive){
      this.player.step({yaw:ctrl.yaw,forward:ctrl.forward,right:ctrl.right,run:ctrl.down('ShiftLeft','ShiftRight'),jump:ctrl.take('Space')},dt)
    }
    for(const {motor} of this.cars)motor.step({forward:ctrl.forward,right:ctrl.right,brake:ctrl.down('Space')},dt)
    const h=surface(scene.district,scene.altitude,a.x,a.z,this.drive?a.y:this.player.ground)
    if(h.kind==='sea'){
      a.x=x;a.z=z
      if(this.drive)this.drive.speed=0
    }else if(this.drive)this.drive.y=h.y
    else this.player.ground=h.y
    if(this.drive && Math.abs(this.drive.speed)>.5 && performance.now()-ctrl.lastLook>1450)
      ctrl.yaw+=wrap(this.drive.yaw-ctrl.yaw)*(1-Math.exp(-dt*3.7))
    this.stream.focus(a.x,a.z)
    this.age+=dt;this.hour=(this.hour+dt/110)%24
  }
  draw(){
    const {camera,renderer,scene}=this.view,a=this.current,p=this.player,ctrl=this.input
    const driving=this.drive
    const night=nightFactor(this.hour)
    const root=this.hero.root
    if(driving)this.hero.pose({time:this.age,speed:driving.speed,vehicle:driving.kind,action:'drive',steer:driving.steer})
    else{
      root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
      this.hero.pose({time:this.age,speed:p.speed,action:p.action,phase:p.action==='jump'||p.action==='vault'?p.phase:undefined})
    }
    this.friend.pose({time:this.age+.7,speed:0,action:'idle'})
    for(const {motor:v,model:m} of this.cars){
      m.root.position.set(v.x,v.y,v.z);m.root.rotation.y=v.yaw
      m.pose({distance:v.distance,steer:v.steer,door:v.door,damage:v.damage,lights:night>.32})
    }
    const yaw=ctrl.yaw,pitch=ctrl.pitch
    const dist=driving?driving.length*.72+4.7:camera.aspect<.75?4.3:3.88
    const y=driving?driving.y+(driving.kind==='bus'?2.6:1.35):p.ground+1.26+(p.y-p.ground)*.42
    const shoulder=driving?0:.39
    this.focus.set(a.x-shoulder*Math.cos(yaw),y,a.z+shoulder*Math.sin(yaw))
    const goal=new Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)+(driving?.length? .16:.08),-Math.cos(yaw)*Math.cos(pitch))
      .normalize().multiplyScalar(dist).add(this.focus)
    goal.y=Math.max(goal.y,(driving?.y??p.ground)+.4)
    const allowed=this.physics.sight(this.focus,goal)
    const t=allowed<dist-.001?clamp((allowed-.19)/dist,.035,1):1
    camera.position.copy(this.focus).lerp(goal,t)
    camera.lookAt(this.focus);camera.updateMatrixWorld()
    this.zone!.update(camera.position,night,this.wet)
    this.sky.update(camera.position,this.focus,this.hour,this.wet,dt)
    renderer.render(scene,camera)
    this.frames++
    if(this.frames===1){
      document.body.dataset.ready='yes';el('loading').hidden=true
    }
    if(this.frames%4===1)this.hud()
    const ndc=new Vector3(this.target[0],2.43,this.target[1]).project(camera)
    const mark=el('waypoint')
    mark.hidden=ndc.z>1||Math.abs(ndc.x)>.96||Math.abs(ndc.y)>.9
    mark.style.left=(ndc.x+1)*50+'%';mark.style.top=(1-ndc.y)*50+'%'
    if(this.debug){
      const stat=renderer.info.render
      const output=el('diagnostics')
      output.dataset.frame=String(this.frames)
      output.textContent=JSON.stringify({x:a.x,y:a.y,z:a.z,yaw,heading:a.yaw,frame:this.frames,backend:this.view.backend,
        drive:driving?.kind??null,draws:'drawCalls' in stat?stat.drawCalls:stat.calls,triangles:stat.triangles,
        geo:renderer.info.memory.geometries,textures:renderer.info.memory.textures,clock:this.hour,wet:this.wet})
    }
  }
  hud(){
    const d=this.zone!.data.district,p=this.current
    const road=roadAt(d,p.x,p.z)?.road
    el('street').querySelector('strong')!.textContent=road?.zh||'澳門'
    el('street').querySelector('small')!.textContent=road?.pt||'MACAU'
    el('clock').textContent=String(Math.floor(this.hour)).padStart(2,'0')+':'+String(Math.floor(this.hour*60)%60).padStart(2,'0')
    const metres=Math.round(Math.hypot(this.target[0]-p.x,this.target[1]-p.z))
    el('distance').textContent=metres+' m'
    radar(d,p,this.input.yaw,this.target,this.route,this.cars.map(c=>c.motor))
    el('driving').hidden=!this.drive
    el('play').classList.toggle('in-car',!!this.drive)
    el('speed').textContent=String(Math.round(Math.abs(p.speed)*3.6))
    el('bodywork').textContent=this.drive?'車況 '+Math.round(100*(1-this.drive.damage))+'%':''
    const prompt=this.drive?Math.abs(p.speed)<1?'落車':'':this.nearestCar()?'上車':metres<3?'同阿澄傾偈':''
    el('context').hidden=!prompt
    el('context').textContent=(matchMedia('(pointer:coarse)').matches?'按互動鍵　':'E　')+prompt
  }
  loop=(now:number)=>{
    const elapsed=Math.min(.15,Math.max(0,(now-this.last)/1000))
    this.last=now
    if(this.input.take('Escape') || this.paused && this.input.take('Enter'))this.pause(!this.paused)
    if(!this.paused){
      this.accumulator+=elapsed
      while(this.accumulator>=dt){this.step();this.accumulator-=dt}
      this.draw()
    }
    this.request=requestAnimationFrame(this.loop)
  }
  dispose(){
    cancelAnimationFrame(this.request);this.stream.dispose();this.input.dispose()
    this.hero.dispose();this.friend.dispose()
    for(const c of this.cars)c.model.dispose()
    this.zone?.dispose();this.sky.dispose();this.physics.dispose();this.view.dispose()
  }
}

async function boot(){
  const stream=new Stream()
  const [view,data,kernel]=await Promise.all([display(el<HTMLCanvasElement>('world')),stream.open(),
    fetch('./ribbon.wasm').then(r=>r.arrayBuffer()).then(makeKernel),Physics.init()])
  el('progress').textContent='羅馬街　正在開燈…'
  const game=new Game(view,kernel,stream,data)
  window.addEventListener('pagehide',e=>{if(!e.persisted)game.dispose()})
  if(import.meta.hot)import.meta.hot.dispose(()=>game.dispose())
}
boot().catch(fail)
void enableOffline()
