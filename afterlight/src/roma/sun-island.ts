import {DoubleSide,Group,Mesh,MeshStandardMaterial,ShapeUtils,Vector2} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'

// Eastern nose of the grass median west of Avenida 24 de Junho.
// © OpenStreetMap contributors, ODbL 1.0. The space between parallel
// carriageway centrelines is not the planting width. The asphalt overlaps
// the tip, so the original planting and sign sit back inside the clear strip.
const anchor:Point=[-475.41,251.28],yaw=Math.atan2(1,-.2627)
const tip:Point[]=[[-497.5,255.79],[-473.2,249.6],[-471.48,250.16],[-471.61,251.59],
 [-473.8,252.92],[-480.22,254.04],[-499.79,259.6]]
const run=12.75
const alloy=0x96a6a9,rim=0xc2ccce,shadow=0x4d5a5b

// Local +Z looks towards approaching traffic. The bottom-left arrow is a
// raised polygon, with no second arrow or blue paint on the reverse.
function marker(m:Form,stone:Form){
 const y=.68
 stone.casting(0,0,[[.08,.39,.36,.046],[.183,.38,.35,.046],[.201,.346,.316,.037]],0xa5a190)
 m.casting(0,0,[[.201,.248,.205,.035],[.215,.248,.205,.035],[.22,.239,.196,.03]],alloy)
 m.column(0,0,[[.22,.066],[.229,.066],[.25,.041],[.261,.036],[.876,.036],[.89,.032]],alloy,12)
 for(const u of [-.091,.091])for(const v of [-.065,.065])
  m.pipe([u,.219,v],[u,.24,v],.013,.012,shadow,6)
 for(const h of [.539,.81]){
  m.block(0,h,.038,.359,.044,.018,alloy)
  for(const u of [-.145,.145])
   m.pipe([u,h,.017],[u,h,.033],.011,.011,shadow,6)
  m.pipe([0,h-.018,0],[0,h+.018,0],.042,.042,rim,12,false)
 }
 m.pipe([0,y,.045],[0,y,.085],.292,.30,alloy,40)
 m.pipe([0,y,.085],[0,y,.095],.30,.294,rim,40)
 m.pipe([0,y,.095],[0,y,.101],.289,.288,0x1257ba,40)
 const arrow:Point[]=[[-.173,-.173],[.047,-.173],[.047,-.095],[-.041,-.095],
  [.166,.112],[.112,.166],[-.095,-.041],[-.095,.047],[-.173,.047]]
 const at=([u,v]:Point,z:number):V=>[u,y+v,z]
 const face=arrow.map(p=>m.vertex(at(p,.106),0xfffdf1))
 for(const [a,b,c] of ShapeUtils.triangulateShape(arrow.map(p=>new Vector2(...p)),[]))
  m.tri(face[a],face[b],face[c])
 arrow.forEach((a,i)=>{
  const b=arrow[(i+1)%arrow.length]
  m.quad(at(a,.101),at(b,.101),at(b,.106),at(a,.106),0xd8dedb)
 })
}

// A segmented stone edging. The rounded ends follow the same inset and
// chamfer as the long sides, with recessed, shaded joints between stones.
function edging(f:Form){
 const rng=random(593508),soil=f.vertex([0,.111,-run*.5],0x473b28)
 type Section=(r:number,y:number)=>V
 function band(a:Section,b:Section,join:boolean){
  const c=join?0x626054:0xb1ad9e,g=.88+rng()*.17,h=join?.132:.146
  f.quad(a(.704,-.025),a(.704,h-.016),b(.704,h-.016),b(.704,-.025),c,.82*g)
  f.quad(a(.704,h-.016),a(.688,h),b(.688,h),b(.704,h-.016),c,1.11*g)
  f.quad(a(.688,h),a(.591,h),b(.591,h),b(.688,h),c,g)
  f.quad(a(.591,h),a(.588,.102),b(.588,.102),b(.591,h),c,.62*g)
  f.tri(soil,f.vertex(b(.589,.111),0x56482e),f.vertex(a(.589,.111),0x56482e))
 }
 for(const s of [1,-1]){
  const arc=(t:number):Section=>(r,y)=>[s*r*Math.cos(t),y,(s>0?0:-run)+s*r*Math.sin(t)]
  for(let i=0;i<16;i++){
   const t=i*tau/32,u=(i+1)*tau/32
   if(i%4===0)band(arc(t),arc(t+.016),true)
   band(arc(t+(i%4===0?.016:0)),arc(u),false)
  }
  const edge=(t:number):Section=>(r,y)=>[-s*r,y,(s>0?0:-run)-s*t]
  for(let i=0;i<14;i++){
   const t=i*run/14
   band(edge(t),edge(t+.011),true)
   band(edge(t+.011),edge((i+1)*run/14),false)
  }
 }
}

function planting(f:Form,stone:Form){
 const rng=random(1300555545)
 const clipped:Point[]=[[-.97,.33],[-.46,.88],[.21,1],[.72,.86],[.96,.49]]
 function shrub(x:number,y:number,z:number,rx:number,h:number,rz:number,dark:boolean){
  const n=dark?12:10,phase=tau*rng()
  const green=dark?0x42603a:0x9fae47
  const tips=dark?[0x4a6f45,0x5c7d49,0x697f43]:[0xcadb60,0xb7c455,0x89aa49]
  const bottom=f.vertex([x,y-h,z],green,.36),top=f.vertex([x,y+h,z],green,1.04)
  let row:number[]=[]
  for(let j=0;j<clipped.length;j++){
   const [level,radius]=clipped[j],last=row
   row=[]
   for(let i=0;i<n;i++){
    const a=phase+tau*(i+.16*(j%2))/n,r=radius*(.95+.10*rng())
    const px=x+rx*r*Math.cos(a),py=y+h*(level+.067*(rng()-.5)),pz=z+rz*r*Math.sin(a)
    const gain=(.68+.36*level)*(.81+.31*rng())
    row.push(f.vertex([px,py,pz],green,gain))
    if(!j)continue
    // Folded leaf pairs break up each trimmed surface, lit on both sides.
    for(const s of rng()<.43?[-1,1]:[1]){
     const t=a+s*(.38+.71*rng()),len=.043+.046*rng()
     const dx=len*Math.cos(t),dz=len*Math.sin(t),dy=.012+.04*rng()
     const c=tips[Math.floor(rng()*tips.length)],v=gain*(.83+.45*rng())
     const a0=f.vertex([px,py,pz],c,v*.73)
     const b=f.vertex([px+dx*.4+dz*.29,py+dy*.4-.012,pz+dz*.4-dx*.29],c,v)
     const d=f.vertex([px+dx*.4-dz*.29,py+dy*.4-.012,pz+dz*.4+dx*.29],c,v*.89)
     const end=f.vertex([px+dx,py+dy,pz+dz],c,v*1.15)
     f.tri(a0,end,b);f.tri(a0,d,end)
    }
   }
   for(let i=0;i<n;i++){
    const k=(i+1)%n
    if(!j)f.tri(bottom,row[i],row[k])
    else{f.tri(last[i],row[i],row[k]);f.tri(last[i],row[k],last[k])}
    if(j===clipped.length-1)f.tri(top,row[k],row[i])
   }
  }
 }
 // The colours and profile are estimates. Do not infer surveyed plant
 // counts or individual crown positions from the traffic camera.
 for(let i=0;i<=25;i++){
  const d=i*run/25
  const offset=(rng()-.5)*.048,level=-d-.215*(1-d/run)
  for(const s of [-1,1])stone.pipe([offset,.094,level],[offset+s*.223,.219,level+s*.053],.022,.011,0x654b32,6,false)
  shrub(offset,.25+.022*rng(),level,.52,(i===0?.109:.164)+.018*rng(),.43,false)
 }
 for(const d of crowns){
  const x=(rng()-.5)*.145
  stone.pipe([x,.099,-d],[x,.679,-d],.048,.028,0x58432d,7,false,.06)
  shrub(x,.561+.045*rng(),-d,.392+.047*rng(),.285+.053*rng(),.545+.044*rng(),true)
 }
}
const crowns=[1.68,2.47,4.29,5.03,6.96,7.75,9.56,10.33,12.01]

export function createSunIsland(parks:readonly {id:number;points:Point[]}[]):{root:Group;obstacles:Obstacle[]}|undefined{
 const p=parks.find(p=>p.id===1300555545)
 if(!p||p.points.length!==19||tip.some(([x,z],i)=>p.points[i+5][0]!==x||p.points[i+5][1]!==z))return
 const root=new Group(),obstacles:Obstacle[]=[],[x,z]=anchor,s=Math.sin(yaw),c=Math.cos(yaw)
 root.name='Sun Yat-Sen · median nose'
 root.position.set(x,0,z);root.rotation.y=yaw
 const hardware=new Form(),stone=new Form(),plants=new Form()
 marker(hardware,stone);edging(stone);planting(plants,stone)
 function mesh(form:Form,name:string,roughness:number,metalness:number){
  const m=new Mesh(form.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
  m.name=name;m.castShadow=m.receiveShadow=true;root.add(m)
 }
 mesh(hardware,'Median · keep left',.39,.31)
 mesh(stone,'Median · granite',.85,.025)
 mesh(plants,'Median · hedge',.89,0)
 function box(v:number,width:number,depth:number,height:number,base=0){
  obstacles.push({x:x+v*s,z:z+v*c,yaw,width,depth,height,base})
 }
 box(-run/2,1.392,run,.4)
 for(const side of [-1,1]){
  const end=side===1?0:-run
  box(end+side*.198,1.17,.396,.35)
  box(end+side*.515,.62,.238,.155)
 }
 box(.07,.6,.094,.60,.38)
 for(const d of crowns)box(-d,.78,.91,.474,.4)
 return {root,obstacles}
}
