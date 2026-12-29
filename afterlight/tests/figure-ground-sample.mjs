import {readFile} from 'node:fs/promises'
import {Vector3,Texture} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {baseLook} from '../src/actors/appearance.ts'
import {fitLead} from '../src/actors/lead.ts'
import {Walker} from '../src/sim/walk.ts'

export async function figure(name,height){
 const load=async id=>{
  const loader=new GLTFLoader()
  loader.register(()=>({name:'geometry',loadTexture:()=>Promise.resolve(new Texture())}))
  const b=await readFile(new URL('../public/assets/'+id+'.glb',import.meta.url))
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 }
 const [long,cuts,model]=await Promise.all([load('long'),load('cuts'),...(name==='natural'?[]:[load(name)])])
 const hero=fitLead(long.scene,cuts.scenes,baseLook,name,model?.scene)
 const root=hero.root
 // Use a continuous physical height here. Menu values are rounded to cm.
 root.scale.setScalar(height/1.785669)
 root.updateMatrixWorld(true)
 const mesh=root.getObjectByName(model?'StreetBody':'Trainers'),pos=mesh.geometry.attributes.position
 const ids={L:[],R:[]}
 for(let j=0;j<pos.count;j++){
  if(pos.getY(j)<.045)ids[pos.getX(j)>0?'L':'R'].push(j)
 }
 return {hero,root,mesh,ids}
}

const up=new Vector3(0,1,0)
const grades={flat:[0,0],up:[.055,.18],down:[-.055,-.18]}
export function route(body,height,grade,control,pace='run',hz=60,mode='D'){
 const {hero,mesh,root,ids}=body,w=new Walker({move:(_,d)=>d},0,0)
 const [gx,gz]=grades[grade],floor=(x,z)=>gx*x+gz*z
 floor.step=()=>0
 const out={},prev={}
 const turn=Math.round(hz*1.1),release=turn+Math.round(hz*.38),end=release+Math.round(hz*.60)
 w.yaw=0;root.position.set(0,0,0);root.rotation.y=0
 hero.reset()
 hero.setLocomotion(mode)
 const row=()=>({ticks:0,drift:0,low:Infinity,maxGap:-Infinity,knee:0,ankle:0,slip:0,locked:0,loaded:0,near:0})
 for(const s of ['L','R'])prev[s]={pts:ids[s].map(()=>new Vector3()),min:Infinity}
 for(let i=-12;i<end;i++){
  const run=pace==='run'
  w.step({forward:i>=0&&i<release?1:0,yaw:i<turn?0:Math.PI/2,run,groundResponse:'direct'},1/hz)
  root.position.set(w.x,floor(w.x,w.z),w.z);root.rotation.y=w.yaw
  hero.pose({time:(i+12)/hz,action:w.action,speed:w.speed,ground:control?floor:undefined})
  root.updateMatrixWorld(true)
  const stage=i<0?'rest':i<turn?'straight':i<release?'turn':'stop'
  const r=out[stage]??=row()
  r.ticks++
  for(const s of ['L','R']){
   const f=hero.motion[s],p=prev[s],locked=f.locked&&f.planted
   const local=k=>hero.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(root.position).applyAxisAngle(up,-w.yaw)
   const knee=local('knee'),foot=local('foot')
   if(p.knee){
    const jump=knee.distanceTo(p.knee)*1000
    if(jump>r.knee){r.knee=jump;r.kneeAt=i+s}
    r.ankle=Math.max(r.ankle,foot.distanceTo(p.foot)*1000)
   }
   p.knee=knee;p.foot=foot
   const sample=new Vector3()
   let low=Infinity,slip=Infinity,drift=0
   for(let j=0;j<ids[s].length;j++){
    const point=mesh.getVertexPosition(ids[s][j],sample).applyMatrix4(mesh.matrixWorld)
    const old=p.pts[j],y=point.y-floor(point.x,point.z)
    if(y<low)low=y
    if(p.last){
     const d=Math.hypot(point.x-old.x,point.z-old.z)
     if(y<.012&&old.y-floor(old.x,old.z)<.012)slip=Math.min(slip,d)
     if(d>drift)drift=d
    }
    old.copy(point)
   }
   if(low*1000<r.low){r.low=low*1000;r.lowAt=i+s}
   if(Number.isFinite(slip)){r.near++;if(1000*slip>r.slip){r.slip=slip*1000;r.slipAt=i+s}}
   if(locked){
    r.loaded++
    r.maxGap=Math.max(r.maxGap,low*1000)
    if(p.locked){
     r.locked++
     if(1000*drift>r.drift){r.drift=1000*drift;r.driftAt=i+s}
    }
   }
   if(process.env.FIGURE_TRACE&&s===process.env.FIGURE_TRACE)
    console.error(i,s,stage,(low*1000).toFixed(2),(slip*1000).toFixed(2),locked,hero.capture.contact[s].toFixed(2),f.pitch.toFixed(2),f.toe.toFixed(2),f.previousLift.toFixed(3),w.action)
   p.locked=locked;p.last=true
  }
 }
 return {height,grade,control,pace,hz,stages:out}
}

if(import.meta.main){
 const data=[]
 for(const name of (process.env.FIGURES??'tee casual').split(' '))for(const h of (process.env.HEIGHTS??'1.55 1.786 1.98').split(' ').map(Number)){
  const a=await figure(name,h)
  try{
   for(const control of process.env.CONTROL?[process.env.CONTROL==='1']:[false,true])
    for(const grade of (process.env.GRADES??'flat up down').split(' '))
     for(const pace of (process.env.PACES??'walk run').split(' '))
      data.push({name,...route(a,h,grade,control,pace,+process.env.HZ||60)})
  }finally{a.hero.dispose()}
 }
 console.log(JSON.stringify(data,(_,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v))
}
