// Served as a virtual module at the selected checkout root. All game imports
// (including the GLTF loader) must resolve inside that checkout.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from './src/actors/lead.ts'
import {baseLook,proportions} from './src/actors/appearance.ts'
import {Walker} from './src/sim/walk.ts'
import {Physics} from './src/sim/physics.ts'

import {createEncounters} from './src/life/encounters.ts'
import {createEncounterPose} from './src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from './src/actors/npc-impact.ts'
import {createPerson} from './src/actors/person.ts'
import {strikeProbe} from './src/actors/strike-probe.ts'
const jumps=[
 [0,.08,'原地起跳　正面'],[100,.50,'步行起跳　側面'],[200,.83,'跑步起跳　斜後方'],
 [300,.67,'空中收步　斜後方'],[400,1,'原地起跳　背面'],[500,.48,'跑步起跳　側面']
]
const ground=()=>0
const round=x=>Math.round(x*1e5)/1e5
function input(tick){
 return {yaw:0,forward:tick>=100&&tick<330||tick>=500?1:0,run:tick>=200,jump:tick>=0&&tick%100===20}
}
const punches=[[0,-.5,'右側'],[200,.63,'左後方'],[400,-.29,'右前方']]

function studio(scene){
  const floor=document.createElement('canvas')
  floor.width=floor.height=512
  const g=floor.getContext('2d')
  g.fillStyle='#acb9bd';g.fillRect(0,0,512,512)
  for(let i=0;i<4;i++){
    const n=i?2:5
    g.fillStyle=i?'#83959c':'#637880'
    g.fillRect(128*i,0,n,512);g.fillRect(0,128*i,512,n)
  }
  g.fillStyle='#677d83';g.fillRect(0,0,24,8);g.fillRect(0,0,8,24)
  const tile=new T.CanvasTexture(floor)
  tile.colorSpace=T.SRGBColorSpace
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(120,120);tile.anisotropy=4
  const deck=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({map:tile,roughness:.94}))
  deck.rotation.x=-Math.PI/2;deck.position.y=-.002;deck.receiveShadow=true
  const lights=new T.Group(),key=new T.DirectionalLight(0xffe3c1,2.57),rim=new T.DirectionalLight(0xd2e9ff,1.92)
  key.position.set(2.7,5,3.5);rim.position.set(-3,3.6,-3)
  key.castShadow=true
  const shadow=1024
  key.shadow.mapSize.set(shadow,shadow)
  Object.assign(key.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:.1,far:13})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00022;key.shadow.normalBias=.002
  lights.add(key,key.target,rim,rim.target)
  scene.add(deck,lights,new T.HemisphereLight(0xfff6ee,0xa2b9ce,1.5))
  scene.background=new T.Color(0x536d7c)
  scene.fog=new T.Fog(0x536d7c,5.6,15)
  return lights
}

// Read real sole vertices. Compare the same patch of rubber on consecutive
// ticks so foot roll is not mistaken for the toe translating on the ground.
function shoeTrace(rig,side){
  const shoe=rig.root.getObjectByName('Trainers'),attr=shoe.geometry.attributes.position
  const sign=side==='L'?1:-1,points=[]
  for(let i=0;i<attr.count;i++)if(attr.getX(i)*sign>0&&attr.getY(i)<.018){
    points.push({i,prev:new T.Vector3(0,1,0)})
  }
  if(points.length<8)throw Error('Insufficient sole markers')
  const point=new T.Vector3(),knee=new T.Vector3(),foot=new T.Vector3()
  return ()=>{
    let low=Infinity,slip=Infinity
    for(const {i,prev} of points){
      shoe.getVertexPosition(i,point).applyMatrix4(shoe.matrixWorld)
      low=Math.min(low,point.y)
      if(prev.y<.012&&point.y<.012)slip=Math.min(slip,Math.hypot(point.x-prev.x,point.z-prev.z))
      prev.copy(point)
    }
    const {root,joints,motion}=rig
    joints['knee.'+side].getWorldPosition(knee).sub(root.position)
    joints['foot.'+side].getWorldPosition(foot).sub(root.position)
    const x=v=>sign*(v.x*Math.cos(root.rotation.y)-v.z*Math.sin(root.rotation.y))*1000
    return {planted:motion[side].planted,soleMm:round(low*1000),slipMm:Number.isFinite(slip)?round(slip*1000):null,
      kneeMm:round(x(knee)),ankleMm:round(x(foot))}
  }
}

function projection(rig,camera){
  const p=new T.Vector3()
  let edgeX=0,edgeY=0
  rig.root.traverseVisible(node=>{
    if(!node.isMesh||node.name.startsWith('Contour-'))return
    const n=node.geometry.attributes.position.count
    for(let i=0;i<n;i++){
      node.getVertexPosition(i,p).applyMatrix4(node.matrixWorld).project(camera)
      edgeX=Math.max(edgeX,Math.abs(p.x));edgeY=Math.max(edgeY,Math.abs(p.y))
    }
  })
  if(!(edgeX<.956&&edgeY<.956))throw Error('Character too close to frame edge '+[edgeX,edgeY])
  return [round((1-edgeX)/2),round((1-edgeY)/2)]
}

function stage(scene,width,height,label){
  const output=document.createElement('canvas')
  output.width=width;output.height=height
  const g=output.getContext('2d'),bar=Math.round(height*.07),h=height-2*bar
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
  renderer.setPixelRatio(1);renderer.setSize(width,h,false)
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const lights=studio(scene)
  const text=(value,x,y,font,color,align='left')=>{
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
    g.font='600 '+Math.round(font*width/540)+'px "PingFang TC",system-ui,sans-serif'
    g.fillText(value,x,y)
  }
  return {
    backend:renderer.getContext() instanceof WebGL2RenderingContext?'WebGL2':'unknown',
    draw(i,camera,pos,name,first,second){
      lights.position.copy(pos)
      renderer.render(scene,camera)
      if(renderer.getContext().isContextLost())throw Error('WebGL context lost')
      g.fillStyle='#0d1b25';g.fillRect(0,0,width,height)
      g.drawImage(renderer.domElement,0,bar)
      const inset=width*.037
      text('GTAmo   /   '+label,inset,bar*.5,20,'#fbd5a3')
      text(name,width-inset,bar*.5,19,'#f6f9fa','right')
      text(first,inset,height-bar*.49,18,'#8bddcf')
      text(second,width*.5,height-bar*.49,16,'#b7c8d0','center')
      text((i/60).toFixed(2)+' s',width-inset,height-bar*.49,18,'#f4f9fa','right')
      return window.saveFrame(i,output.toDataURL('image/png').split(',')[1])
    },
    dispose:()=>renderer.dispose()
  }
}

function boxing(rig,physics,player,scene){
  const other=createPerson({variant:5,lod:'high'}),overlay=createEncounterPose(rig),react=createNpcEncounterPose(other)
  const n={x:0,y:0,z:1.08,yaw:Math.PI,id:1181122989,variant:5,visible:true}
  const game=createEncounters({physics}),dt=1/60
  scene.add(other.root)
  other.root.position.set(n.x,n.y,n.z)
  return {other,step(i){
    const u=i%200-20,keys={punch:u===0||u>0&&u<120&&u%30===19}
    if(i%200===0){game.reset();overlay.reset();react.reset();rig.reset()}
    if(u>=0)game.step(dt,player,[n],keys)
    const p=game.playerPose,q=game.npcPose(n.id),action=p?.action??'idle',time=(u+98)/60
    rig.pose({time,speed:0,action:'idle'})
    other.pose({time:time+n.id%223*.042,speed:0,action:'idle'})
    rig.root.rotation.y=game.turns.hero??0;other.root.rotation.y=game.turns.other(n)??n.yaw
    overlay.apply(dt,p);react.apply(dt,q)
    rig.root.updateMatrixWorld(true);other.root.updateMatrixWorld(true)
    const hit=game.impactFrame?strikeProbe(rig,other,p,q):undefined
    const striking=p?.action==='strike',which=p?.bodyHook?'右腹勾拳':p?.offhand?'左重直拳':'右直拳'
    return {row:{keys,action,speed:0,x:player.x,y:player.y,z:player.z,yaw:player.yaw,
      phase:round(p?.phase??0),hp:game.hud.targetHp,hit},
      first:striking?which:'準備',second:striking?{windup:'蓄力',active:'出拳',recovery:'收拳'}[p.stage]:' '}
  }}
}

function jumping(rig,player,i){
  const keys=input(i)
  player.step(keys,1/60)
  const {x,y,z,yaw,speed,action}=player
  rig.root.position.set(x,y,z);rig.root.rotation.y=yaw
  rig.pose({time:(i+61)/60,speed,action,ground,phase:action==='jump'?player.phase:undefined})
  rig.root.updateMatrixWorld(true)
  return {row:{keys,action,speed:round(speed),x:round(x),z:round(z),yaw:round(yaw),phase:round(player.phase),y:round(y)},
    first:speed.toFixed(2)+' m/s',second:'0.25 m 格線'}
}

async function record({action,width,height,label},load){
  const cuts=action==='punch'?punches:jumps,loader=new GLTFLoader()
  const get=load?(name=>load(name,loader)):(name=>loader.loadAsync('/assets/'+name))
  const [model,hair]=await Promise.all([get('long.glb'),get('cuts.glb'),Physics.init()])
  const rig=fitLead(model.scene,hair.scenes,baseLook),size=proportions(baseLook)
  const physics=new Physics()
  physics.sizePerson(size.height,size.radius);physics.replace([])
  const player=new Walker(physics,0,0)
  player.place(0,0);player.yaw=0
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,width/(height-2*Math.round(height*.07)),.05,90)
  const display=load?null:stage(scene,width,height,label)
  scene.add(rig.root)
  const fight=action==='punch'?boxing(rig,physics,player,scene):null
  const left=shoeTrace(rig,'L'),right=shoeTrace(rig,'R')
  const rows=[],frames=[],point=new T.Vector3()
  const bones=['hand.L','hand.R','knee.L','knee.R','foot.L','foot.R'].map(key=>rig.joints[key])
  try{
    for(let i=-60;i<600;i++){
      const {row,first,second}=fight?fight.step(i):jumping(rig,player,i)
      const L=left(),R=right()
      if(i<0)continue
      const shot=cuts.findLastIndex(([start])=>i>=start)
      const [,view,name]=cuts[shot]
      const pose=bones.flatMap(b=>b.getWorldPosition(point).toArray().map(round))
      rows.push({i,shot,...row,L,R,pose})
      if(i%2)continue
      const {x,z}=row
      if(fight){
        const distance=4.16+1.25*T.MathUtils.smootherstep(i%200,117,168)
        camera.position.set(distance*Math.sin(view*Math.PI),shot===2?2.14:1.48,.56+distance*Math.cos(view*Math.PI))
        camera.lookAt(0,.98,.56)
      }else{
        camera.position.set(x+5.95*Math.sin(view*Math.PI),1.46,z+5.95*Math.cos(view*Math.PI))
        camera.lookAt(x,1.38,z)
      }
      camera.updateMatrixWorld()
      const margin=projection(rig,camera),opponent=fight?projection(fight.other,camera):undefined
      frames.push({i,margin,opponent,shot})
      if(display)await display.draw(i,camera,rig.root.position,name,first,second)
    }
    return {backend:display?.backend??'geometry',shape:[rig.jointCount,rig.partCount,rig.visibleCuts],cuts,look:rig.look,frames,rows}
  }finally{
    fight?.other.dispose();physics.dispose();rig.dispose();display?.dispose()
  }
}
if(typeof window!=='undefined')window.recordAction=record
