import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {display} from '../../src/render/engine.ts'
import {createPerson} from '../../src/actors/index.ts'
import {fitLead} from '../../src/actors/lead.ts'
import {texture} from '../../src/render/geometry.ts'
const frame=document.getElementById('frame') as HTMLCanvasElement
const {scene,camera,renderer,backend}=await display(frame)
const q=new URLSearchParams(location.search)
const original=q.has('old')
const prev=original?createPerson({hero:true}):null
const gltf=prev?undefined:await new GLTFLoader().loadAsync('/assets/long.glb')
const actor=prev?.root??gltf!.scene
const grooms=prev?undefined:await new GLTFLoader().loadAsync('/assets/cuts.glb')
const rig=prev??fitLead(actor,grooms!.scenes)
window.tryLook=patch=>rig.dress({...rig.look,...patch})
if(prev)actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}})
scene.add(actor)
const fill=new T.HemisphereLight(0xfff3e4,0x95a7bf,1.18)
const key=new T.DirectionalLight(0xffe4c5,2.2)
key.position.set(3.5,5.2,4)
key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-1.75,right:1.75,bottom:-1.75,top:1.75,near:1,far:15})
key.shadow.camera.updateProjectionMatrix()
key.shadow.bias=-.00013;key.shadow.normalBias=.002;key.shadow.radius=3.5
const rim=new T.DirectionalLight(0xbcdfff,2.75)
rim.position.set(-2.4,3.8,-3.3)
const light=new T.DirectionalLight(0xb7ddff,.52)
light.position.set(-1,1,1.5)
const surface=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0x465263,roughness:.96}))
surface.rotation.x=-Math.PI/2;surface.position.y=-.001;surface.receiveShadow=true
const ramp=texture(256,(ctx,n)=>{
 const t=ctx.createLinearGradient(0,0,0,n)
 t.addColorStop(0,'#293440');t.addColorStop(.49,'#526275');t.addColorStop(.7,'#718699');t.addColorStop(1,'#334153')
 ctx.fillStyle=t;ctx.fillRect(0,0,n,n)
})
ramp.wrapS=ramp.wrapT=T.ClampToEdgeWrapping
scene.background=ramp
scene.fog=new T.Fog(0x637887,4.8,9.45)
scene.add(fill,key,rim,light,surface)
renderer.toneMappingExposure=1
if(prev)prev.pose({time:.05,action:'idle',speed:0})
else if(q.has('manual')){
 for(const [side,dir] of [['Left',1],['Right',-1]]){
  actor.getObjectByName(side+'Arm').rotation.z=-dir*.55
  actor.getObjectByName(side+'ForeArm').rotation.x=.57
  actor.getObjectByName(side+'Hand').rotation.x=.03
 }
}
async function snap(deg:number,view:string,blink:number,action='idle',phase=.11){
 rig.reset?.()
 if(!q.has('manual')&&!q.has('bind'))rig.pose({time:1.3,speed:action==='run'?5.4:action==='walk'?2.2:0,action,phase})

 actor.rotation.y=deg*Math.PI/180
 const [height,range,offset]=view==='wrist'?[.968,1.68,.02]:view==='arms'?[1.063,2.14,.042]:view==='head'?[1.658,1.0,.006]:view==='face'?[1.65,.81,.04]:view==='torso'?[1.338,1.96,.105]:view==='foot'?[.22,1.45,.12]:[.91,4.34,.13]
 camera.fov=26;camera.near=.025;camera.far=165
 camera.position.set(0,height+offset,range)
 camera.lookAt(0,height,0)
 camera.updateProjectionMatrix()
 actor.traverse(o=>{if(o.morphTargetDictionary?.Blink!==undefined)o.morphTargetInfluences[0]=blink})
 for(let i=0;i<3;i++){
  renderer.render(scene,camera)
  await new Promise(requestAnimationFrame)
 }
 return {backend,draws:renderer.info.render.drawCalls??renderer.info.render.calls,triangles:renderer.info.render.triangles}
}
window.snap=snap
document.body.dataset.ready='yes'
await snap(0,'body',0)

// Capture appearance tiles with the production mesh, lights and material stack.
window.swatch=async function(look,range,azimuth,focus,up=0){
  rig.dress(look)
  actor.rotation.y=0
  rig.reset()
  rig.pose({time:0,speed:0,action:'idle'})
  actor.rotation.y=azimuth
  const x=Math.sin(azimuth)*focus[2]
  const z=Math.cos(azimuth)*focus[2]
  camera.fov=24;camera.near=.012;camera.far=16
  camera.position.set(x,focus[1]+up,z+range)
  camera.lookAt(x,focus[1],z)
  camera.updateProjectionMatrix()
  surface.visible=false;scene.fog=null
  scene.background=new T.Color(0xc6d2d1)
  renderer.render(scene,camera)
  return frame.toDataURL('image/webp',.94)
}
