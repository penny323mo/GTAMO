/** 葡京酒店 · Hotel Lisboa, Praça de Ferreira do Amaral, 1–5.
 * Projected plans © OpenStreetMap contributors, ODbL 1.0.
 * The two round roofs are on different axes. See design/roma/lisboa-hotel.md. */
import {DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import {dress,plantingMap} from './lisboa-leaves.ts'
import {EnamelTrim,HotelGlass,enamel} from './lisboa-enamel.ts'
import {arrival} from './lisboa-arrival.ts'
import {birdcageCrown} from './lisboa-crown.ts'
import {Form,tau,type V} from './furnish-form.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'

const {sin,cos,PI,hypot}=Math
const centre:Point=[-787.44,-332.09]
const hall:Point=[-788.32,-378.57]
const body=0xb17637,honey=0xcf9047,cream=0xefe7d5,silver=0xb4b6b2,dusk=0x5c4c44
const gold=0xc39245,glaze=0x668188,shadow=0x3c4248,tea=0x5c4c41
const wings:Record<number,[number|null,string,Point[]]>={
  807699986:[37.4,'yes',[
    [-808.02,-368.98],[-810.11,-375.92],[-809.82,-383.16],[-807.2,-389.82],[-802.56,-395.29],
    [-796.39,-398.95],[-789.35,-400.42],[-782.21,-399.54],[-775.72,-396.42],[-770.58,-391.39],
    [-767.35,-384.96],[-766.37,-377.86],[-767.75,-370.83],[-771.35,-364.63],[-776.82,-359.89],
    [-783.57,-357.2],[-790.83,-356.85],[-797.82,-358.89],[-803.77,-363.08],
  ]],
  807699987:[37.3,'retail',[
    [-764.82,-337.63],[-711.64,-341.9],[-695.26,-363.67],[-702.56,-405.9],[-689.52,-419.48],
    [-678.67,-354.61],[-702.7,-323.54],[-759.25,-315.48],[-768.64,-317.26],
  ]],
  807699988:[76.8,'apartments',[
    [-771.59,-411.54],[-767.54,-393.58],[-757.78,-395.72],[-750.42,-363.08],[-731.53,-367.23],
    [-737.85,-395.26],[-733.82,-396.15],[-738.91,-418.72],
  ]],
  823044818:[null,'roof',[
    [-807.78,-333.15],[-807.79,-328.57],[-806.64,-324.12],[-804.56,-320.31],[-801.64,-317.09],
    [-798.03,-314.64],[-799.49,-311.35],[-801.37,-307.1],[-807.36,-311.45],[-810.84,-314.64],
    [-812.97,-317.88],[-815.57,-322.5],[-815.92,-327.53],[-814.89,-333.35],[-811.04,-333.15],
  ]],
  823044821:[null,'roof',[
    [-697.55,-327.38],[-693.47,-326.21],[-689.56,-322.99],[-688.49,-318.25],[-689.45,-314.04],
    [-691.85,-309.97],[-693.81,-307.35],[-695.87,-305.96],[-700.1,-304.71],[-702.97,-304.99],
    [-706.15,-305.98],[-707.13,-306.47],[-710.75,-308.28],[-712.71,-311.16],[-713.63,-314.05],
    [-714.24,-316.23],[-713.63,-317.97],[-710.75,-319.54],[-702.18,-321.39],
  ]],
}
const routes:Record<number,[number,number,Point[]]>={
  751584968:[3.8,0,[
    [-839.24,-389.52],[-833.88,-368.46],[-831.39,-358.67],[-829.51,-354.56],[-826.4,-351.28],
    [-822.39,-349.17],[-817.19,-346.41],[-813.58,-343.68],[-811.06,-339.93],[-810.52,-336.58],
    [-811.04,-333.15],
  ]],
  823044820:[3.8,0,[
    [-811.04,-333.15],[-811.62,-329.35],[-811.03,-325.09],[-809.86,-322.36],[-806.84,-317.54],
    [-804.43,-315.11],[-799.49,-311.35],
  ]],
  823044822:[3.8,-2,[
    [-667.61,-338.01],[-689.85,-335.08],[-692.02,-334.66],[-694.15,-334.05],[-696.21,-333.26],
    [-698.19,-332.3],[-700.1,-331.17],[-701.89,-329.89],[-703.55,-328.45],[-705.1,-326.86],
    [-706.5,-325.16],[-707.73,-323.35],[-708.81,-321.43],[-709.72,-319.42],[-710.45,-317.34],
    [-711.0,-315.21],[-711.36,-313.04],[-711.53,-310.83],[-711.35,-288.49],
  ]],
  751610344:[2.4,0,[
    [-831.39,-358.67],[-826.11,-359.03],[-820.88,-358.12],[-814.49,-355.66],[-809.16,-352.24],
    [-804.64,-347.63],[-800.47,-342.71],
  ]],
}
// Relation 13857747, outer ways 192182406, 1035510714 and 1035510715.
const podium:Point[]=[
  [-775.59,-420.55],[-779.71,-419.99],[-785.99,-418.37],[-797.81,-416.33],[-814.9,-413.08],
  [-818.45,-411.05],[-820.87,-407.97],[-822.77,-404.49],[-823.89,-399.41],[-828.15,-356.04],
  [-819.47,-352.52],[-811.95,-346.33],[-806.75,-339.07],[-807.78,-333.15],[-807.79,-328.57],
  [-806.64,-324.12],[-805.29,-321.65],[-804.56,-320.31],[-801.64,-317.09],[-798.03,-314.64],
  [-793.99,-313.12],[-788.26,-311.71],[-783.65,-311.43],[-778.95,-312.09],[-771.66,-313.58],
  [-761.19,-304.15],[-760.69,-296.2],[-718.57,-297.42],[-716.29,-297.81],[-715.92,-299.39],
  [-717.25,-301.61],[-718.64,-303.94],[-720.38,-306.44],[-720.87,-310.15],[-719.56,-313.34],
  [-716.52,-316.39],[-713.63,-317.97],[-710.75,-319.54],[-702.18,-321.39],[-697.55,-327.38],
  [-676.97,-353.98],[-677.54,-360.46],[-681.02,-369.19],[-682.61,-376.45],[-683.0,-380.29],
  [-687.02,-419.79],[-690.41,-422.49],[-694.53,-421.39],[-693.19,-422.85],[-692.41,-424.68],
  [-692.28,-426.45],[-692.7,-428.19],[-693.63,-429.71],[-694.99,-430.88],[-696.63,-431.59],
  [-698.42,-431.76],[-739.12,-423.26],[-743.26,-422.39],[-754.67,-421.74],[-761.35,-421.36],
  [-765.23,-421.15],[-771.24,-420.8],
]
// Set back at pavement level under the arcades and the two porte-cochères.
const lower:Point[]=[
  [-775.59,-419.25],[-793,-416.1],[-812,-412],[-817,-409],[-822.3,-402],
  [-825.4,-362.25],[-820.45,-361.15],[-813.3,-358.6],[-806.9,-354.7],[-802.5,-350],
  [-797,-343.3],[-801.4,-339.7],[-804.6,-333],[-804.5,-328.5],[-802.5,-323.7],
  [-798.1,-318.64],[-792.73,-315.7],[-784.4,-314.6],[-771,-315.25],[-758.9,-306.8],
  [-757.2,-298.4],[-719.57,-299.45],[-722.45,-307.9],[-722.4,-317.65],[-715,-331],
  [-705,-337],[-694,-340],[-690,-340],[-679,-354],[-679.5,-361],
  [-683,-370],[-687.95,-418.5],[-695.5,-419.75],[-695.25,-426],[-698.52,-429.9],
  [-739.3,-422],[-747,-420.8],
]

const matches=(p:Point[],q:Point[])=>p.length===q.length&&p.every(([x,z],i)=>x===q[i][0]&&z===q[i][1])
function complete(data:Scenery){
  if(!data.ground)return false
  const found=new Set<number>()
  for(const b of data.buildings){
    const entry=wings[b.id]
    if(!entry)continue
    const [height,kind,points]=entry
    if(b.kind!==kind||b.height!==height||b.heightSource!==(height===null?'unknown':'height')||
      b.levels!==null||b.base!==0||!matches(b.points,points))return false
    found.add(b.id)
  }
  if(found.size!==Object.keys(wings).length)return false
  found.clear()
  for(const list of [data.roads,data.ground.paths])for(const way of list){
    const expected=routes[way.id]
    if(!expected)continue
    const [width,layer,points]=expected
    if(way.width!==width||way.layer!==layer||way.bridge||way.tunnel||
      way.kind!==(way.id===751610344?'footway':'service')||!matches(way.points,points))return false
    found.add(way.id)
  }
  return found.size===Object.keys(routes).length
}

type Layers={stone:Form;glass:HotelGlass;lights:Form;trim:Form;metal:EnamelTrim;detail:Form;shop:HotelGlass}
const around=([x,z]:Point,a:number,y:number,r:number):V=>[x+r*cos(a),y,z+r*sin(a)]
const along=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
function cap(f:Form,p:Point[],h:number,tint:number,up=true){
  const vertices=p.map(([x,z])=>f.vertex([x,h,z],tint))
  for(const [u,v,w] of ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[])){
    f.tri(vertices[u],vertices[up?w:v],vertices[up?v:w])
  }
}

function edge([x,z]:Point,[xx,zz]:Point,side=1){
  const length=hypot(xx-x,zz-z),u=(xx-x)/length,v=(zz-z)/length
  const at=(t:number,h:number,out=0):V=>[x+u*t-v*out*side,h,z+v*t+u*out*side]
  const face=(f:Form,a:number,b:number,l:number,h:number,out:number,tint:number,gain=1)=>{
    f.quad(at(a,l,out),at(b,l,out),at(b,h,out),at(a,h,out),tint,gain)
  }
  const strip=(f:Form,a:number,b:number,l:number,h:number,out:number,start:number,tint:number,reveal=.78)=>{
    const ring=(d:number)=>[at(a,l,d),at(b,l,d),at(b,h,d),at(a,h,d)]
    const p=ring(out),q=ring(start)
    f.quad(p[0],p[1],p[2],p[3],tint)
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      f.quad(q[k],q[j],p[j],p[k],tint,k===0?.54:k===2?1.05:reveal)
    }
  }
  return {length,at,face,strip,yaw:-Math.atan2(v,u)}
}

// The swept frontage shelters a footpath. The eastern service road is tagged
// layer -2 but has no tunnel flag. Its simulated deck is still at street level.
function lobby(q:Layers,boxes:Obstacle[]){
  for(let i=0;i<lower.length;i++){
    const {at,face,strip,length:w,yaw}=edge(lower[i],lower[(i+1)%lower.length])
    const [x,,z]=at(w/2,0,.005)
    boxes.push({x,z,width:w+.075,depth:.38,height:6.72,yaw})
    face(q.glass,0,w,-.1,6.55,0,i<=5||i>28?0x51493b:0x304249)
    face(q.stone,0,w,.04,.4,.06,dusk)
    strip(q.trim,0,w,4.87,6.45,.11,0,i>23?0xb79467:0xd5bc89)
    const n=Math.ceil(w/3.1),pitch=w/n
    for(let j=0;j<n;j++){
      const a=j*pitch,b=(j+1)*pitch
      strip(q.metal,a,a+.16,.16,5,.16,.01,gold)
      strip(q.detail,a+.16,b,3.71,3.82,.093,.02,silver)
      const t=a+pitch*.52
      face(q.shop,a+.22,b-.07,.42,3.69,.023,(i+j)%3?0x526268:0x787060)
      strip(q.detail,t-.049,t+.049,.42,3.7,.095,.025,tea)
      for(const m of [-1,1])q.detail.pipe(at(t+m*.145,.89,.13),at(t+m*.145,1.85,.13),.033,.033,gold,5,false)
      if(i>4&&i<24)face(q.lights,a+.19,b-.13,4.55,4.73,.125,0xffc279)
      if(j%3!==0)face(q.lights,a+.24,b-.14,3.85,4.34,.104,0xe4a96c)
    }
  }
  cap(q.stone,podium,6.51,0x8b7254,false)
  // Low ochre band below the curved tower, recessed walls below the ribs.
  for(let j=12;j<24;j++){
    const f=edge(podium[j],podium[j+1])
    f.face(q.stone,0,f.length,6.5,9.86,0,body)
    f.strip(q.trim,0,f.length,9.35,9.82,.27,0,cream)
    // Short paired windows continue below the drum along the original
    // polygon, including the two unusually narrow corner segments.
    const bays=Math.max(1,Math.round(f.length/1.54)),pitch=f.length/bays
    for(let k=0;k<bays;k++){
      const mid=(k+.5)*pitch,w=Math.min(.52,pitch*.32),a=mid-w,b=mid+w
      f.face(q.glass,a,b,7.55,9.05,.05,(j+k)%4?0x28313d:0x535a60)
      f.face(q.trim,mid-.052,mid+.052,7.56,9.03,.119,0xe7e3da)
      f.face(q.detail,a,b,8.74,8.815,.115,0xcac7bd)
      for(const s of [a,b]){
        f.face(q.detail,s-.051,s+.051,7.52,9.05,.162,0xd9d7cd)
        q.detail.quad(f.at(s,7.55,.05),f.at(s,9.05,.05),f.at(s,9.05,.16),f.at(s,7.55,.16),0x685244)
      }
      for(const y of [7.54,9.06]){
        f.face(q.trim,a-.084,b+.084,y-.067,y+.067,.236,0xedeade)
        q.trim.quad(f.at(a-.084,y-.067,.236),f.at(b+.084,y-.067,.236),
          f.at(b+.084,y-.067,0),f.at(a-.084,y-.067,0),0x736254)
      }
    }
  }
  cap(q.stone,podium,9.83,0x918678)
}

function base(q:Layers){
  // A lower terrace wraps the glazed approach. The embossed drum rises
  // through the recess, while the rear of the podium keeps its 27.8 m cap.
  const ring:Point[]=[...podium.slice(0,13),[-797,-342],[-778,-342],...podium.slice(24)]
  cap(q.stone,ring,15.21,0xa59f91)
  const court:Point[]=[[-817.42,-406.56],[-824.19,-365.52],[-808.65,-360.67],[-798.61,-358.71],
    [-767.62,-361.9],[-708.3,-358.88],[-705.18,-402.62],[-715.19,-418.03],[-769.58,-412.67]]
  cap(q.stone,court,27.8,0xb5a38b)
  for(let i=0;i<court.length;i++){
    const f=edge(court[i],court[(i+1)%court.length])
    f.face(q.stone,0,f.length,15.18,27.8,0,body)
    f.face(q.glass,0,f.length,23.31,25.17,.079,0x4b585e)
    for(let b=.28;b<f.length;b+=3.17)f.strip(q.detail,b-.12,b+.12,16.18,26.71,.27,.01,cream)
    f.strip(q.trim,0,f.length,26.73,27.85,.31,0,cream)
  }
  // Continuous ochre block with white projecting fins on the southwest
  // corner. It stops short of the hall cornice and the outside stair tower.
  const west:Point[]=[podium[8],podium[9],podium[10],[-813.88,-349.06],[-807.9,-367.02],[-804.4,-393.3]]
  cap(q.stone,west,20.82,0xa39887)
  for(let i=0;i<west.length;i++){
    const f=edge(west[i],west[(i+1)%west.length])
    f.face(q.stone,0,f.length,15.21,20.82,0,body)
    f.face(q.stone,0,f.length,18.84,20.82,.081,0xb5915f)
    f.face(q.stone,0,f.length,20.69,20.87,.169,cream)
  }
  for(let i=0;i<ring.length;i++){
    const {length:w,face,strip}=edge(ring[i],ring[(i+1)%ring.length])
    const arrival=i===8||i===9,front=i>=10&&i<=15,level=arrival?20.82:15.21
    const lo=i>=12&&i<=14?9.8:6.5
    face(q.stone,0,w,lo,15.21,0,arrival?0xb47732:body)
    if(!arrival)face(q.stone,0,w,level-.41,level,.13,cream)
    strip(q.trim,0,w,lo,lo+.36,.22,.01,cream)
    if(w<2.4||i===13)continue
    const n=Math.max(1,Math.round(w/(arrival?1.85:2.67))),pitch=w/n
    for(let j=0;j<n;j++){
      const a=pitch*j
      if(!front||i===10||i===11)strip(q.trim,a+.015,a+.215,lo+.71,level-(arrival?2.49:.69),arrival?.48:.325,.01,cream)
      if(arrival)face(q.metal,a+.03,a+.18,18.85,20.73,.113,cream)
      for(const y of arrival?[7.46,11.61,15.78]:[8.43,11.82]){
        if(y<lo+.45)continue
        const l=a+pitch*.34,r=a+pitch*.86
        face(q.glass,l,r,y,y+2.14,.069,(i+j)%4?shadow:glaze)
        face(q.detail,l,r,y+1.64,y+1.716,.085,silver)
        face(q.detail,l-.052,l+.035,y,y+2.17,.082,cream)
        if((i+j+Math.round(y))%7===0)face(q.lights,l,r,y+1.7,y+2.07,.104,0xf6ba72)
      }
    }
  }
}

type DrumPoint=(i:number,h:number,r:number)=>V
/** The scroll sits clear of the cylinder. Its underside and short returns
 * are shaded warmer than the raised ceramic ridge at the centre. */
function scroll(q:Layers,p:DrumPoint,j:number,h:number){
  const profile=[[0,.38,1.04],[.27,.45,.94],[.52,.23,.63],[.76,.19,.48],[1,.36,.72]]
  for(const side of [-1,1])for(let i=1;i<profile.length;i++){
    const point=(k:number,y:number,d=0)=>p(j+.5+.35*side*profile[k][0],h+profile[k][y],20.49-d)
    const a=point(i-1,1),b=point(i,1),c=point(i,2),d=point(i-1,2)
    const e=point(i-1,1,1.88),f=point(i,1,1.88),g=point(i,2,1.88),l=point(i-1,2,1.88)
    q.metal.strip(a,b,c,d,0xf3f1ec,2)
    q.trim.quad(e,f,b,a,0x7a7065)
    q.detail.quad(d,c,g,l,0xd8d3c8)
    if(i===profile.length-1)q.detail.quad(b,f,g,c,0xb3a899)
  }
}

function casing(q:Layers,p:DrumPoint,j:number,lo:number,hi:number){
  for(const u of [.166,.334,.666,.834]){
    const out=u<.3||u>.7?19.81:19.53,r=j+u
    const rail=(d:number,h:number,v:number)=>p(r+d*.011,h,v)
    const a=rail(-1,lo,out),b=rail(1,lo,out),c=rail(1,hi,out),d=rail(-1,hi,out)
    q.trim.quad(a,b,c,d,0xefeee9)
    q.trim.quad(rail(-1,lo,18.48),a,d,rail(-1,hi,18.48),0x8f7a5c)
    q.trim.quad(b,rail(1,lo,18.48),rail(1,hi,18.48),c,0xc6b7a3)
  }
}

// Curved stone lips, recessed dark glazing, brass dividers and ceramic
// half-rings sit between the full-height white ribs on the hotel entrance.
function birdcage(q:Layers){
  const [x,z]=centre,lo=9.79,hi=39.76,count=16
  const a=(i:number)=>tau*i/count+.092
  const p=(i:number,h:number,r:number)=>around(centre,a(i),h,r)
  q.stone.column(x,z,[[lo,18.57],[hi,18.57],[hi+.24,19.02]],0x80491e,count*3)
  for(let j=0;j<count;j++){
    // A narrow centre blade lies between two deeper porcelain returns.
    // Exposed bronze in the channels gives the shaft a three-part profile.
    const f=edge([p(j-.5,0,18.51)[0],p(j-.5,0,18.51)[2]],
      [p(j+.5,0,18.51)[0],p(j+.5,0,18.51)[2]],-1)
    const mid=f.length/2,base=18.51*cos(PI/count)
    f.strip(q.stone,mid-.217,mid+.217,lo,hi+1.08,20.24-base,-.15,0xe4e5e4,.44)
    f.face(q.trim,mid-.97,mid+.97,lo,hi+.68,19.42-base,0x5a3322)
    for(const sign of [-1,1]){
      const c=mid+sign*.795
      f.strip(q.trim,c-.218,c+.218,lo+.04,hi+.51,20.43-base,.1,0xf0f1ee,.49)
      f.face(q.lights,c-.049,c+.049,lo+.24,hi+.1,20.46-base,0xffd49e)
    }
    scroll(q,p,j,hi);casing(q,p,j,lo,hi+.42)
    const band=(m:Form,r:number,l:number,h:number,tint:number)=>{
      m.quad(p(j+.236,l,r),p(j+.764,l,r),p(j+.764,h,r),p(j+.236,h,r),tint)
    }
    const row=(hi-lo)/10
    for(let k=0;k<10;k++){
      const l=lo+k*row,h=l+row
      const corner=(s:number,y:number)=>p(j+s,y,18.82)
      q.glass.room(corner(.213,l+.39),corner(.787,l+.39),corner(.787,h-.25),corner(.213,h-.25),j*5+k*3)
      for(const u of [.213,.787]){
        q.trim.quad(p(j+u,l,18.79),p(j+u,h,18.79),p(j+u,h,19.1),p(j+u,l,19.1),gold)
      }
      band(q.trim,19.03,h-.62,h-.5,0xe4dcca)
      // Twin balustrade bars and a standing window mullion inside each bay.
      for(const offset of [.53,1.07])band(q.detail,19.21,l+offset,l+offset+.064,0x463f36)
      q.detail.quad(p(j+.491,l+.43,18.86),p(j+.509,l+.43,18.86),p(j+.509,h-.32,18.86),p(j+.491,h-.32,18.86),silver)
      if((j*7+k*3)%11<3){
        const lamp=(s:number,y:number)=>p(j+s,y,18.91)
        q.lights.quad(lamp(.349,l+.74),lamp(.651,l+.74),lamp(.651,h-.73),lamp(.349,h-.73),
          (j+k)%3?0xd7975c:0xe7c594)
      }
      // Rounded projecting sill and the two C-shaped profiles beside it.
      for(let b=0;b<3;b++){
        const arc=(n:number,y:number)=>p(j+.213+.574*n/3,y,19.04+.96*sin(PI*n/3))
        q.trim.quad(arc(b,l+.14),arc(b+1,l+.14),arc(b+1,l+.39),arc(b,l+.39),cream)
        q.detail.quad(arc(b,l+.14),arc(b+1,l+.14),p(j+.213+.574*(b+1)/3,l+.14,18.5),p(j+.213+.574*b/3,l+.14,18.5),silver)
      }
      for(const m of [-1,1]){
        const bracket=(t:number,r:number)=>p(j+.5+m*(.334-.103*r*Math.sin(t)),l+.36+.694*r*cos(t),19.81)
        for(let b=0;b<6;b++){
          const t=PI*b/6,u=t+PI/6
          q.metal.strip(bracket(t,.70),bracket(u,.70),bracket(u,1),bracket(t,1),0xf1f1eb,m>0?0:1)
          if(b===2||b===3){
            const recess=(n:number)=>p(j+.5+m*(.334-.072*Math.sin(n)),l+.36+.486*cos(n),19.14)
            q.detail.quad(bracket(t,.70),bracket(u,.70),recess(u),recess(t),0x614328)
          }
        }
      }
    }
  }
  q.stone.column(x,z,[[hi-.14,18.86],[hi+.29,18.97],[hi+.84,19.29],[hi+1.35,19.51]],0x554a43,44)
  birdcageCrown(q,centre)
}

// A fluted, rolled eave supports a shallow, concave bell, not a cone.
function relief(q:Layers,origin:Point,floor:number,r:number,h:number,steps:number){
  const [x,z]=origin
  const cut:[number,number][]=[[0,1],[.12,.89],[.25,.52],[.38,.345],[.55,.245],[.84,.163],[1,.142]]
  q.stone.column(x,z,cut.map(([y,t])=>[floor+h*y,t*r]),0xb9b9ae,32)
  for(let j=0;j<steps;j++){
    const a=tau*j/steps
    const pt=(i:number,side:number,lip=0):V=>around(origin,a+side*tau/steps*.23,floor+h*cut[i][0]+(i===0?.83:.17)+lip,
      r*cut[i][1]+(i===0?1.07:.07))
    for(let i=0;i<cut.length-1;i++){
      const f=i===0?q.stone:q.trim
      f.quad(pt(i,-1),pt(i+1,-1),pt(i+1,1),pt(i,1),cream)
      if(i<2)q.metal.quad(pt(i,-1),pt(i+1,-1),pt(i+1,-1,-.32),pt(i,-1,-.32),silver)
      if(i===0||j%4===0)q.lights.quad(pt(i,-.15,.055),pt(i+1,-.15,.055),pt(i+1,.15,.055),pt(i,.15,.055),0xffe9bd)
    }
  }
}
function lantern(q:Layers,origin:Point,floor:number,size:number){
  const [x,z]=origin
  q.stone.column(x,z,[[floor-.04,size*.29],[floor+.23*size,size*.33],
    [floor+.49*size,size*.64],[floor+.62*size,size*.56],[floor+.71*size,size*.14]],gold,16)
  for(let i=0;i<16;i++){
    const theta=tau*i/16
    const u=around(origin,theta,floor+.37*size,.42*size)
    const v=around(origin,theta,floor+size*(i%2?.86:1),size*(i%2?.87:.67))
    q.metal.pipe(u,v,.064,.049,gold,4,false)
    q.stone.pipe([v[0],v[1]-.13,v[2]],[v[0],v[1]+.13,v[2]],.213,.19,gold,5,false)
    q.lights.pipe([v[0],v[1]-.051,v[2]],[v[0],v[1]+.101,v[2]],.224,.188,0xffbf49,5,false)
  }
}
function dome(q:Layers){
  const points=wings[807699986][2]
  for(let i=0;i<points.length;i++){
    const {face,length:w}=edge(points[i],points[(i+1)%points.length],-1)
    face(q.stone,0,w,27.75,29.91,0,0xc6a368)
    face(q.glass,0,w,28.24,29.31,.06,0x42474e)
  }
  q.stone.column(hall[0],hall[1],[[29.72,21.97],[30.1,22.49],[30.5,22.49]],cream,40)
  relief(q,hall,30.44,22.08,6.96,88)
  lantern(q,hall,37.4,5.57)
}

// Square windows are joined by a ceramic grid, with raised round bosses at
// the intersections. The west tower keeps both offsets in its surveyed plan.
function hotelWing(q:Layers,tall:boolean){
  const survey=wings[tall?807699988:807699987][2]
  // The two ends share a short enclosed return above the terrace, with a
  // cylindrical stair on the street face. Retain all mapped outer corners.
  const plan:Point[]=tall?survey:[...survey,[-774.58,-320.74],[-773.43,-335.29]]
  const top=tall?68.42:37.3,lo=tall?27.72:15.14
  cap(q.stone,plan,top,0x928b7f)
  for(let i=0;i<plan.length;i++){
    const {at,face,strip,length:w}=edge(plan[i],plan[(i+1)%plan.length],tall?1:-1)
    const rows=tall?13:7
    const bays=Math.max(1,Math.round(w/(tall?3.79:3.24)))
    const width=w/bays,h=(top-lo-.74)/rows
    face(q.stone,0,w,lo,top,0,tall?honey:body)
    face(q.stone,0,w,top-.73,top,.115,cream)
    if(tall){
      const panel=i===0?w*.68:i===2?5.46:i===7?5.23:1.18
      strip(q.stone,0,panel,lo,top,.62,-.03,cream)
      if(panel>5){
        const t=panel*.48
        for(let k=0;k<6;k++){
          const low=lo+3.7+k*5.6
          strip(q.trim,t-.71,t+.71,low,low+2.04,.78,.59,shadow)
          face(q.metal,t-.17,t+.17,low,low+2.04,.86,cream)
        }
      }
    }
    for(let j=0;j<bays;j++){
      const x=j*width
      face(q.trim,x-.084,x+.084,lo,top,.244,cream)
      for(let k=0;k<rows;k++){
        const y=lo+k*h,near=x+width*.21,far=x+width*.79
        const pane=(13*i+7*j+3*k)%13
        face(q.glass,near,far,y+.59,y+h-.44,.052,[0x25414e,0x384146,0x424956,0x778788][pane%4])
        if(pane===1||pane===9)face(q.lights,near+.067,far-.067,y+.67,y+h-.49,.079,0xedaf7b)
        face(q.detail,near-.103,near+.024,y+.48,y+h-.37,.126,silver)
        face(q.detail,far-.023,far+.105,y+.48,y+h-.37,.126,silver)
        face(q.detail,near-.103,far+.105,y+.49,y+.66,.146,cream)
        face(q.detail,near-.103,far+.105,y+h-.53,y+h-.34,.146,cream)
        if(j===0)face(q.trim,0,w,y-.058,y+.123,.2,cream)
        if(j===0||!(tall?[0,2,3,7]:[5,6]).includes(i))continue
        for(let e=0;e<8;e++){
          const p=(v:number,r:number)=>at(x+Math.sin(tau*v/8)*r,y+Math.cos(tau*v/8)*r,.4)
          q.trim.quad(p(e,.443),p(e+1,.443),p(e+1,.651),p(e,.651),cream)
        }
      }
    }
  }
  if(tall){
    const offset:Point=[-746.83,-387.26]
    relief(q,offset,68.41,10.51,4.64,36)
    lantern(q,offset,73,3.67)
  }else{
    const shaft:Point=[-753.5,-342.8]
    q.stone.column(...shaft,[[15.18,6.04],[41.75,6.04],[41.95,5.94]],0xaf6937,24)
    q.trim.column(...shaft,[[41.9,5.96],[42.22,6.13],[42.46,5.84]],cream,24)
  }
}

// The two deeply projecting entrance roofs have different plans. Keep all
// columns on the outer kerb rather than in the centre of the vehicle loop.
function canopy(q:Layers,boxes:Obstacle[],west:boolean){
  const ring=wings[west?823044818:823044821][2],floor=west?6.27:5.88
  cap(q.stone,ring,floor,0x493d32,false)
  cap(q.stone,ring,floor+.71,west?0x647f77:0x77796f)
  for(let i=0;i<ring.length;i++){
    const {at,face,length:w}=edge(ring[i],ring[(i+1)%ring.length],-1)
    face(q.stone,0,w,floor,floor+.71,0,cream)
    face(q.lights,0,w,floor+.064,floor+.17,.033,0xffcc82)
    if(west&&i>=7&&i<=12){
      // Eaves kick up at the ends of each shallow inverted arch.
      const p=(j:number,d:number,h:number):V=>at(w*j/6,floor+.59+h+.77*((j-3)/3)**2,d)
      for(let j=0;j<6;j++){
        q.trim.quad(p(j,.51,0),p(j+1,.51,0),p(j+1,.51,.18),p(j,.51,.18),cream)
        q.metal.quad(p(j,.51,.18),p(j+1,.51,.18),at(w*(j+1)/6,floor+.76,-2.35),at(w*j/6,floor+.76,-2.35),0x417c72)
      }
    }
  }
  if(west){
    // Deep shadow lines and stepped fluted coffers return around the rotating
    // arrival canopy. All framing stays above existing bus clearance.
    const frame=edge(ring[11],ring[8])
    for(let i=0;i<15;i++){
      const d=-i*.422-.04
      const left=Math.max(-.38,-d*.14),right=12.63+d*.16
      const rib=(s:number,z:number)=>frame.at(s,floor-.23-.022*(i%3),d+.42*Math.cos((s-6)*.46)+z)
      for(let k=0;k<6;k++){
        const u=left+(right-left)*k/6,v=left+(right-left)*(k+1)/6
        q.detail.quad(rib(u,0),rib(v,0),rib(v,.195),rib(u,.195),i%3?0x554536:0x9b835c)
        q.detail.quad(rib(u,0),rib(v,0),frame.at(v,floor,d-.069),frame.at(u,floor,d-.069),0x302e2e)
      }
    }
    for(let j=0;j<6;j++){
      const [x,,z]=frame.at(1.2+j*2,0,-2.31)
      q.metal.column(x,z,[[5.83,.21],[5.96,.31],[6.15,.24]],0x8b734d,7)
      q.lights.pipe([x,5.8,z],[x,5.83,z],.154,.154,0xffe3af,7)
    }
  }
  const core:Point=west?centre:[-700.4,-315.15]
  for(const i of west?[7,9,11,13]:[1,4,6,8,11,16,18]){
    const [u,v]=ring[i],theta=Math.atan2(v-core[1],u-core[0])
    const x=u-.42*cos(theta),z=v-.42*sin(theta)
    const w=.68
    boxes.push({x,z,width:w,depth:w,height:floor,yaw:-theta})
    q.stone.column(x,z,[[-.1,.42],[.45,.42],[.62,.34],[floor-.36,.34],[floor,.61]],0x92764b,8)
    q.detail.column(x,z,[[.125,.454],[.42,.454],[.69,.368]],tea,8)
    const end:V=west?[x-5.71*cos(theta),floor-.13,z-5.71*sin(theta)]:[core[0],floor-.13,core[1]]
    q.trim.pipe([x,floor-.13,z],end,.142,.142,tea,6)
    const [lx,,lz]=along([x,floor,z],end,.56)
    q.lights.pipe([lx,floor-.19,lz],[lx,floor-.26,lz],.39,.33,0xffcf92,10)
  }
}


// The hotel wall and the street-facing fan are two separate planes.
// Relief folds stand proud of the gridded backing, leaving the side returns
// visible to the west without occupying the footway below the podium.
function facadeFan(q:Layers){
  const frontage=wings[807699988][2],f=edge(frontage[0],frontage[1]),{at,strip}=f
  const centre=8.39,w=8.48,d=8.36
  strip(q.stone,centre-w,centre+w,27.79,58.1,d,.74,0x938779)
  for(let j=-8;j<=8;j++)strip(q.detail,centre+j-.049,centre+j+.049,27.79,50.51,d+.09,d,0xc0c2b6)
  for(let i=0;i<21;i++)f.face(q.metal,centre-w,centre+w,28+i*1.08,28.07+i*1.08,d+.08,silver)
  for(let j=-2;j<=2;j++){
    const p=(t:number,k:number,b:number):V=>{
      const reach=1-.12*Math.abs(j)
      return at(centre+j*(t*3.55+.33)+Math.cos(t*PI)*.48+k*(.11+1.44*sin(t*PI)),
        28.05+t*21.75*reach+Math.sin(t*PI)*(.61-k*.77),d+.27+b+sin(t*PI)*.71)
    }
    const hue=[0xd7b675,0xd78f99,0x73a1b6,0x7ba096,0xd2a56f][j+2]
    for(let i=0;i<7;i++){
      const a=i/7,b=(i+1)/7
      q.stone.quad(p(a,-1,0),p(a,1,0),p(b,1,0),p(b,-1,0),hue)
      for(const k of [-1,1]){
        q.trim.quad(p(a,k,0),p(b,k,0),p(b,k,-.23),p(a,k,-.23),0x594035)
        q.metal.quad(p(a,k,.02),p(a,k*.89,.02),p(b,k*.89,.02),p(b,k,.02),cream)
      }
    }
  }
  for(const [row,label]of ['lisboa','casino'].entries()){
    const h=50.27+row*3.66,a=centre-w+.12,b=centre+w-.12
    q.glass.sign(at(a,h,d+.151),at(b,h,d+.151),at(b,h+3.69,d+.151),at(a,h+3.69,d+.151),label as 'lisboa'|'casino')
    strip(q.metal,a,b,h-.1,h+.026,d+.175,d,gold)
  }
}

// Banded entrance screen at Avenida de Lisboa. Curved panels turn up
// over the door head, with an independent warm edge after dusk.
function portals(q:Layers){
  const west=edge(podium[8],podium[9])
  const front=wings[823044818][2]

  const arc=edge(front[11],front[8])
  const x=6.5
  for(const offset of [-3.23,0,3.23]){
    q.trim.pipe(arc.at(x+offset,6.67,.41),arc.at(x+offset,8.85,1.49),.147,.13,0x4d4843,6)
  }
  // The old rectangular placard had squared-off strokes. A shaped jade
  // canopy carries a raised Chinese name with a second curved line below.
  for(const [i,part]of (['portuguese','hotel'] as const).entries()){
    const y=i?8.76:7.03,h=i?1.95:1.72,d=i?2.34:2.46
    for(let j=0;j<8;j++){
      const a=(j-4)*1.29,b=a+1.29
      const p=(v:number,t:number,k:number)=>arc.at(x+v,y+t+.48*(v/5.16)**2,d+k-.021*v*v)
      q.trim.quad(p(a,0,0),p(b,0,0),p(b,h,0),p(a,h,0),0x23483e)
      q.metal.quad(p(a,h,0),p(b,h,0),p(b,h+.117,-.04),p(a,h+.117,-.04),cream)
      q.trim.quad(p(a,0,0),p(a,h,0),p(a,h,-.37),p(a,0,-.37),0x366353)
      if(j===7)q.trim.quad(p(b,0,0),p(b,h,0),p(b,h,-.37),p(b,0,-.37),0x366353)
    }
    // End returns and small uprights tie the nameplate to the eaves.
    for(const k of [-1,1]){
      arc.strip(q.metal,x+k*4.21-.091,x+k*4.21+.091,y+.15,y+h+.24,d+.042,d-.53,cream)
      if(!i)arc.strip(q.trim,x+k*3.38-.137,x+k*3.38+.137,6.72,7.43,1.94,.17,0x21433a)
    }
    const left=x-4.06,right=x+4.06
    q.glass.sign(arc.at(left,y+.095,d+.028),arc.at(right,y+.095,d+.028),
      arc.at(right,y+h+.066,d+.028),arc.at(left,y+h+.066,d+.028),part)
  }
  for(const k of [-1,1]){
    const a=arc.at(x+k*3.01,10.44,2.1),b=arc.at(x+k*6.44,11.91,1.45),c=arc.at(x+k*5.01,9.36,1.61)
    q.metal.quad(a,b,c,arc.at(x+k*4.03,9.19,2.14),cream)
    q.metal.pipe(b,c,.11,.11,0x476c60,6,false)
  }
  for(const k of [-1,0,1]){
    const p=arc.at(x+k*.55,10.72,2.01)
    q.trim.column(p[0],p[2],[[10.7,.264],[11.31,.33],[11.62,.14],[11.81,.048]],cream,8)
  }
  const a=3.78,b=18.02,lo=6.98,hi=9.31
  west.strip(q.trim,a,b,lo,hi,2.66,.63,0x704c31)
  q.glass.sign(west.at(a,lo,2.7),west.at(b,lo,2.7),west.at(b,hi,2.7),west.at(a,hi,2.7),'gallery')
  west.strip(q.trim,1.01,20.54,5.83,6.81,2.57,-.04,cream)
  for(let i=0;i<9;i++){
    const ink=[0x26827c,0xe0ad4c,0x956678,0x5ba1b3,cream,0x476994,0xa4565b,0x327c69,0xe5aa44][i]
    const p=(j:number,v:number,out=0)=>{
      const t=j/6,b=i-4+v
      return west.at(10.79+b*(1.72+.59*t)+.68*sin(t*PI),9.47+t*(8.45-1.23*Math.abs(b)),.82+1.91*sin((1-t)*PI*.56)+out)
    }
    for(let j=0;j<6;j++){
      q.trim.quad(p(j,-.47),p(j,.47),p(j+1,.47),p(j+1,-.47),ink)
      q.metal.quad(p(j,-.47),p(j+1,-.47),p(j+1,-.47,-.29),p(j,-.47,-.29),tea)
      q.lights.quad(p(j,-.33,.046),p(j,.33,.046),p(j+1,.33,.046),p(j+1,-.33,.046),ink)
    }
  }
  // Deep, dark panel between the side windows and landing.
  west.face(q.stone,0,21.43,6.45,18.51,.65,0x644939)
  for(let i=0;i<16;i++)west.strip(q.detail,i*1.33+.2,i*1.33+.45,6.58,18.35,.76,.65,0xa98157)
}
function planting(q:Layers,boxes:Obstacle[]){
  // The crown clears the coach, and the planter stays between the kerb
  // and the podium overhang. Never consume the mapped walking route.
  const trees:Point[]=[[-823,-353.5],[-820.8,-351.69],[-818.3,-350.67],[-815.52,-348.57],[-812.08,-345.96],[-809.86,-343.1],[-807.76,-336.14]]
  trees.forEach(([x,z],j)=>{
    const top=7.63+1.78*sin(j*2.23)+j*.52
    q.trim.column(x,z,[[-.08,.375],[.41,.38],[.57,.39]],0x9b8058,8)
    q.metal.pipe([x,.41,z],[x,top,z],.175,.113,0x66503b,7)
    boxes.push({x,z,width:.73,depth:.73,height:.6,yaw:.03})
    boxes.push({x,z,width:.33,depth:.33,height:top-.15,yaw:.03})
    for(let a=0;a<14;a++){
      const theta=tau*(a*.618+j*.417),span=1.57+.74*(1+sin(a*2.3))
      const hue=[0x486033,0x6d8143,0x60733b,0x696931][a%4]
      const frond=(k:number,side:number):V=>{
        const t=k/5,w=(.044+.35*sin(t*PI))*side
        const h=top+t*(3.7+1.37*cos(a*2.23))-4.28*t*t-.37*Math.abs(w)
        return [x+cos(theta)*span*t-sin(theta)*w,h,z+sin(theta)*span*t+cos(theta)*w]
      }
      for(let i=0;i<5;i++)for(const sign of [-1,1]){
        q.trim.quad(frond(i,0),frond(i+1,0),frond(i+1,sign),frond(i,sign),hue,sign>0?.71:1)
      }
    }
  })
}

export function createLisboaHotel(data:Scenery){
  const root=new Group(),middle=new Group(),near=new Group()
  root.name='葡京酒店 · Hotel Lisboa'
  const colliders:Obstacle[]=[],claimed=new Set<number>()
  const batches:Mesh[]=[],materials:(MeshStandardMaterial|MeshBasicMaterial)[]=[]
  let tile:MeshStandardMaterial|undefined,glass:MeshStandardMaterial|undefined
  let brass:MeshStandardMaterial|undefined,lamps:Mesh|undefined
  let released=false
  if(complete(data)){
    for(const id of Object.keys(wings))claimed.add(Number(id))
    const q:Layers={stone:new Form(),glass:new HotelGlass(),trim:new Form(),lights:new Form(),
      metal:new EnamelTrim(),detail:new Form(),shop:new HotelGlass()}
    base(q);lobby(q,colliders);birdcage(q);dome(q)
    hotelWing(q,true);hotelWing(q,false)
    canopy(q,colliders,true);canopy(q,colliders,false)
    portals(q);facadeFan(q);planting(q,colliders);arrival(q,colliders)
    const common={side:DoubleSide,vertexColors:true}
    tile=new MeshStandardMaterial({...common,roughness:.63,metalness:.12})
    const map=enamel(),emissiveMap=map.clone()
    emissiveMap.channel=1
    glass=new MeshStandardMaterial({...common,roughness:.21,metalness:.44,map,emissiveMap})
    brass=new MeshStandardMaterial({...common,roughness:.33,metalness:.58,emissiveMap,emissive:0xffffff,emissiveIntensity:0})
    const lamp=new MeshBasicMaterial(common)
    const leaves=new MeshStandardMaterial({...common,map:plantingMap(),roughness:.82,metalness:.105,
      alphaTest:.3,alphaToCoverage:true})
    materials.push(tile,glass,brass,lamp,leaves)
    const make=(parent:Group,layer:Form,m:MeshStandardMaterial|MeshBasicMaterial,name:string)=>{
      const mesh=new Mesh(layer.geometry(),m)
      mesh.name=name;mesh.castShadow=parent===root&&m!==lamp;mesh.receiveShadow=m!==lamp
      batches.push(mesh);parent.add(mesh)
      return mesh
    }
    make(root,q.stone,tile,'雙圓頂與酒店樓翼')
    make(root,q.glass,glass,'窗帶及門廊玻璃')
    lamps=make(root,q.lights,lamp,'門燈與冠飾')
    make(middle,q.trim,tile,'白瓷格柵及飛簷')
    make(middle,q.metal,brass,'金屬冠架及簷口')
    dress(make(near,q.detail,leaves,'窗框、裙腳與把手').geometry)
    make(near,q.shop,glass,'落客大堂門扉')
    root.add(middle,near)
    middle.visible=near.visible=lamps.visible=false
  }
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!tile||!glass||!brass||!lamps)return
      const d=hypot(camera.x+750.62,camera.z+367.17)
      middle.visible=d<(middle.visible?510:472)
      near.visible=d<(near.visible?220:193)
      lamps.visible=night>.025
      glass.roughness=.21-.094*wet;glass.envMapIntensity=1.27-night*.49
      glass.emissive.setHex(0xffe3bd);glass.emissiveIntensity=.064+night*1.17
      tile.roughness=.63-.24*wet
      tile.emissive.setHex(0xffc079);tile.emissiveIntensity=night*.054
      brass.roughness=.33-.11*wet;brass.emissiveIntensity=1.58*night
      ;(lamps.material as MeshBasicMaterial).color.setScalar(.33+night*2.02)
    },
    dispose(){
      if(released)return
      released=true
      for(const mesh of batches)mesh.geometry.dispose()
      glass?.emissiveMap?.dispose();glass?.map?.dispose()
      for(const m of materials){
        if(m!==glass)m.map?.dispose()
        m.dispose()
      }
      batches.length=materials.length=colliders.length=0
      middle.clear();near.clear();root.removeFromParent();root.clear()
    },
  })
}
