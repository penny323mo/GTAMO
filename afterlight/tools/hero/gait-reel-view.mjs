// Loaded by the QA-only Vite server. Never import from the game bundle.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '/src/actors/lead.ts'
import {baseLook,proportions} from '/src/actors/appearance.ts'
import {Walker} from '/src/sim/walk.ts'
import {Physics} from '/src/sim/physics.ts'

const cuts=[
  [0,0,'步行　正面'],[72,.5,'步行　側面'],[144,1,'步行　背面'],[216,.7,'步行轉跑步'],
  [264,1,'跑步　背面'],[324,.5,'跑步　側面'],[384,0,'跑步　正面'],[444,.76,'停步　轉向　再起步']
]
const ground=()=>0
const round=x=>Math.round(x*1e5)/1e5
function input(tick){
  const stop=tick>=444&&tick<474||tick>=570
  const turn=Math.max(0,Math.min(1,(tick-482)/46))
  return {yaw:turn*Math.PI*.56,forward:stop?0:1,right:0,run:tick>=228&&tick<444||tick>=527&&tick<570}
}

function studio(scene,smoke){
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
  const shadow=smoke?512:1024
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

window.recordGait=async({width,height,fps,smoke,label,route})=>{
  const views=route?.cuts??cuts
  const loader=new GLTFLoader()
  const [model,hair]=await Promise.all([loader.loadAsync('/assets/long.glb'),loader.loadAsync('/assets/cuts.glb'),Physics.init()])
  const rig=fitLead(model.scene,hair.scenes,baseLook),size=proportions(baseLook)
  const physics=new Physics()
  physics.sizePerson(size.height,size.radius);physics.replace([])
  const player=new Walker(physics,0,0)
  player.place(0,0);player.yaw=0
  const output=document.createElement('canvas')
  output.width=width;output.height=height
  const g=output.getContext('2d'),bar=Math.round(height*.07),h=height-2*bar
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
  renderer.setPixelRatio(1);renderer.setSize(width,h,false)
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,width/h,.05,90)
  const lights=studio(scene,smoke)
  scene.add(rig.root)
  const left=shoeTrace(rig,'L'),right=shoeTrace(rig,'R')
  const text=(value,x,y,font,color,align='left')=>{
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
    g.font='600 '+Math.round(font*width/540)+'px "PingFang TC",system-ui,sans-serif'
    g.fillText(value,x,y)
  }
  const rows=[],frames=[],focus=new T.Vector3()
  const backend=renderer.getContext() instanceof WebGL2RenderingContext?'WebGL2':'unknown'
  try{
    for(let i=-60;i<600;i++){
      const keys=route?.keys[i+60]??input(i)
      player.step(keys,1/60)
      const {x,y,z,yaw,speed,action}=player
      rig.root.position.set(x,y,z);rig.root.rotation.y=yaw
      rig.pose({time:(i+61)/60,speed,action,ground})
      rig.root.updateMatrixWorld(true)
      const L=left(),R=right()
      if(i<0)continue
      const shot=views.findLastIndex(([start])=>i>=start)
      const [,view,name]=views[shot]
      rows.push({i,shot,keys,action,speed:round(speed),x:round(x),z:round(z),yaw:round(yaw),phase:round(rig.motion.phase),L,R})
      if(i%(60/fps))continue
      lights.position.copy(rig.root.position)
      focus.set(x,y+.91,z)
      camera.position.set(x+4.65*Math.sin(view*Math.PI),y+1.21,z+4.65*Math.cos(view*Math.PI))
      camera.lookAt(focus);camera.updateMatrixWorld()
      renderer.render(scene,camera)
      const margin=projection(rig,camera)
      frames.push({i,margin,shot})
      if(renderer.getContext().isContextLost())throw Error('WebGL context lost')
      g.fillStyle='#0d1b25';g.fillRect(0,0,width,height)
      g.drawImage(renderer.domElement,0,bar)
      const inset=width*.037
      text('GTAmo   /   '+label,inset,bar*.5,20,'#fbd5a3')
      text(name,width-inset,bar*.5,19,'#f6f9fa','right')
      text(speed.toFixed(2)+' m/s',inset,height-bar*.49,18,'#8bddcf')
      text('0.25 m 格線',width*.5,height-bar*.49,16,'#b7c8d0','center')
      text((i/60).toFixed(2)+' s',width-inset,height-bar*.49,18,'#f4f9fa','right')
      await window.saveGaitFrame(i,output.toDataURL('image/png').split(',')[1])
    }
    return {backend,shape:[rig.jointCount,rig.partCount,rig.visibleCuts],cuts:views,look:rig.look,frames,rows}
  }finally{
    physics.dispose();rig.dispose();renderer.dispose()
  }
}
