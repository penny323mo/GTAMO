import {
  BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,SRGBColorSpace,type Frustum,Sphere,type Object3D
} from 'three'
import { Surface } from '../actors/mesh.ts'
import { shell } from '../actors/chassis.ts'
import { projectToSegment,type Edge,type Label } from '../world/types.ts'
import type { ShuttleStop,Traffic,TrafficSignal } from './traffic.ts'

const graphite=0x233039,aluminium=0xa9b2ac,green=0x165955,yellow=0xffbd56
function stopGeometry(){
  const g=new Surface()
  g.profile(graphite,[[.005,.14,.14],[.04,.14,.14],[.082,.114,.114],[.25,.087,.087],[.275,.062,.062]],16)
  g.tube(aluminium,[0,.24,0],[0,2.69,0],.048,.043,14)
  for(const y of [.39,.55,1.26])g.tube(yellow,[0,y,0],[0,y+.06,0],.049,.049,14)
  shell(g,graphite,[0,2.04,0],[.72,1.38,.127],.056)
  shell(g,green,[0,2.06,0],[.692,1.32,.142],.035)
  shell(g,yellow,[0,2.735,0],[.74,.046,.192],.019)
  shell(g,aluminium,[0,1.347,0],[.712,.047,.163],.014)
  for(const z of [-.079,.079])for(const x of [-.334,.334]){
    for(const y of [1.46,2.61])g.oval(aluminium,[x,y,z],[.009,.009,.005],6,3)
  }
  return g.geometry(false)
}

function graphics(){
  const g=new BufferGeometry()
  const positions:number[]=[],uv:number[]=[],idx:number[]=[]
  for(const sign of [1,-1]){
    const i=positions.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push((u-.5)*.638*sign,1.411+v*1.276,.073*sign)
      uv.push(u,v)
    }
    idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  return g
}

function routePanel(label:Label) {
  if(typeof document==='undefined')return null
  const sheet=document.createElement('canvas')
  sheet.width=384;sheet.height=768
  const c=sheet.getContext('2d')
  if(!c)return null
  const teal='#0b4346',ivory='#f8f1d7',amber='#ffc05c'
  const text=(s:string,x:number,y:number,n:number,color:string,max=350)=>{
    c.fillStyle=color
    c.font='700 '+n+'px "PingFang TC", "Noto Sans TC", Arial, sans-serif'
    c.fillText(s,x,y,max)
  }
  c.fillStyle=teal;c.fillRect(0,0,384,768)
  c.fillStyle=amber;c.fillRect(0,0,384,10)
  c.textAlign='left'
  text('LUZ',20,62,43,ivory)
  text('穿梭巴士',221,57,32,ivory)
  text('A2',12,222,177,amber)
  text('環線',250,149,45,ivory)
  text('CIRCULAR',248,194,22,ivory)
  text('新口岸',20,285,49,ivory)
  text('NAPE',250,284,34,ivory)
  c.fillStyle=ivory;c.fillRect(0,316,384,385)
  text(label.zh,17,392,52,teal)
  text(label.pt.toLocaleUpperCase('pt'),19,438,29,teal)
  c.strokeStyle=teal;c.lineWidth=9
  c.beginPath();c.roundRect(46,505,282,109,48);c.stroke()
  for(const [x,y,active] of [[110,505,true],[267,614,false]] as const){
    c.beginPath();c.arc(x,y,16,0,Math.PI*2)
    c.fillStyle=active?amber:ivory;c.fill();c.stroke()
  }
  text('上車處',18,680,31,teal)
  text('EMBARQUE',198,676,25,teal)
  text('遊戲路線',18,747,27,ivory)
  text('MACAO',244,746,27,amber)
  const texture=new CanvasTexture(sheet)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function housing(){
  const g=new Surface()
  g.profile(graphite,[[0,.15,.15],[.046,.15,.15],[.087,.117,.117],[.26,.108,.108],[.285,.075,.075]],14)
  g.tube(0x47545b,[0,.28,0],[0,3.75,0],.073,.064,12)
  for(const y of [.45,.64])g.tube(yellow,[0,y,0],[0,y+.08,0],.074,.074,12)
  shell(g,aluminium,[0,3.23,-.121],[.475,1.21,.095],.04)
  shell(g,graphite,[0,3.23,-.193],[.448,1.178,.215],.052)
  for(const y of [3.59,3.23,2.87]){
    g.tube(0x111b23,[0,y,-.277],[0,y,-.345],.159,.141,18)
    // Top half of a cylindrical visor, open at the bottom.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12
      const x=.153*Math.cos(a),u=.153*Math.cos(b),v=y+.153*Math.sin(a),w=y+.153*Math.sin(b)
      g.quad(graphite,[x,v,-.315],[u,w,-.315],[u,w,-.477],[x,v,-.477])
      g.quad(graphite,[x,v,-.477],[u,w,-.477],[u,w,-.315],[x,v,-.315])
    }
  }
  shell(g,graphite,[-.148,2.15,0],[.225,.458,.28],.043)
  shell(g,0x111c21,[-.268,2.15,0],[.034,.423,.25],.009)
  return g.geometry(false)
}
const lampY=[3.59,3.23,2.87]
function lenses(){
  const g=new Surface()
  for(const y of lampY)g.tube(0xffffff,[0,y,-.345],[0,y,-.367],.127,.125,18)
  for(const s of [-1,1]){
    const y=s===1?2.248:2.054
    const x=-.29
    g.oval(0xffffff,[x,y+.064,0],[.006,.019,.019],8,4)
    g.tube(0xffffff,[x,y+.039,0],[x,y-.016,0],.015,.014,7)
    for(const side of [-1,1]) {
      g.tube(0xffffff,[x,y-.01,0],[x,y-.069,side*(s===1?.017:.044)],.012,.009,6)
      g.tube(0xffffff,[x,y+.032,0],[x,y+.003,side*(s===1?.033:.054)],.01,.008,6)
    }
  }
  return g.geometry(false)
}
function labelFor(s:ShuttleStop,edges:Edge[]) {
  let label:Label={zh:'新口岸',pt:'NAPE'},best=Infinity
  for(const e of edges){
    const d=projectToSegment(s.x,s.z,e.a,e.b).distance
    if(d<best){best=d;label=e.road}
  }
  return label
}
function signalColors(g:BufferGeometry,s:TrafficSignal) {
  const {position,color}=g.attributes
  const palette=[0xff3320,0xffae12,0x13ffa0,0xff3721,0x16f598].map(h=>new Color(h))
  const on=[s.state==='red',s.state==='amber',s.state==='green',!s.walk,s.walk]
  for(let i=0;i<position.count;i++){
    const y=position.getY(i),j=y>3.41?0:y>3.05?1:y>2.5?2:y>2.15?3:4
    const c=palette[j],k=on[j]?1.48:.055
    color.setXYZ(i,c.r*k,c.g*k,c.b*k)
  }
  color.needsUpdate=true
}

type Item={root:Group;id:number;key:string;face:Mesh<BufferGeometry,MeshBasicMaterial>;signal?:TrafficSignal}
export class Wayfinding {
  private readonly objects=new Map<string,Item>()
  private readonly solid=new MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.28})
  private readonly stops=stopGeometry()
  private readonly panels=graphics()
  private readonly signals=housing()
  private readonly sphere=new Sphere()
  private readonly parent:Object3D
  private readonly circuit:Edge[]
  constructor(parent:Object3D,edges:Edge[]){this.parent=parent;this.circuit=edges}
  private release(it:Item) {
    it.root.removeFromParent()
    if(it.signal)it.face.geometry.dispose()
    it.face.material.map?.dispose()
    it.face.material.dispose()
    this.objects.delete(it.key)
  }
  update(sim:Traffic){
    const keep=new Set<string>()
    for(const marker of [...sim.stops,...sim.signals]) {
      const signal='state' in marker?marker:undefined
      const role=signal?'signal':'shuttle-stop',key=role+marker.id
      keep.add(key)
      let it=this.objects.get(key)
      if(!it) {
        const root=new Group()
        root.name=role+'-'+marker.id
        Object.assign(root.userData,{role,id:marker.id,source:marker.source})
        const body=new Mesh(signal?this.signals:this.stops,this.solid)
        body.receiveShadow=true
        const material=new MeshBasicMaterial({toneMapped:false,vertexColors:!!signal})
        if(!('state' in marker)){
          const name=labelFor(marker,this.circuit)
          material.map=routePanel(name)
          root.userData.label='A2 · '+name.zh+' · '+name.pt
        }
        const face=new Mesh(signal?lenses():this.panels,material)
        face.name=signal?'signal-lens':'route-panel'
        root.add(body,face)
        it={root,face,signal,id:marker.id,key}
        this.objects.set(key,it)
      }
      it.signal=signal
      const {x,y,z,yaw}=marker
      const u=Math.sin(yaw),v=Math.cos(yaw)
      // Reserve the door line and waiting position for boarding passengers.
      it.root.position.set(signal?x:x-1.12*u+.39*v,y,signal?z:z-1.12*v-.39*u)
      it.root.rotation.y=signal?yaw:yaw-1.93
    }
    for(const it of this.objects.values())if(!keep.has(it.key))this.release(it)
  }
  draw(frustum:Frustum,m:number[],night:number,stats:{signals:number;stops:number}) {
    for(const it of this.objects.values()) {
      const p=it.root.position, signal=it.signal
      const d2=(p.x-m[12])**2+(p.z-m[14])**2
      this.sphere.center.set(p.x,p.y+2,p.z)
      this.sphere.radius=2.26
      if(d2>122*122 || !frustum.intersectsSphere(this.sphere)){
        it.root.removeFromParent()
        continue
      }
      if(!it.root.parent)this.parent.add(it.root)
      it.root.children[0].castShadow=d2<32*32
      if(signal){
        const data=it.root.userData
        if(data.state!==signal.state || data.walk!==signal.walk) {
          signalColors(it.face.geometry,signal)
          data.state=signal.state;data.walk=signal.walk
        }
        it.face.material.color.setScalar(.81+.19*night)
        stats.signals++
      }else{
        it.face.material.color.setScalar(.94-.22*night)
        stats.stops++
      }
    }
  }
  dispose() {
    for(const it of this.objects.values())this.release(it)
    this.stops.dispose();this.panels.dispose();this.signals.dispose();this.solid.dispose()
  }
}
