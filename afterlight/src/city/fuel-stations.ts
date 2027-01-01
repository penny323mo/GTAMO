import {atOnce} from '../render/steps.ts'
import {CanvasTexture,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,ShapeUtils,SRGBColorSpace,Vector2} from 'three'
import {projectToSegment,type Point} from '../world/types.ts'
import {edge,within} from '../world/sports.ts'
import {Stone} from './old-landmarks.ts'
import {posts} from './canopies.ts'
import {box,round} from './square-kit.ts'

type Way={points:readonly (readonly [number,number])[];width?:number}
type Roof={id:number;top:number;ring:readonly Point[]}
/** Made-up companies: name, colour of the band, colour of the letters. */
const brands=[['蓮花油站',0x0c6b45,'#0c6b45'],['海燕石油',0xb3231d,'#b3231d'],['金沙油站',0xc98a12,'#8f5c05'],['濠江能源',0x1b4f94,'#1b4f94']] as const
const brandOf=(id:number)=>id%brands.length
/** Where the pumps stand: rows along the lanes, clear of every way a car takes through. */
export function islands(ring:readonly Point[],ways:readonly Way[]){
  const cx=ring.reduce((a,p)=>a+p[0],0)/ring.length,cz=ring.reduce((a,p)=>a+p[1],0)/ring.length
  const spans=ways.flatMap(w=>w.points.slice(1).map((b,i)=>({a:w.points[i] as Point,b:b as Point,w:w.width??4}))).filter(q=>projectToSegment(cx,cz,q.a,q.b).distance<40)
  let dx=1,dz=0,best=14
  for(const {a,b} of spans){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),d=projectToSegment(cx,cz,a,b).distance;if(l>4&&d<best){best=d;dx=(b[0]-a[0])/l;dz=(b[1]-a[1])/l}}
  if(best===14){let most=0;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>most){most=l;dx=(b[0]-a[0])/l;dz=(b[1]-a[1])/l}})}
  const c=dx,s=-dz,at=(u:number,v:number):Point=>[cx+u*c+v*s,cz-u*s+v*c]
  const fits=(u:number,v:number,half:number)=>{for(let k=-half;k<=half+.01;k+=half/4){const [x,z]=at(u+k,v);
    if(!within(x,z,ring)||edge(x,z,ring)<.9||spans.some(q=>projectToSegment(x,z,q.a,q.b).distance<q.w/2+1))return false}return true}
  const out:{x:number;z:number;c:number;s:number;half:number;u:number;v:number}[]=[]
  for(const half of [3.4,2.3,1.4])for(let m=0;m<=30;m++)for(let n=0;n<=36;n++){
    const u=(m%2?-1:1)*Math.ceil(m/2)*1.1,v=(n%2?-1:1)*Math.ceil(n/2)*.6
    if(out.length>=5||out.some(q=>Math.abs(q.v-v)<5.4&&Math.abs(q.u-u)<q.half+half+3.2)||!fits(u,v,half))continue
    const [x,z]=at(u,v);out.push({x,z,c,s,half,u,v})
  }
  return out
}

let sheet:CanvasTexture|undefined
/** Painted one brand at a time, before the first station is built. */
export function* stationBoards():Generator<void,void>{
  if(sheet||typeof document==='undefined')return
  const k=document.createElement('canvas');k.width=1024;k.height=512
  const g=k.getContext('2d')!;g.textBaseline='middle'
  for(const [i,[name,,ink]] of brands.entries()){
    yield
    g.fillStyle='#f3f2ec';g.fillRect(0,i*128,1024,128);g.fillStyle=ink
    g.beginPath();g.arc(68,i*128+64,40,0,7);g.fill();g.fillStyle='#fff'
    // A can of paint and its cloud: what the place is for, when one is in a hurry.
    g.fillRect(52,i*128+54,24,42);g.fillRect(58,i*128+42,12,10);for(const [x,y] of [[84,36],[93,46],[92,30]])g.fillRect(x!,i*128+y!,6,6)
    g.fillStyle=ink;g.textAlign='left';g.font='900 84px "PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif';g.fillText(name,128,i*128+68,400)
    g.textAlign='right';g.font='700 64px "PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif';g.fillText('噴漆 · 修車',1000,i*128+68,400)
  }
  const t=new CanvasTexture(k);t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.name='Petrol station boards';sheet??=t
}
const white=0xe9e7df,steel=0x8f9698,dark=0x2b3034
/** Petrol stations: a flat white roof with a coloured band, pumps on raised islands beneath. */
export function fuelStations(list:readonly Roof[],ways:readonly Way[]){
  const s=new Stone(),lamp=new Stone(),solids:ReturnType<typeof round>=[],group=new Group(),at:number[]=[],uv:number[]=[],normal:number[]=[],index:number[]=[]
  for(const b of list){
    const {ring}=b,top=Math.min(6.9,Math.max(6.1,b.top)),under=top-.95,band=brands[brandOf(b.id)]![1]
    s.f=lamp.f={x:0,z:0,c:1,s:0}
    for(const [i,j,k] of ShapeUtils.triangulateShape(ring.map(([x,z])=>new Vector2(x,z)),[])){
      const p=[ring[i!]!,ring[j!]!,ring[k!]!],up=(p[1]![0]-p[0]![0])*(p[2]![1]-p[0]![1])-(p[1]![1]-p[0]![1])*(p[2]![0]-p[0]![0])<0,t=up?p:[p[2]!,p[1]!,p[0]!]
      s.face(t.map(([x,z])=>[x,top-.06,z] as const),0xa9aba6);s.face([...t].reverse().map(([x,z])=>[x,under,z] as const),0xd8d8d1)
    }
    // Lights let into the ceiling.
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    for(let x=Math.min(...xs)+2;x<Math.max(...xs);x+=4.2)for(let z=Math.min(...zs)+2;z<Math.max(...zs);z+=4.2)if(within(x,z,ring)&&edge(x,z,ring)>1){lamp.f={x,z,c:1,s:0};lamp.box(0,under-.03,.9,.04,-.45,.45,0xfff4d8,true)}
    const sides=ring.map((a,i)=>{const e=ring[(i+1)%ring.length]!;return {a,e,l:Math.hypot(e[0]-a[0],e[1]-a[1])}}).filter(q=>q.l>.05)
    for(const {a,e,l} of sides){
      s.f={x:(a[0]+e[0])/2,z:(a[1]+e[1])/2,c:(e[0]-a[0])/l,s:-(e[1]-a[1])/l}
      s.box(0,under,l,.95,-.14,.04,white,true);s.box(0,under-.02,l+.1,.24,-.1,.075,band,true)
    }
    for(const {a,e,l} of sides.filter(q=>q.l>6).sort((p,q)=>q.l-p.l).slice(0,4)){
      const c=(e[0]-a[0])/l,k=-(e[1]-a[1])/l,w=Math.min(l*.84,5.2)/2,x=(a[0]+e[0])/2,z=(a[1]+e[1])/2,n=at.length/3,hi=1-brandOf(b.id)*.25
      for(const [u,y,p,q] of [[-w,under+.25,0,hi-.25],[w,under+.25,1,hi-.25],[w,under+.9,1,hi],[-w,under+.9,0,hi]] as const){at.push(x+u*c+.06*k,y,z-u*k+.06*c);uv.push(p,q);normal.push(k,0,c)}
      index.push(n,n+1,n+2,n,n+2,n+3)
    }
    const rows=islands(ring,ways)
    for(const q of rows){
      const {half}=q,yaw=Math.atan2(q.s,q.c),to=(u:number):Point=>[q.x+u*q.c,q.z-u*q.s]
      s.f=lamp.f=q
      s.box(0,0,half*2,.16,-.62,.62,0xb9b6ac,true);s.box(0,.02,half*2+.03,.07,-.635,.635,0xd2a51c,true)
      solids.push(box(q.x,q.z,half*2,1.24,.16,yaw))
      // A column at each end carries the roof.
      for(const e of half>2?[-1,1]:[0]){
        const u=e*(half-.3),[x,z]=to(u);s.f={x,z,c:q.c,s:q.s}
        s.box(0,.16,.34,under-.16,-.17,.17,white,true);s.box(0,.16,.36,.8,-.18,.18,band,true);s.box(0,under-.3,.9,.3,-.45,.45,steel,true)
        solids.push(box(x,z,.36,.36,under,yaw))
      }
      const n=half>3?2:half>2?1:0
      for(let i=0;i<n;i++){
        const u=n>1?(i?-.95:.95):0,[x,z]=to(u);s.f=lamp.f={x,z,c:q.c,s:q.s}
        s.box(0,.16,.84,1.32,-.27,.27,white,true);s.box(0,.16,.86,.34,-.28,.28,dark,true);s.box(0,1.48,.92,.3,-.3,.3,band,true)
        for(const w of [-1,1]){
          const v=(a:number,d:number):[number,number]=>w>0?[a,a+d]:[-a-d,-a]
          lamp.box(0,1.08,.5,.24,...v(.272,.012),0x9fd4c6,true);s.box(0,1.04,.58,.32,...v(.262,.008),dark,true);s.box(0,.66,.6,.28,...v(.27,.012),0xc9cbc5,true)
          // Two nozzles in their holsters, each with a hose looped down and back.
          for(const e of [-1,1]){s.box(e*.49,.86,.1,.3,...v(.02,.14),dark,true);s.box(e*.52,.3,.035,.9,...v(.13,.035),0x1b1d1f,true);s.box(e*.505,.3,.07,.035,...v(.05,.1),0x1b1d1f,true);s.box(e*.49,1.06,.07,.1,...v(.1,.1),[0x2f7a4b,0xc9a227][e>0?1:0]!,true)}
        }
        solids.push(box(x,z,1.1,.62,1.78,yaw))
      }
    }
    // A roof whose forecourt is all lanes stands on posts at its edge.
    if(rows.length<2)for(const [x,z] of posts(ring,ways).filter(p=>!rows.some(q=>Math.hypot(q.x-p[0],q.z-p[1])<5))){s.f={x,z,c:1,s:0};s.box(0,0,.32,under,-.16,.16,white,true);s.box(0,0,.34,.9,-.17,.17,band,true);solids.push(box(x,z,.34,.34,under))}
  }
  const frame=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.12}),'Petrol stations'),lights=lamp.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.4,emissive:0xfff0cc,emissiveIntensity:.55}),'Petrol stations · lights')
  frame.castShadow=frame.receiveShadow=true
  for(const m of [frame,lights])if(m.geometry.index?.count)group.add(m);else{m.geometry.dispose();m.material.dispose()}
  if(index.length&&typeof document!=='undefined'){
    atOnce(stationBoards())
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setAttribute('normal',new Float32BufferAttribute(normal,3));g.setIndex(index)
    const m=new Mesh(g,new MeshStandardMaterial({map:sheet!,roughness:.5}));m.name='Petrol station boards';group.add(m)
  }
  return {group,solids}
}
