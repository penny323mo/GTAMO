/** 永利澳門西面表演湖. Survey © OpenStreetMap contributors, ODbL 1.0.
 * See design/roma/wynn-lake.md for camera positions and missing observations. */
import {
  AdditiveBlending,BufferGeometry,CanvasTexture,DataTexture,DoubleSide,DynamicDrawUsage,
  Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Sphere,
  SRGBColorSpace,Vector3,type Texture,
} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {estuary} from '../render/estuary.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {area} from './plaza-walk.ts'
import {groundUV} from './plaza-stone.ts'

const lake:Point[]=[
 [-723.82,-217.26],[-732.79,-211.15],[-738.85,-201.84],[-742.41,-186.74],
 [-738.91,-172.72],[-731.39,-159.73],[-724.13,-154.81],[-716.89,-154.3],
 [-709.17,-156.45],[-699.75,-163.97],[-684.06,-179.91],[-677.77,-189.07],
 [-676.13,-198.97],[-679.37,-207.84],[-687.82,-214.74],[-701.11,-219.7],[-713.99,-220.6],
]
const monument:Point[]=[[-748.02,-216.53],[-742.86,-216.65],[-742.48,-202.45],[-747.64,-202.33]]
const cx=-712,cz=-191
const {cos,sin,hypot}=Math
const same=(p:Point[],q:Point[])=>p.length===q.length&&p.every(([x,z],i)=>x===q[i][0]&&z===q[i][1])
const bronze=0x765341,ink=0x293031,gilded=0xf0c986

// Put the coping and the handrail on the water side, particularly at the
// northeast bend where the approximate width of footway 709213452 overlaps.
function rim(base:Form,grille:Form,lights:Form,barriers:Obstacle[]){
 for(let i=0;i<lake.length;i++){
   const a=lake[i],b=lake[(i+1)%lake.length]
   const l=hypot(b[0]-a[0],b[1]-a[1])
   const p=(t:number,scale:number,y:number):V=>[
     cx+(a[0]-cx+(b[0]-a[0])*t)*scale,y,cz+(a[1]-cz+(b[1]-a[1])*t)*scale]
   const [x,,z]=p(.5,.985,0)
   barriers.push({x,z,width:.985*l+.12,depth:.4,height:1.01,yaw:-Math.atan2(b[1]-a[1],b[0]-a[0])})
   const n=Math.ceil(l/2.43)
   base.quad(p(0,.977,-.04),p(1,.977,-.04),p(1,.977,.195),p(0,.977,.195),0x665950)
   base.quad(p(0,.996,-.04),p(0,.996,.195),p(1,.996,.195),p(1,.996,-.04),0x857566)
   base.quad(p(0,.98,.187),p(1,.98,.187),p(1,.98,.38),p(0,.98,.38),ink)
   base.quad(p(0,.992,.187),p(0,.992,.38),p(1,.992,.38),p(1,.992,.187),ink)
   for(let j=0;j<n;j++){
     const u=j/n,v=(j+1)/n
     base.quad(p(u,.996,.195),p(u,.977,.195),p(v,.977,.195),p(v,.996,.195),j%2?0xe5d3ad:0xdac7ac)
     base.quad(p(u,.993,.38),p(u,.979,.38),p(v,.979,.38),p(v,.993,.38),j%3?0x9d8a74:0xb5a28d)
     grille.pipe(p(u,.986,.35),p(u,.986,.96),.045,.04,ink,5,false)
     for(let k=1;k<=3;k++)grille.pipe(p(u+k/(4*n),.986,.38),p(u+k/(4*n),.986,.88),.021,.021,bronze,4,false)
     if(j%2===0)lights.quad(p(u,.976,.095),p(v,.976,.095),p(v,.976,.122),p(u,.976,.122),0xffcc73)
   }
   base.pipe(p(0,.986,.965),p(1,.986,.965),.045,.045,bronze,5,false)
   grille.pipe(p(0,.986,.882),p(1,.986,.882),.019,.019,ink,4,false)
 }
 // Pairs of black shades on the public arc with a visible lamp underneath.
 for(const i of [0,2,12,14,16]){
   const [a,b]=lake[i],x=cx+(a-cx)*.985,z=cz+(b-cz)*.985
   const d=hypot(a-cx,b-cz),u=(b-cz)/d,v=(cx-a)/d
   base.column(x,z,[[.16,.245],[.44,.245],[.51,.139],[.72,.119],[.78,.068],[2.95,.058],[3.09,.131],[3.29,.064],[3.47,.016]],ink,8)
   base.column(x,z,[[.51,.142],[.57,.142],[.611,.123]],bronze,7)
   barriers.push({x,z,width:.49,depth:.49,height:3.47,yaw:0})
   for(const k of [-1,1]){
     const xx=x+k*.63*u,zz=z+k*.63*v
     grille.pipe([x,2.45,z],[xx,2.82,zz],.06,.045,ink,6,false)
     base.pipe([x,2.82,z],[xx,2.82,zz],.051,.051,ink,5,false)
     base.column(xx,zz,[[3.11,.282],[3.144,.285],[3.399,.087]],ink,7)
     lights.column(xx,zz,[[2.79,.09],[2.99,.175],[3.12,.197]],0xffdb9b,7)
   }
 }
}

function typePlate():Texture{
 if(typeof document==='undefined'){
   const map=new DataTexture(new Uint8Array([237,161,83,255]),1,1)
   map.needsUpdate=true
   return map
 }
 const canvas=document.createElement('canvas')
 canvas.width=640;canvas.height=512
 const c=canvas.getContext('2d')!
 c.fillStyle='#482729';c.fillRect(0,0,640,512)
 c.textAlign='center';c.textBaseline='middle'
 c.font='bold 68px "Songti TC",serif'
 c.fillStyle='#ff9264';c.fillText('永利澳門',320,43,500)
 c.font='42px Georgia,serif'
 c.fillStyle='#ffdaa6';c.fillText('W Y N N   M A C A U',320,105,572)
 const d=c.createLinearGradient(0,148,612,471)
 d.addColorStop(0,'#100e33');d.addColorStop(.52,'#4b2254');d.addColorStop(1,'#14445d')
 c.fillStyle=d;c.fillRect(0,144,640,368)
 c.fillStyle='#efae71';c.beginPath();c.arc(337,351,106,0,tau);c.fill()
 for(let i=0;i<35;i++){
   c.strokeStyle=i%3?'#ebd79f':'#b6ddc5';c.lineWidth=i%3?1:3
   c.beginPath();c.moveTo(320,462)
   c.bezierCurveTo(320+(i-17)*16,305,320+(i-17)*5,50,320+(i-17)*19,466);c.stroke()
 }
 c.fillStyle='#11232c';c.fillRect(0,453,640,58)
 c.font='bold 31px Georgia,serif';c.fillStyle='#fad296';c.fillText('M A C A O   •   夜   行',320,480)
 const map=new CanvasTexture(canvas)
 map.colorSpace=SRGBColorSpace;map.anisotropy=4
 return map
}

// Separate the self-supporting folded crown from the hotel. Both faces have
// ordinary type and an original illustration instead of the retail display.
function pylon(parent:Group,barriers:Obstacle[]){
 const a=monument[0],b=monument[1],x=-745.25,z=-209.49
 const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),u=cos(angle),v=sin(angle)
 const at=(dx:number,y:number,dz:number):V=>[x+dx*u-dz*v,y,z+dx*v+dz*u]
 const body=new Form(),edge=new Form(),panels=new Form(),uv:number[]=[]
 barriers.push({x,z,width:4.47,depth:11.29,yaw:-angle,height:11.7})
 body.casting(x,z,[[-.1,4.44,11.17,.45],[.53,4.42,11.13,.49],[.72,4.02,10.94,.39]],0x5d5351)
 const sweep=(d:number,t:number,j:number):V=>{
   const dx=(j-1)*1.21+1.4*sin(t*3.5-.73)+.82*t*d*d
   const dz=4.09*d+t*t*(6.14*d+1.65)+.61*j*t
   return at(dx,t*(32.3+j*1.47+3.48*d*d+2.95*d),dz)
 }
 for(let j=0;j<3;j++)for(let k=0;k<13;k++){
   const h=k/13,f=(k+1)/13
   for(let i=0;i<10;i++){
     const l=i/5-1,r=(i+1)/5-1
     const a=sweep(l,h,j),b=sweep(r,h,j),c=sweep(r,f,j),d=sweep(l,f,j)
     body.quad(a,b,c,d,j===1?0x804531:i%2?0x70382c:0x763c2c,.93+.15*h)
     if(i===0||i===9){
       const start=i?b:a,end=i?c:d
       body.quad(start,end,[end[0]-.22,end[1],end[2]],[start[0]-.22,start[1],start[2]],0x482324)
       if(j!==1||k>6)edge.pipe(start,end,.119,.119,gilded,4,false)
       if(j>0)body.quad(start,end,sweep(i?r:l,f,j-1),sweep(i?r:l,h,j-1),0x55332a)
       if(j===2&&k===12)edge.pipe(i?a:b,i?d:c,.058,.058,gilded,4,false)
     }
     if(k===12){
       edge.pipe(d,c,.107,.107,gilded,4,false)
       if(j>0)body.quad(d,c,sweep(r,f,j-1),sweep(l,f,j-1),0xb37656)
     }
   }
 }
 for(const side of [1,-1]){
   // Rotate the panel basis toward each approach. The plate is not mirrored
   // on the second face. Dark sides tuck each panel back into the brass stem.
   for(const [height,w,h,start,end] of [[26.61,6.78,4.22,3,138],[16.4,6.65,8.15,148,506]]){
     const p=(s:number,k:number,r=0)=>at(side*(3.36+r)+1.4*sin(height/11-.73),height+k*h,s*(-side)*w)
     const a=p(-1,0),b=p(1,0),c=p(1,1),d=p(-1,1)
     panels.quad(a,b,c,d,0xffffff)
     uv.push(.004,1-end/512,.996,1-end/512,.996,1-start/512,.004,1-start/512)
     for(const k of [-1,1]){
       body.quad(p(k,0),p(k,1),p(k,1,-2),p(k,0,-2),0x432523)
       edge.pipe(p(k,0),p(k,1),.104,.104,0xd9a75e,4,false)
     }
     for(const k of [0,1]){
       body.quad(p(-1,k),p(1,k),p(1,k,-2),p(-1,k,-2),0x613527)
       edge.pipe(p(-1,k),p(1,k),.1,.1,0xf6ca84,4,false)
     }
   }
 }
 const shell=new MeshStandardMaterial({vertexColors:true,metalness:.39,roughness:.43,side:DoubleSide})
 const sculpture=new Mesh(body.geometry(),shell)
 sculpture.castShadow=sculpture.receiveShadow=true;sculpture.name='湖西 · bronze fans'
 const map=typePlate()
 const media=new MeshStandardMaterial({side:DoubleSide,map,emissiveMap:map,emissive:0xfff8ee,roughness:.4})
 const face=panels.geometry()
 face.setAttribute('uv',new Float32BufferAttribute(uv,2))
 const plates=new Mesh(face,media);plates.name='湖西 · marquee'
 const trim=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
 const reveal=new Mesh(edge.geometry(),trim)
 reveal.name='湖西 · ribs'
 parent.add(sculpture,plates,reveal)
 return (distance:number,night:number,rain:number)=>{
   reveal.visible=distance<180
   sculpture.castShadow=distance<78
   shell.roughness=.423-rain*.2
   media.emissiveIntensity=.27+1.52*night
   trim.color.setScalar(.65+1.83*night)
 }
}

type Jet={x:number;z:number;angle:number;height:number;reach:number;tint:number;swirl:number}
function layout(hardware:Form,lights:Form){
 const rays:Jet[]=[]
 // The outer display is a curved curtain facing the main lobby. Concentric
 // inner rings cross it in projection rather than spraying across the path.
 for(const [radius,count,high,drift,origin,spread] of [[4.1,12,15.1,3.3,0,tau],[7.2,10,10.2,-6.3,.23,tau],[10.65,22,8.5,9.53,.48,tau],[21.2,18,6.93,-12.26,.112,3.17],[1.37,12,19.4,1.05,.148,tau]]){
   for(let i=0;i<count;i++){
     const a=origin+spread*i/count,ux=cos(a),uz=sin(a)
     const x=cx+radius*ux,z=cz+radius*uz
     rays.push({x,z,angle:a,height:high,reach:drift,tint:i%4,swirl:i%2?1:-1})
     hardware.pipe([x,-.013,z],[x,.211,z],.127,.08,0x594836,6,false)
     lights.pipe([x,.204,z],[x,.251,z],.093,.079,0xffdfa6,6,false)
   }
 }
 for(const [radius,count] of [[4.1,52],[10.65,72],[21.2,92]]){
   for(let i=0;i<count;i++){
     const a=(i+.5)*(radius>20?3.17:tau)/count+(radius>20?.112:radius>10?.48:0)
     const x=cx+radius*cos(a),z=cz+radius*sin(a)
     if(rays.some(ray=>hypot(ray.x-x,ray.z-z)<.25))continue
     hardware.pipe([x,-.013,z],[x,.091,z],.089,.041,bronze,4,false)
   }
 }
 return rays
}

// Indexed tubes and wind-blown fragments. Their positions stay in a fixed
// allocation for the lifetime of the waterfront, including stream returns.
function columns(parent:Group,rays:Jet[]){
 const steps=12,sides=4,samples=(steps+1)*sides,drops=21
 const rng=random(192180036)
 const jitter=Array.from({length:drops*rays.length},()=>({
   phase:rng(),spread:rng()*tau,radius:rng(),width:.025+.077*rng(),speed:.82+.27*rng(),
 }))
 function dynamic(label:string,count:number,indices:number[],channels=3){
   const positions=new Float32BufferAttribute(new Float32Array(3*count),3).setUsage(DynamicDrawUsage)
   const colors=new Float32BufferAttribute(new Float32Array(channels*count),channels).setUsage(DynamicDrawUsage)
   const g=new BufferGeometry()
   g.setAttribute('position',positions);g.setAttribute('color',colors);g.setIndex(indices)
   g.boundingSphere=new Sphere(new Vector3(cx,8,cz),29)
   const material=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide})
   material.forceSinglePass=true
   const mesh=new Mesh(g,material);mesh.name=label;mesh.renderOrder=3
   parent.add(mesh)
   return {mesh,positions,colors,material}
 }
 const indices:number[]=[]
 for(let k=0;k<rays.length;k++)for(let j=0;j<steps;j++)for(let s=0;s<sides;s++){
   const a=k*samples+j*sides+s,b=k*samples+j*sides+(s+1)%sides
   indices.push(a,b,b+sides,a,b+sides,a+sides)
 }
 const tube=dynamic('水簾 · columns',rays.length*samples,indices)
 // Four soft fins span two perpendicular planes around the arch. A
 // transparent perimeter avoids hard edges when approaching from above.
 const start=jitter.length*3,cloud=Array.from({length:start},(_,j)=>j)
 for(let i=0;i<rays.length;i++)for(let j=0;j<steps;j++){
   const v=start+5*(i*(steps+1)+j)
   for(let k=1;k<=4;k++)cloud.push(v,v+k,v+k+5,v,v+k+5,v+5)
 }
 const spray=dynamic('水簾 · mist',start+rays.length*(steps+1)*5,cloud,4)
 spray.mesh.renderOrder=4
 const halos:number[]=[]
 for(let i=0;i<rays.length;i++)for(let j=0;j<10;j++)halos.push(11*i,11*i+1+j,11*i+1+(j+1)%10)
 const glow=dynamic('池底 · glints',rays.length*11,halos)
 glow.material.blending=AdditiveBlending
 glow.mesh.renderOrder=2
 const pos=tube.positions,clr=tube.colors,p=spray.positions,tint=spray.colors
 let previous=-Infinity,previousWet=-1,previousNight=-1,previousClose=false
 return (distance:number,night:number,wet:number,time:number)=>{
   const active=distance<343,close=distance<167
   tube.mesh.visible=glow.mesh.visible=active
   spray.mesh.visible=close
   if(!active){previous=-Infinity;return}
   tube.material.opacity=.45+.15*night-.04*wet
   spray.material.opacity=.47+.1*wet+.14*night
   glow.material.opacity=.19+.59*night
   const tick=close?time:Math.floor(time*14)/14
   if(previous===tick&&previousWet===wet&&previousNight===night&&previousClose===close)return
   previous=tick;previousWet=wet;previousNight=night;previousClose=close
   // A central rise gives way to a broad fan, then a ripple runs along the
   // shore. The pressure envelopes are continuous functions of the show clock.
   const beat=tick*.566+.71,swelling=.5+.5*cos(beat)
   const lift=swelling*swelling*(3-2*swelling),timeAngle=tick*.84
   const surge=.53+.47*(.5+.5*sin(tick*.557-1.2))
   for(let k=0;k<rays.length;k++){
     const s=rays[k],phase=s.angle
     const pulse=.5+.5*sin(timeAngle*1.17+phase*2)
     const centre=s.height>18,petal=s.height>14&&!centre
     const target=centre?(.19+.81*lift)*(.936+.064*pulse):
       petal?(.56+.36*pulse)*(1-lift)+lift*(1.139+.067*sin(phase*3+beat)):
       surge*(.42+.58*pulse)
     const height=s.height*target
     // Keep fragment clocks independent of instantaneous head. No phase reset
     // on cull or re-entry, and no division by a zero-reach column at the peak.
     const flight=Math.sqrt(8*s.height*.67/9.81)
     const a=phase+.26*sin(timeAngle+phase)+s.swirl*.241
     const span=s.reach*(centre?.74+.24*cos(phase-beat):
       petal?1.178-.851*lift+.073*sin(phase+beat):.78+.22*sin(phase+.6*tick))
     const dx=cos(a)*span,dz=sin(a)*span
     const len=hypot(dx,dz),u=dx/len,v=dz/len
     // Warm pink through violet to aquamarine, with the cooler edge in shade.
     const blue=.5+.5*cos(tick*.57-.62*s.tint+phase)
     const pink=.5+.5*sin(tick*.594+.4*phase)
     const wash=centre||petal?lift:0
     const red=.678+night*(1.68*pink+.292+.703*wash)
     const green=.841+night*(.43-.92*pink+.24*blue+.86*wash)
     const cool=.914+night*(blue*1.59-.49+.31*wash)
     for(let j=0;j<=steps;j++){
       const t=j/steps,y=.188*(1-t)+.046+4*t*(1-t)*height
       const x=s.x+t*dx,z=s.z+t*dz
       const dy=(1-2*t)*4*height-.188,norm=hypot(dy,len)
       const radius=j===steps?.027:(centre?.158:petal?.122:.083)*(.66+t*1.25+.14*cos(phase+j-tick*8))
       const h=radius*dy/norm,w=radius*len/norm
       const i=k*samples+j*sides
       pos.setXYZ(i,x+v*radius,y,z-u*radius)
       pos.setXYZ(i+1,x+h*u,y-w,z+h*v)
       pos.setXYZ(i+2,x-v*radius,y,z+u*radius)
       pos.setXYZ(i+3,x-h*u,y+w,z-h*v)
       if(close){
         const q=start+5*(k*(steps+1)+j)
         const feather=j===steps?.023:(.16+.67*t+.47*sin(t*3.14))*(.95+.13*sin(phase+j-tick*3))
         const h=feather*dy/norm,w=feather*len/norm
         p.setXYZ(q,x,y,z)
         p.setXYZ(q+1,x+v*feather,y,z-u*feather)
         p.setXYZ(q+2,x-v*feather,y,z+u*feather)
         p.setXYZ(q+3,x+h*u,Math.max(.022,y-w),z+h*v)
         p.setXYZ(q+4,x-h*u,y+w,z-h*v)
         tint.setXYZW(q,red,green,cool,.07+.33*t+.12*wet)
         for(let c=1;c<=4;c++)tint.setXYZW(q+c,red,green,cool,0)
       }
       for(let side=0;side<sides;side++){
         const m=(side===0?1.64:side===1?.51:side===2?.83:1.16)*(1-.55*t*t)
         clr.setXYZ(i+side,red*m,green*m,cool*m)
       }
     }
     // Expanding splashes live on the same water polygon as the stream.
     const center=k*11,x=s.x+dx,z=s.z+dz
     glow.positions.setXYZ(center,x,.071,z)
     glow.colors.setXYZ(center,red*1.64,green*1.52,cool*1.59)
     for(let i=0;i<10;i++){
       const t=i*tau/10,r=1.1+.5*pulse+wet*.35+.18*sin(i*3+tick*4)
       glow.positions.setXYZ(center+1+i,x+cos(t)*r,.048,z+sin(t)*r*1.52)
       glow.colors.setXYZ(center+1+i,0,0,0)
     }
     if(close)for(let j=0;j<drops;j++){
       const d=jitter[k*drops+j],i=(k*drops+j)*3
       const t=(d.phase+tick*d.speed/flight)%1
       const r=d.radius*(.23+1.29*t)
       const x=s.x+dx*t+cos(d.spread)*r,z=s.z+dz*t+sin(d.spread)*r
       const y=.084+4*t*(1-t)*height*(.97+.06*d.radius)
       const w=d.width*(.85+t*.75),a=cos(d.spread)*w,b=sin(d.spread)*w
       p.setXYZ(i,x-a,y,z-b);p.setXYZ(i+1,x+a,y,z+b)
       p.setXYZ(i+2,x+dx*.012,y+w*(1.4+3*Math.abs(1-t*2)),z+dz*.012)
       tint.setXYZW(i,red,green,cool,.87);tint.setXYZW(i+1,red,green,cool,.96)
       tint.setXYZW(i+2,red*1.67,green*1.64,cool*1.33,.48)
     }
   }
   pos.needsUpdate=clr.needsUpdate=glow.positions.needsUpdate=glow.colors.needsUpdate=true
   if(close)p.needsUpdate=tint.needsUpdate=true
 }
}

export function addWynnLake(parent:Group,data:Scenery,colliders:Obstacle[]){
 const water=data.ground?.water.filter(w=>w.id===192180036)
 if(!water?.length||!water.every(w=>same(w.points,lake)))return
 const root=new Group(),claimed=new Set<number>(),barriers:Obstacle[]=[]
 root.name='永利澳門 · 表演湖'
 const anchors=data.buildings.filter(b=>b.id===422413328)
 const matched=anchors.length&&anchors.every(b=>b.kind==='yes'&&!b.zh&&!b.pt&&b.heightSource==='unknown'&&
    b.height===null&&b.levels===null&&b.base===0&&same(b.points,monument))
 const sign=matched?pylon(root,barriers):undefined
 if(sign)claimed.add(422413328)
 const dark=new Form(),lens=new Form()
 rim(dark,dark,lens,barriers)
 const rays=layout(dark,lens)
 const spray=columns(root,rays)
 const stone=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.68,metalness:.29})
 const shore=new Mesh(dark.geometry(),stone)
 shore.name='湖岸 · coping';shore.receiveShadow=true
 const lamps=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
 const fittings=new Mesh(lens.geometry(),lamps)
 fittings.name='湖岸 · lanterns'
 const bed=new Form()
 area(bed,lake,.018,0xffffff)
 const waterSkin=estuary(),liquid=waterSkin.material
 liquid.name='表演湖 · ripples'
 const wetGeometry=groundUV(bed.geometry())
 const uv=wetGeometry.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-cx)/3.81,(uv.getY(i)-cz)/3.81)
 const mirror=new Mesh(wetGeometry,liquid)
 mirror.name='表演湖 · water';mirror.receiveShadow=true
 root.add(shore,fittings,mirror);parent.add(root)
 colliders.push(...barriers)
 return {claimed:claimed as ReadonlySet<number>,update(p:Vector3,night:number,wet:number,time:number){
   const d=hypot(p.x-cx,p.z-cz)
   sign?.(d,night,wet)
   mirror.visible=d<432
   shore.visible=fittings.visible=d<298
   shore.castShadow=d<76
   if(mirror.visible){
     waterSkin.update(time,night,wet)
     liquid.roughness=.18+.072*wet
     liquid.metalness=.48
     liquid.envMapIntensity=1.35-.63*night
     liquid.color.multiplyScalar(.64)
     stone.roughness=.68-.38*wet
     lamps.color.setScalar(.68+night*2.43)
   }
   spray(d,night,wet,time)
 }}
}
