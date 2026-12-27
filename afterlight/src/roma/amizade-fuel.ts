/** Avenida da Amizade and Rua de Xangai. Source map © OpenStreetMap contributors,
 * ODbL 1.0. The mapped feature is a fuel parcel, not the roof or a solid block.
 * See design/roma/amizade-fuel.md for evidence and estimated setbacks. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {freeGroup} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Scenery} from '../world/district.ts'
import {contains} from '../world/index.ts'
import {ribbonData,type RoadKernel} from '../world/street.ts'
import type {Point,Road} from '../world/types.ts'
import {gardenArm} from './arts-crossings.ts'
import {Form,random,type V} from './furnish-form.ts'
import {groundRange} from './ground-range.ts'

const parcel:Point[]=[[-415.2,-316.08],[-398.22,-316.37],[-397.89,-301.12],[-414.87,-300.83]]
const west:Point[]=[[-424.29,-316.89],[-424.55,-300.99],[-458.9,-301.7],[-458.62,-317.61]]
const east:Point[]=[[-393.52,-317],[-359.2,-317.56],[-358.89,-302.6],[-393.23,-302.04]]
const lane:Point[]=[[-345.51,-320.21],[-383.62,-320.21],[-430.01,-320.22],[-462.87,-320.22]]
const node=[3811251262,3811251274,9502891194,3811251261]
const x0=-406.56,z0=-309.6,yaw=Math.atan2(.29,16.98),co=Math.cos(yaw),si=Math.sin(yaw)
const same=(a:Point[],b:Point[])=>a.length===b.length&&a.every(([x,z],i)=>x===b[i][0]&&z===b[i][1])
function displaced(points:Point[],margin=0,loop=false){
 // An added road or building can traverse the forecourt with both ends outside.
 if(loop&&contains(x0,z0,points))return true
 for(let i=loop?0:1;i<points.length;i++){
  const [x,z]=points[i?i-1:points.length-1],[u,v]=points[i]
  if(Math.max(x,u)+margin>=-415.2&&Math.min(x,u)-margin<=-397.89&&
     Math.max(z,v)+margin>=-316.37&&Math.min(z,v)-margin<=-300.83)return true
 }
 return false
}
function ribbonFits(kernel:RoadKernel,r:Road,data:Scenery,back:boolean){
 const p=ribbonData(kernel,r,data.altitude,-r.width/2,r.width/2)
 if(p.length!==7*r.nodes.length)return false
 // Both one-way ribbons run in opposite directions. The first vertex of
 // every pair is the edge facing the plot. The diagonal edges stay outside
 // because the entire pair at every station is behind the separating line.
 for(let i=0;i<p.length;i+=7){
  if(!Number.isFinite(p[i]+p[i+2]+p[i+3]+p[i+5])||p[i+1]!==0||p[i+4]!==0)return false
  if(back?Math.max(p[i+2],p[i+5])> -317:Math.min(p[i+2],p[i+5])< -303)return false
 }
 return true
}
function aligned(data:Scenery,kernel:RoadKernel){
 if(!data.ground)return false
 const {land,water,parks,paths}=data.ground,soil=land.find(p=>p.id===1)
 if(!soil||parcel.some(p=>!contains(...p,soil.points)))return false
 let a=0,b=0,left=0,right=0
 for(const r of data.roads){
  if(r.id===819061603){
    if(a++||!gardenArm(r,data.altitude)||r.width!==13.25||!ribbonFits(kernel,r,data,false))return false
  }else if(r.id===377732399){
    if(b++||!r.oneway||r.layer||r.tunnel||r.bridge||r.kind!=='residential'||r.width!==6.2||
      !same(r.points,lane)||r.nodes.length!==4||r.nodes.some((id,i)=>id!==node[i]||data.altitude.get(id)!==0)||
      !ribbonFits(kernel,r,data,true))return false
  }else if(!r.layer&&!r.tunnel&&!r.bridge&&displaced(r.points,r.width/2))return false
 }
 for(const p of data.buildings){
  if(p.id===205784482){if(left++||p.base!==0||!same(p.points,west))return false}
  else if(p.id===377732398){if(right++||p.base!==0||!same(p.points,east))return false}
  else if(p.id===572077909||displaced(p.points,0,true))return false
 }
 return !!(a&&b&&left&&right)&&!paths.some(r=>!r.layer&&!r.bridge&&!r.tunnel&&displaced(r.points,r.width/2))&&
   !parks.some(p=>displaced(p.points,0,true))&&!water.some(p=>displaced(p.points,0,true))
}

const ivory=0xf4f1e7,steel=0x939b9b,shade=0x41464a,soot=0x272e37,red=0xc92135
const blue=0x1d4474,lit=0xffeed8
type Work={roof:Form;island:Form;rooms:Form;detail:Form;light:Form;trim:Form;colliders:Obstacle[]}
function obstacle(k:Work,x:number,z:number,width:number,depth:number,base:number,top:number){
 k.colliders.push({x:x0+x*co+z*si,z:z0-x*si+z*co,width,depth,base,height:top-base,yaw})
}

function canopy(k:Work){
 const {roof,detail,light,trim}=k
 // The fascia projects proud of each cream corner, with no lettering.
 roof.casting(0,-.82,[[5.29,15.29,10.07,.108],[5.41,15.55,10.34,.14],
   [6.31,15.55,10.34,.14],[6.39,15.49,10.32,.119]],ivory)
 roof.block(0,6.395,-.82,15.18,.01,10.02,0x989a96)
 obstacle(k,0,-.82,15.56,10.36,5.28,6.4)
 for(const side of [-1,1]){
  roof.block(0,5.945,-.82+side*5.19,11.32,.61,.1,red)
  roof.block(side*7.795,5.945,-.82,.094,.61,6.63,red)
  trim.block(0,5.618,-.82+side*5.181,11.38,.044,.052,0x953140)
  trim.block(side*7.784,5.618,-.82,.043,.044,6.71,0x953140)
  trim.block(0,5.447,-.82+side*5.18,15.19,.047,.033,0xc8c7c2)
  for(const end of [-1,1]){
   trim.block(side*6.616,5.945,-.82+end*5.175,1.846,.882,.043,0xedece6)
   trim.block(side*7.778,5.945,-.82+end*4.217,.033,.882,1.644,0xf4f2eb)
  }
 }
 for(let i=-10;i<=10;i++)detail.block(i*.718,5.286,-.82,.016,.012,9.97,0xb0b0a8)
 for(const z of [-3.52,.29,3.17]){
   trim.block(0,5.256,z,15.18,.074,.11,0xd3d1c8)
   for(const x of [-6.11,-3.52,0,3.52,6.11]){
    trim.casting(x,z,[[5.176,.561,.428,.042],[5.265,.632,.5,.059]],0xb8bab5)
    light.block(x,5.163,z,.464,.032,.344,lit)
   }
 }
 const d=.29
 for(const x of [-1.273,1.273]){
   roof.block(x,2.691,d,.449,5.206,.423,ivory)
   roof.block(x,5.118,d,.433,.343,.414,0xdedfd6,.914,.933)
   trim.block(x,.586,d,.47,.852,.448,0x838783)
   trim.block(x,1.04,d,.478,.088,.452,0xd0c9b6)
   for(const side of [-1,1])detail.block(x,3.038,d+side*.217,.025,3.77,.018,0xbdb7ac)
   obstacle(k,x,d,.48,.46,.12,5.3)
 }
}

function pumps(k:Work){
 const {island,detail,trim,light}=k,d=.29
 island.casting(0,d,[[-.015,8.14,1.57,.60],[.133,8.08,1.53,.59],[.173,7.98,1.45,.56]],0xa7a49a)
 obstacle(k,0,d,8.12,1.54,-.012,.177)
 for(const end of [-1,1]){
  const s=end*3.75
  trim.column(s,d,[[.169,.151],[.219,.152],[.247,.081],[.892,.081],[.945,.055]],0xdaaa37,8)
  for(const y of [.58,.75])detail.pipe([s,y,d],[s,y+.073,d],.085,.085,soot,8)
  obstacle(k,s,d,.189,.189,.169,.95)
 }
 for(const x of [-2.55,0,2.55]){
  island.block(x,.27,d,1.226,.207,.835,soot)
  island.casting(x,d,[[.37,1.17,.73,.087],[.877,1.17,.73,.087],[1.015,1.027,.646,.074],
     [1.769,1.027,.646,.074],[1.851,1.115,.717,.089]],blue)
  island.block(x,1.932,d,1.265,.165,.792,ivory)
  island.block(x,2.452,d,1.646,.377,.665,red)
  obstacle(k,x,d,1.3,.875,.174,2.655)
  // Continuous, flexible dark hoses on the two opposing faces of each cabinet.
  for(const s of [-1,1]){
   island.block(x+.517*s,2.16,d,.071,.553,.062,steel)
   trim.block(x,1.434,d+s*.337,.847,.545,.04,0xcbd0ce)
   trim.block(x,1.51,d+s*.364,.676,.319,.042,soot)
   light.block(x-.056*s,1.535,d+s*.388,.389,.112,.019,0xc3e6db)
   trim.block(x,.845,d+s*.38,.895,.076,.034,0x94b8cc)
   detail.block(x,1.194,d+s*.368,.256,.045,.017,shade)
   const border=d+s*.404
   for(const p of [-1,1]){
    const q=s*p,r=x+.462*q,tone=p===1?0x4b9469:0xe5b148
    trim.block(r,1.247,border,.112,.378,.085,soot)
    const start:V=[r,1.412,d+s*.465],end:V=[r+.042*q,1.237,d+s*.537]
    detail.pipe(start,end,.045,.04,tone,7)
    detail.pipe(start,[r-.089*q,1.504,d+s*.428],.023,.018,steel,6)
    const bend:V=[r+.071*q,1.032,d+s*.565],anchor:V=[r+.174*q,1.861,d+s*.394]
    detail.pipe(end,bend,.03,.026,soot,6)
    const points:V[]=[bend]
    for(let i=1;i<11;i++){
     const t=i/11,m=1-t
     points.push([r+q*(.071*m+.174*t+.191*Math.sin(t*Math.PI)),1.032*m+t*1.861-.909*Math.sin(Math.PI*t),
       d+s*(.565*m+.394*t+.061*Math.sin(t*Math.PI))])
    }
    points.push(anchor)
    detail.line(points,.025,0x1f2124,6)
   }
   for(let i=0;i<3;i++)detail.block(x+(.224+.048*i)*s,1.512,border-.011*s,.026,.053,.022,i===2?0x4d8258:0xdcaa58)
  }
 }
}

function stalls(k:Work){
 const {rooms,detail,light,trim}=k
 // The small shop and separate equipment enclosure are closed to the player.
 for(const [x,w,entry] of [[-4.34,6.24,1],[6.05,2.89,0]]){
  const front=-4.12,back=-6.04,z=(back+front)/2,depth=front-back
  rooms.block(x,1.542,z,w,3.112,depth,entry?0xbeafa0:0xc5c1b9)
  rooms.block(x,2.963,z,w+.18,.49,depth+.2,ivory)
  rooms.block(x,.123,z,w+.08,.265,depth+.091,shade)
  trim.block(x,2.69,front+.061,w+.07,.069,.135,soot)
  obstacle(k,x,z,w+.17,depth+.21,-.018,3.212)
  if(entry){
   const pitch=(w-.39)/5
   for(let i=-2;i<=2;i++){
     const r=x+i*pitch,h=i===1?.026:.361
     rooms.block(r,(2.6+h)/2,front+.021,pitch-.071,2.6-h,.065,0x325063)
     trim.block(r,2.16,front+.066,pitch,.052,.035,steel)
     trim.block(r+pitch*.5,1.331,front+.066,.063,2.631,.037,shade)
     light.block(r,2.482,front+.059,pitch-.142,.048,.026,0xe4cc99)
     if(i===1){
      trim.pipe([r-.364,.94,front+.101],[r-.364,1.42,front+.101],.024,.024,steel,7)
      detail.block(r,.043,front+.098,pitch,.105,.136,0xafaaa2)
     }else for(let j=0;j<3;j++)detail.block(r,1.814+j*.055,front+.058,pitch-.124,.018,.009,0xb1bfc5)
   }
  }else{
   rooms.block(x-.308,1.231,front+.032,1.596,2.178,.1,0x878d8e)
   for(let j=0;j<14;j++)detail.block(x-.308,.341+j*.135,front+.092,1.465,.074,.041,0x53595b)
   trim.block(x+.851,1.511,front+.049,.506,.818,.137,0xddd6c9)
   for(const dx of [-.07,.07])detail.pipe([x+.844+dx,.103,front+.061],[x+.844+dx,1.21,front+.061],.027,.027,steel,5)
  }
  // The lane behind the parcel sees the backs and service doors.
  trim.block(x,1.231,back-.024,1.063,2.278,.072,0x716f67)
  for(let j=0;j<9;j++)detail.block(x,1.497+j*.078,back-.069,.91,.057,.026,shade)
  for(const side of [-1,1])trim.pipe([x+side*(w/2-.137),.122,back-.037],[x+side*(w/2-.137),2.807,back-.037],.042,.042,0x939899,6)
 }
 // Poured concrete panels. Thin joints meet the existing pavement without
 // implying a new driveway or painting markings over the public carriageway.
 const rng=random(572077909)
 rooms.block(0,-.013,-.555,16.24,.01,11.41,0x6b706e)
 for(let i=0;i<8;i++)for(let j=0;j<6;j++){
  const x=-8.12+i*2.03+.012,z=-6.26+j*1.9+.012
  rooms.quad([x,-.007,z],[x,-.007,z+1.871],[x+2.001,-.007,z+1.871],[x+2.001,-.007,z],0xa39f96,.935+rng()*.082)
 }
 for(const side of [-1,1]){
  trim.block(7.873*side,-.005,-.526,.176,.007,10.97,0x494947)
  for(let j=0;j<56;j++)detail.block(7.873*side,-.002,-5.9+j*.193,.167,.006,.049,0x777872)
 }
}

export function createAmizadeFuel(data:Scenery,kernel:RoadKernel){
 const root=new Group(),colliders:Obstacle[]=[]
 root.name='Amizade · fuel forecourt'
 let closed=false
 const dispose=()=>{if(!closed){closed=true;freeGroup(root)}}
 if(!aligned(data,kernel))return Object.assign(root,{sourceParcel:undefined,colliders,dispose,update(_p:Vector3,_night:number,_wet:number){}})
 const k:Work={roof:new Form(),rooms:new Form(),island:new Form(),detail:new Form(),light:new Form(),trim:new Form(),colliders}
 canopy(k);stalls(k);pumps(k)
 function batch(form:Form,name:string,roughness:number,metalness:number,cast=false){
   const geom=form.geometry().rotateY(yaw).translate(x0,0,z0)
   const material=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness})
   const m=new Mesh(geom,material)
   m.name='Amizade · '+name;m.castShadow=cast;m.receiveShadow=true
   root.add(m)
   return m
 }
 const roof=batch(k.roof,'service canopy',.48,.12,true)
 const rooms=batch(k.rooms,'service bays',.77,.033,true)
 const island=batch(k.island,'filling island',.52,.18,true)
 const lamps=batch(k.light,'canopy lamps',.28,.06)
 const trim=batch(k.trim,'window frames and edging',.43,.33)
 const detail=batch(k.detail,'hoses and grilles',.63,.079)
 lamps.material.emissive.setHex(0xffdfaa)
 const mid=groundRange(167,259,trim,lamps),close=groundRange(57,106,detail)
 function update(p:Vector3,night:number,wet:number){
   if(closed)return
   const d=Math.hypot(p.x-x0,p.z-z0)
   mid(d);close(d)
   lamps.material.emissiveIntensity=night*2.14
   roof.material.roughness=.48-.22*wet
   rooms.material.roughness=.77-.33*wet
   island.material.roughness=.52-.14*wet
   trim.material.roughness=.43-.18*wet
 }
 const sourceParcel={id:572077909,points:parcel.map(([x,z]):Point=>[x,z])}
 return Object.assign(root,{sourceParcel,colliders,update,dispose})
}
