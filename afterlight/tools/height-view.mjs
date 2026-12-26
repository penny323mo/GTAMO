import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {fitLead} from '../src/actors/lead.ts'
import {baseLook} from '../src/actors/appearance.ts'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1400,850)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.11
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const s=new T.Scene(),c=new T.PerspectiveCamera(30,1400/850,.03,150)
s.background=new T.Color(0x8095ab)
s.fog=new T.Fog(0x8095ab,8,20)
s.add(new T.HemisphereLight(0xfff6ed,0x7c8699,1.5))
let key
for(const [x,y,z,color,power] of [[3,5,3,0xffe5c8,2.38],[-3,4,-5,0xbbdfff,3.12],[-2,1,3,0xc8ddff,.77]]){
 const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);s.add(light)
 if(!key)key=light
}
key.castShadow=true
key.shadow.mapSize.set(1536,1536)
Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:25,near:.2})
key.shadow.camera.updateProjectionMatrix()
key.shadow.normalBias=.0017;key.shadow.bias=-.00007
s.add(key.target)
const grade=(x,z)=>.105*z
function plane(w,d,x,z,y,color){
 const p=new T.PlaneGeometry(w,d)
 p.rotateX(-Math.PI/2);p.translate(x,y,z)
 const a=p.attributes.position
 for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+grade(a.getX(i),a.getZ(i)))
 p.computeVertexNormals()
 const m=new T.Mesh(p,new T.MeshStandardMaterial({color,roughness:.86}))
 m.receiveShadow=true
 return m
}
s.add(plane(90,90,0,0,0,0x586773))
for(let j=-2;j<=2;j++)s.add(plane(.008,60,1.18*(j+.5),0,.0006,0xa8b5bf))
for(let j=-4;j<=36;j++)for(let k=-1;k<=1;k++)s.add(plane(.12,.014,1.18*k-.51,j*.5,.0008,0xb5b8b6))
const loader=new GLTFLoader()
const [asset,cuts]=await Promise.all([loader.loadAsync('/assets/long.glb'),loader.loadAsync('/assets/cuts.glb')])
function copy(source){
 const target=clone(source)
 target.traverse(o=>{
   if(o.isMesh){o.geometry=o.geometry.clone();o.material=o.material.clone()}
 })
 return target
}
const players=[1.55,1.7856690735,1.98].map((h,i)=>{
 const root=copy(asset.scene)
 const rig=fitLead(root,cuts.scenes.map(copy),{...baseLook,height:Math.round(h*100)})
 root.scale.setScalar(h/1.7856690735)
 s.add(root)
 const shoes=root.getObjectByName('Trainers')
 const pos=shoes.geometry.attributes.position
 const ids=[[],[]]
 for(let j=0;j<pos.count;j++)if(pos.getY(j)<.018)ids[pos.getX(j)>0?0:1].push(j)
 return {root,rig,h,shoes,ids,metrics:{height:h,contacts:0,vertices:0,maxSlide:0,maxGap:0,lowest:1,redraw:0},held:[null,null]}
})
let z=0,v=0
const rates=[0,45,86,109,165,204]
const tick=frame=>{
 const time=frame/60
 const wanted=frame<20||frame>=159?0:frame<65?2.2:5.4
 v+=T.MathUtils.clamp(wanted-v,-26/60,26/60)
 z+=v/60
 for(const [i,{root,rig,shoes,ids,metrics:m,held}] of players.entries()){
  const x=(i-1)*1.18
  root.position.set(x,grade(x,z),z)
  const state={time,action:v>3?'run':v>.1?'walk':'idle',speed:v,ground:grade}
  rig.pose(state)
  const before=rig.joints['toes.L'].getWorldPosition(new T.Vector3())
  rig.pose({...state})
  m.redraw=Math.max(m.redraw,before.distanceTo(rig.joints['toes.L'].getWorldPosition(new T.Vector3())))
  root.updateMatrixWorld(true)
  for(const [index,side] of ['L','R'].entries()){
    const points=ids[index].map(j=>shoes.getVertexPosition(j,new T.Vector3()).applyMatrix4(shoes.matrixWorld))
    const gap=Math.min(...points.map(p=>p.y-grade(p.x,p.z)))
    m.lowest=Math.min(gap,m.lowest)
    m.vertices+=points.length
    if(!rig.motion[side].planted){held[index]=null;continue}
    m.contacts++
    m.maxGap=Math.max(m.maxGap,Math.abs(gap))
    held[index]??=points
    for(let j=0;j<points.length;j++)m.maxSlide=Math.max(m.maxSlide,points[j].distanceTo(held[index][j]))
  }
 }
}
let last=-1
window.step=async (frame)=>{
 for(let i=last+1;i<=frame;i++)tick(i)
 last=frame
 const h=grade(0,z)
 key.position.set(3,h+5,z+3)
 key.target.position.set(0,h+1,z)
 const a=frame===109?.58:frame===86?-.32:frame===45?.18:0
 c.position.set(Math.sin(a)*4.38,h+1.42,z+Math.cos(a)*4.38);c.lookAt(0,h+.98,z)
 renderer.render(s,c)
 await new Promise(requestAnimationFrame)
 return {frame,z,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}
}
window.report=()=>({backend:renderer.getContext().getParameter(renderer.getContext().VERSION),time:'fixed 60 Hz physics, selected frames drawn',metrics:players.map(p=>p.metrics)})
window.rates=rates
