import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {display} from '../../src/render/engine.ts'
import {fitLead} from '../../src/actors/lead.ts'
import {baseLook} from '../../src/actors/appearance.ts'
import {prepare,viewNames,width,height} from './gait-probe.mjs'

const frame=document.getElementById('frame'),app=await display(frame)
const {scene,renderer,backend}=app
const loader=new GLTFLoader()
const [model,cuts]=await Promise.all(['long','cuts'].map(n=>loader.loadAsync('/assets/'+n+'.glb')))
const rig=fitLead(model.scene,cuts.scenes,baseLook)
scene.add(rig.root)
const key=new T.DirectionalLight(0xffefd8,2.56),rim=new T.DirectionalLight(0xccdefa,2.3)
const ambient=new T.HemisphereLight(0xfff8ee,0xa5b8c7,1.53)
key.castShadow=true
key.shadow.mapSize.set(1024,1024)
Object.assign(key.shadow.camera,{left:-1.7,right:1.7,bottom:-1.7,top:1.7,near:.1,far:12})
key.shadow.camera.updateProjectionMatrix()
key.shadow.bias=-.0002;key.shadow.normalBias=.002
const lights=new T.Group()
lights.add(key,key.target,rim,rim.target)
key.position.set(3,5,4);rim.position.set(-2,4,-3)
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x758390,roughness:.95}))
floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.receiveShadow=true
const grid=new T.GridHelper(100,200,0x465968,0x5d7283)
grid.material.transparent=true;grid.material.opacity=.45
scene.add(lights,ambient,floor,grid)
scene.background=new T.Color(0x425767)
scene.fog=new T.Fog(0x425767,7,21)
const probe=prepare(rig)
const out=document.createElement('canvas')
out.width=1200;out.height=840
const g=out.getContext('2d')
const colors={L:'#ffc465',R:'#73ece3'}
const label=(text,x,y,size=17,color='#dbe6ec',weight=550)=>{
 g.fillStyle=color;g.font=weight+' '+size+'px system-ui';g.fillText(text,x,y)
}
const views=['後視','斜後 30°','正面']
function sheet(row,cameras){
 const action=row.action==='run'?'跑步':'步行'
 g.fillStyle='#0c1923';g.fillRect(0,0,out.width,out.height)
 label(action+'  ·  '+row.speed.toFixed(1)+' m/s',18,34,23,'#ffdda4',700)
 label('120 Hz   /   f'+row.i+'   /   '+row.time.toFixed(3)+' s',242,33,17)
 label('左腳',672,33,17,colors.L)
 label('右腳',747,33,17,colors.R)
 label('膝頭、腳踝、鞋尖投影',832,33,16,'#b4c6d0')
 lights.position.copy(rig.root.position)
 for(const [j,name] of viewNames.entries()){
   const v=cameras[name]
   renderer.render(scene,v.camera)
   const x=j*400+6,centre=v.project(rig.root.position.clone().add(new T.Vector3(0,.88,0)))
   const sourceX=Math.round(centre[0]*2),sourceY=Math.round(centre[1]*2)
   g.drawImage(frame,sourceX-194,sourceY-207,388,414,x,51,388,414)
   g.fillStyle='#102431ca';g.fillRect(x+10,62,113,31)
   label(views[j],x+20,84,16,'#ffffff')
   const y=471,sw=291,sh=222,dx=sourceX-sw/2,dy=460
   g.drawImage(frame,dx,dy,sw,sh,x,y,388,296)
   g.save();g.beginPath();g.rect(x,y,388,296);g.clip()
   for(const s of ['L','R']){
     const m=row[s].projection[name]
     for(const k of ['cloth','ankle','toe']){
       const [u,v]=m[k]
       if(u*2<dx+4||u*2>dx+sw-4||v*2<dy+4||v*2>dy+sh-4)throw Error('Cropped landmark '+name+' / '+row.i+' / '+s+' / '+k)
     }
     const points=['cloth','ankle','toe'].map(k=>[x+(m[k][0]*2-dx)*388/sw,y+(m[k][1]*2-dy)*296/sh])
     g.strokeStyle=colors[s];g.lineWidth=1.9;g.beginPath()
     points.forEach(([u,v],i)=>i?g.lineTo(u,v):g.moveTo(u,v))
     g.stroke()
     for(const [u,v] of points){
       g.fillStyle=colors[s];g.beginPath();g.arc(u,v,3.7,0,Math.PI*2);g.fill()
       g.lineWidth=1;g.strokeStyle='#172833';g.stroke()
     }
   }
   g.restore()
 }
 for(const [i,s] of ['L','R'].entries()){
   const leg=row[s]
   label((s==='L'?'左':'右')+' · '+(leg.planted?'落地':'擺動')+'    相位 '+leg.phase.toFixed(3)+'    內收 '+leg.toeInMm.toFixed(1)+' mm    屈膝 '+leg.kneeFlexDeg.toFixed(1)+'°',16+i*596,797,16,colors[s])
 }
 label('實際模型  ·  獨立測試場  ·  下排放大對照，多點投影包括背向或被遮住嘅標記。正值表示鞋尖比同側褲膝接近中線。',16,824,15,'#acbfcc')
 return out.toDataURL('image/png').split(',')[1]
}
window.captureGait=async(action,skip)=>{
 const promises=[]
 const rows=probe.sample(action,120,(row,cameras)=>{
   if(skip.includes(row.i))return
   const png=sheet(row,cameras)
   promises.push(window.takeGaitFrame({i:row.i,action,png}))
 })
 await Promise.all(promises)
 return {backend,frames:promises.length,rows,scale:renderer.getPixelRatio(),w:frame.width,h:frame.height,shape:[rig.jointCount,rig.partCount,rig.visibleCuts]}
}
