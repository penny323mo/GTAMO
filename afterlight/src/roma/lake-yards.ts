/** Projected parcels © OpenStreetMap contributors, ODbL 1.0. See
 * design/roma/lake-yards.md for the offset recipe and photographic limits. */
import {Color,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  ShapeUtils,Vector2,type Vector3} from 'three'
import {Faces,freeGroup} from '../render/geometry.ts'
import {asphaltMaterial,type Surfaces} from '../render/materials.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Scenery} from '../world/district.ts'
import {contains} from '../world/index.ts'
import {projectToSegment,type Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import type {ParkedPlacement} from './parked.ts'
import {hash} from './parked-geometry.ts'
import {groundRange} from './ground-range.ts'
import {coatGarden} from './median-leaves.ts'

const yards:[number,Point[]][]=[
 [1265047723,[[-1272.99,341.7],[-1222.09,353.07],[-1177.07,363.72],[-1156.25,370.57],[-1130.84,377.16],[-1149.08,453.33],[-1277.46,423.74],[-1307.36,431.11],[-1311.44,432.53],[-1364.72,371.73],[-1295.16,348.89],[-1297.53,341.1]]],
 [1265047725,[[-1320.2,531.34],[-1309.21,445.01],[-1378.8,368.67],[-1385.69,363.69],[-1457.67,385.45],[-1496.14,506.6]]],
 [275266744,[[-1181.77,555.97],[-1149.08,453.33],[-1277.46,423.74],[-1307.36,431.11],[-1309.21,445.01],[-1320.2,531.34]]],
]
const aisles=new Map<number,Point[]>([
 [289161727,[[-1203.53,365.75],[-1215.06,426.76]]],
 [289161732,[[-1318.74,428.84],[-1308.16,441.06],[-1305.98,443.59]]],
 [289161738,[[-1382.91,512.18],[-1348.43,417.26]]],
 [289161740,[[-1357.01,384.49],[-1368.66,394.4]]],
 [289161750,[[-1274.66,455.5],[-1280.83,489.61],[-1286.19,519.3],[-1239.39,528.65],[-1225.23,536.78],[-1185.92,543.7],[-1171.08,505.61],[-1161.53,476.4],[-1274.66,455.5]]],
 [289161764,[[-1368.66,394.4],[-1348.43,417.26],[-1325.53,443.16]]],
 [372591207,[[-1324.73,316.05],[-1282.35,320.47],[-1274.38,357.31],[-1352.86,389.28]]],
 [372591211,[[-1146.7,380.69],[-1203.53,365.75],[-1233.68,362.15],[-1274.38,357.31],[-1284.0,416.41]]],
 [495057829,[[-1233.68,362.15],[-1246.5,421.97]]],
 [495057832,[[-1305.98,443.59],[-1280.68,437.05],[-1158.14,459.51],[-1161.53,476.4]]],
 [495057833,[[-1425.51,505.4],[-1386.2,390.89]]],
 [495225580,[[-1280.83,489.61],[-1171.08,505.61]]],
 [712473858,[[-1305.98,443.59],[-1290.82,449.55],[-1274.66,455.5]]],
 [712473859,[[-1318.74,428.84],[-1284.0,416.41]]],
 [712473860,[[-1425.51,505.4],[-1465.36,499.06],[-1436.24,417.29],[-1432.23,406.3],[-1386.2,390.89],[-1368.66,394.4]]],
 [712473861,[[-1325.53,443.16],[-1350.73,516.28],[-1382.91,512.18],[-1425.51,505.4]]],
])
const roofs=new Map<number,Point[]>([
 [495057830,[[-1299.85,430.27],[-1283.36,425.96],[-1281.5,432.89],[-1298.01,437.21]]],
 [495057831,[[-1308.52,454.42],[-1291.96,456.86],[-1297.86,497.57],[-1314.41,495.13]]],
 [640261101,[[-1388.73,367.63],[-1383.08,385.28],[-1439.24,402.9],[-1444.88,385.23]]],
])
// Cut courts, each outer loop followed by any holes. Metres in the city frame.
const courts:Point[][][]=[
 // w1265047723
 [
  [[-1275.8052,341.6612],[-1272.7964,355.5688],[-1233.4533,360.2475],[-1203.1711,363.8632],[-1146.1974,378.841],[-1147.1717,382.5471],[-1202.0291,368.1257],[-1213.1803,427.1315],[-1216.9456,426.4199],[-1205.7935,367.4093],[-1232.1726,364.2596],[-1244.6299,422.3871],[-1248.3768,421.5841],[-1235.994,363.8043],[-1272.7838,359.4293],[-1282.1115,416.7336],[-1283.9758,416.4302],[-1283.3395,418.2086],[-1314.2563,429.2707],[-1311.4308,432.495],[-1307.3685,431.0812],[-1277.4602,423.7092],[-1149.1022,453.2941],[-1130.876,377.1816],[-1156.2585,370.5988],[-1177.0782,363.7489],[-1222.0967,353.0992],[-1272.9937,341.7299]],
 ],
 [
  [[-1297.4892,341.131],[-1295.1228,348.9093],[-1364.6675,371.7443],[-1351.5731,386.6869],[-1276.5929,356.1426],[-1279.7467,341.5648]],
 ],
 [
  [[-1316.9715,426.1723],[-1285.7095,414.9867],[-1276.8198,360.3727],[-1348.901,389.7361]],
 ],
 // w1265047725
 [
  [[-1309.2415,445.02],[-1359.8918,389.4568],[-1365.9303,394.5934],[-1346.9949,415.9906],[-1324.084,441.9029],[-1325.4988,443.1538],[-1323.7133,443.7692],[-1349.4263,518.3776],[-1383.1817,514.0769],[-1425.8111,507.2922],[-1467.9387,500.5898],[-1438.0425,416.6402],[-1433.7135,404.7761],[-1386.3244,388.9111],[-1369.1943,392.3391],[-1362.4748,386.6232],[-1378.8201,368.6925],[-1385.6955,363.723],[-1457.6462,385.4741],[-1496.1007,506.5752],[-1320.2259,531.3061]],
  [[-1383.0045,385.3192],[-1439.279,402.9751],[-1444.9555,385.1908],[-1388.691,367.5549]],
 ],
 [
  [[-1350.6198,417.6766],[-1369.6678,396.1523],[-1384.9321,393.0977],[-1422.9577,503.8661],[-1384.1708,510.0392]],
 ],
 [
  [[-1380.2911,510.5822],[-1352.0337,514.1824],[-1327.7055,443.5921],[-1347.7299,420.9444]],
 ],
 [
  [[-1434.4375,417.9398],[-1462.7813,497.5302],[-1426.7993,503.2548],[-1389.2725,393.9391],[-1430.7465,407.8239]],
 ],
 // w275266744
 [
  [[-1149.1185,453.3519],[-1277.4598,423.7708],[-1307.333,431.1342],[-1308.2505,438.0283],[-1306.71,439.8076],[-1305.3061,441.4368],[-1280.7503,435.0892],[-1155.878,457.9767],[-1159.2686,474.8694],[-1159.0283,474.9138],[-1169.2754,506.256],[-1184.705,545.8593],[-1225.8928,538.6088],[-1240.0724,530.4675],[-1288.4096,520.8104],[-1282.7155,489.2693],[-1276.8318,456.7421],[-1291.5016,451.3408],[-1306.6959,445.3673],[-1306.0186,443.6443],[-1307.421,444.8528],[-1308.9263,443.1059],[-1309.1803,445.0139],[-1320.1666,531.3155],[-1181.7906,555.9359]],
  [[-1308.5708,454.3519],[-1291.892,456.8094],[-1297.8092,497.6381],[-1314.478,495.1806]],
  [[-1283.3175,425.8869],[-1281.4264,432.9328],[-1298.0527,437.2832],[-1299.9234,430.2272]],
 ],
 [
  [[-1299.7837,443.9673],[-1290.1384,447.7592],[-1274.1513,453.6456],[-1163.0373,474.1731],[-1160.402,461.0433],[-1280.6097,439.0108]],
 ],
 [
  [[-1238.7076,526.8325],[-1224.5672,534.9512],[-1187.135,541.5407],[-1173.7396,507.1585],[-1279.2735,491.7732],[-1283.9704,517.7896]],
 ],
 [
  [[-1172.3998,503.4813],[-1164.0317,477.8862],[-1273.1169,457.7335],[-1278.5917,488.0001]],
 ],
]

const same=(p:Point[],q:Point[])=>p.length===q.length&&p.every(([x,z],i)=>x===q[i][0]&&z===q[i][1])
const side=([x,z]:Point,[a,b]:Point,[c,d]:Point)=>(a-x)*(d-z)-(b-z)*(c-x)
const gap=([x,z]:Point,a:Point,b:Point)=>projectToSegment(x,z,a,b).distance
const outlines=yards.map(([,p])=>p),pads=courts.map(([p])=>p)
function touches(p:Point[],w:number,closed=false,rings=outlines){
 for(let i=closed?0:1;i<p.length;i++){
   const a=p[i?i-1:p.length-1],b=p[i]
   if(Math.max(a[0],b[0])+w<-1497||Math.min(a[0],b[0])-w>-1130||
      Math.max(a[1],b[1])+w<341||Math.min(a[1],b[1])-w>556)continue
   for(const ring of rings){
     if(contains(...a,ring)||contains(...b,ring))return true
     for(let j=0;j<ring.length;j++){
       const c=ring[j],d=ring[(j+1)%ring.length]
       if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return true
       if(Math.min(gap(a,c,d),gap(b,c,d),gap(c,a,b),gap(d,a,b))<=w)return true
     }
   }
 }
 return closed&&rings.some(ring=>contains(...ring[0],p))
}

// Reject stale cuts. A future entrance, path or building through this
// frontage takes priority over the current parking interpretation.
function aligned(data:Scenery){
 if(!data.ground)return false
 const {land,paths,water,parks}=data.ground
 const base=land.find(p=>p.id===1)
 if(!base||yards.some(([,ring])=>ring.some(p=>!contains(...p,base.points))))return false
 const roadIds=new Set<number>(),shedIds=new Set<number>()
 for(const r of data.roads){
   const points=aisles.get(r.id)
   if(!points){if(!r.layer&&!r.bridge&&!r.tunnel&&touches(r.points,r.width/2))return false;continue}
   if(roadIds.has(r.id)||!same(points,r.points)||r.width!==3.8||r.kind!=='service'||r.layer||r.bridge||r.tunnel||
      r.nodes.length!==points.length||r.nodes.some(id=>data.altitude.get(id)!==0))return false
   roadIds.add(r.id)
 }
 for(const b of data.buildings){
   const points=roofs.get(b.id)
   if(!points){if(touches(b.points,0,true))return false;continue}
   if(shedIds.has(b.id)||!same(points,b.points)||b.base!==0||b.kind!==(b.id===495057831?'roof':'yes'))return false
   shedIds.add(b.id)
 }
 return roadIds.size===aisles.size&&shedIds.size===roofs.size&&
   !paths.some(r=>!r.layer&&!r.bridge&&!r.tunnel&&touches(r.points,r.width/2))&&
   !water.some(p=>touches(p.points,0,true))&&!parks.some(p=>touches(p.points,0,true,pads))
}

function asphalt(parent:Group,surfaces?:Pick<Surfaces,'road'>){
 const f=new Faces(),rgb:number[]=[]
 for(const [outer,...holes] of courts){
   const start=f.xyz.length/3
   const lot=yards.findIndex(([,p])=>contains(...outer[0],p))
   const scale=[3.77,3.26,4.12][lot]
   const tint=[[1,.979,.93],[.82,.858,.88],[.71,.738,.761]][lot]
   function loop(points:Point[]){
     return points.map(([x,z])=>{
       f.vertex(x,-.0155,z,x/scale,-z/scale)
       const shade=.955+.045*Math.cos(x*.135-z*.083)
       rgb.push(tint[0]*shade,tint[1]*shade,tint[2]*shade)
       return new Vector2(x,z)
     })
   }
   for(const [i,j,k] of ShapeUtils.triangulateShape(loop(outer),holes.map(loop)))f.indices.push(start+i,start+k,start+j)
 }
 const m=surfaces?asphaltMaterial(surfaces.road):new MeshStandardMaterial({color:0x606773,side:DoubleSide})
 m.vertexColors=true
 const deck=f.addTo(parent,m)
 deck.geometry.setAttribute('color',new Float32BufferAttribute(rgb,3))
 deck.name='Lake yards · asphalt'
 return {mat:m,mesh:deck}
}

function frame(a:Point,b:Point){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),c=dx/len,s=dz/len
 const at=(u:number,y:number,v:number):V=>[a[0]+u*c-v*s,y,a[1]+u*s+v*c]
 return {at,yaw:Math.atan2(-s,c)}
}

// The ordinary lot uses car-scale paint. Placement and lines use the
// same service-road segment, side, first boundary and stall pitch.
// Blank spaces alongside each car leave room for a driver and a door.
const motorRows:[number,number,number,number,number,number[]][]=[
 [289161727,0,1,7,18,[0,4,7,12,16]],
 [289161727,0,-1,9,17,[1,5,9,13]],
 [495057829,0,1,8,17,[1,4,10,15]],
 [495057829,0,-1,8,17,[0,5,8,13]],
 [372591211,3,1,9,15,[1,6,10,13]],
 [372591211,3,-1,8,16,[3,5,9,12]],
 [372591211,0,-1,6,13,[1,5,10]],
 [372591207,2,-1,22,14,[2,6,9,12]],
]
const motorStrip={offset:3.2,length:5.1,pitch:2.65}
function localCars():ParkedPlacement[]{
 const {offset,length,pitch}=motorStrip
 const cars:ParkedPlacement[]=[]
 for(const [row,[id,segment,side,start,,taken]] of motorRows.entries()){
   const p=aisles.get(id)!,{at,yaw}=frame(p[segment],p[segment+1])
   for(const k of taken){
    const [x,,z]=at(start+(k+.5)*pitch,0,side*(offset+length/2))
    const seed=255000+row*100+k
    cars.push({seed,x,z,yaw:yaw+(side>0?Math.PI:0),kind:hash(seed+8)%7===0?'van':'car',reversed:hash(seed+9)%5===0})
   }
 }
 return cars
}

// Berths follow the real aisle directions. Parallel stall dividers are
// shared. A skewed row shifts both ends of each crossbar in the same frame.
function marks(){
 const f=new Form(),rng=random(275266744)
 function row(kind:number,id:number,segment:number,sign:number,start:number,n:number){
   const p=aisles.get(id)!,{at}=frame(p[segment],p[segment+1])
   const [offset,length,pitch,shift]=[[motorStrip.offset,motorStrip.length,motorStrip.pitch,0],[4.5,10.7,4.45,6],[3.2,11.4,3.65,0]][kind]
   const pt=(i:number,j:number)=>at(start+i+j*shift/length,-.0105,sign*(offset+j))
   const h=kind===0?.045:.06
   function strip(u:number,v:number,w:number,d:number,hex=0xf3eee0){
     const a=pt(u,v),b=pt(u,v+d),c=pt(u+w,v+d),e=pt(u+w,v)
     const gain=.69+.27*rng()
     if(sign>0)f.quad(a,b,c,e,hex,gain)
     else f.quad(e,c,b,a,hex,gain)
   }
   for(let i=0;i<=n;i++){
     const x=i*pitch
     strip(x-h,0,2*h,length)
     if(i===n)break
     strip(x+h+.002,length-h*2,pitch-2*h-.004,h*2)
     for(const side of [x+h+.002,x+pitch-h-.382])strip(side,0,.38,2*h)
     if(kind===1){
       // Faded, angled head markings on the Transmac apron.
       for(const q of [.62,1.49,2.36,3.23])strip(x+q,length-.87,.39,.12,0xf1c461)
     }
   }
 }
 for(const [id,segment,side,start,n] of motorRows)row(0,id,segment,side,start,n)
 row(1,495057833,0,1,15,19);row(1,495057833,0,-1,9,18)
 row(1,712473860,1,1,8,13);row(1,289161738,0,-1,14,14)
 row(1,289161738,0,1,11,14);row(1,712473861,0,-1,12,13)
 row(2,495225580,0,1,12,21);row(2,495225580,0,-1,12,21)
 row(2,289161750,7,1,12,21);row(2,289161750,2,-1,8,8)
 return f
}

// Short runs only, never joined across a junction. Each continuous plinth
// owns one oriented solid. Decorative stiles share its contact footprint.
function frontages(iron:Form,detail:Form,green:Form,colliders:Obstacle[]){
 const rng=random(1265047723),pine=0x244c43
 function edge(lot:number,segment:number,start:number,end:number,bed=false){
   const p=yards[lot][1],{at,yaw}=frame(p[segment],p[segment+1])
   const v=bed?.75:lot===0?.6:-.56,width=bed?.9:.30
   const point=(u:number,y:number,w=0)=>at(u,y,v+w)
   const [x,,z]=point((start+end)/2,0)
   const h=bed?.86:lot===2?1.59:1.52
   colliders.push({x,z,yaw,width:end-start,depth:width,height:h,vault:bed})
   function sill(a:number,b:number,lo:number,hi:number,d:number,t:number,color:number){
     const ring=(y:number,w:number)=>[point(a,y,-w),point(a,y,w),point(b,y,w),point(b,y,-w)]
     const lower=ring(lo,d*.5),upper=ring(hi,t*.5)
     for(let i=0;i<4;i++){
       const j=(i+1)%4
       iron.quad(lower[i],lower[j],upper[j],upper[i],color,i%2?.79:.91)
     }
     iron.quad(upper[0],upper[1],upper[2],upper[3],color)
   }
   const open=!bed&&(lot===0||lot===1&&segment===1)
   const top=open?.069:.164
   sill(start,end,-.02,top-.032,width,width-.015,0x8e918b)
   sill(start,end,top-.032,top,width-.015,width-.068,0xc4c2b5)
   const count=Math.round((end-start)/(bed?2.64:2.22)),step=(end-start)/count
   if(bed){
     // Bent green U-rails on the apron side, planted curb toward the road.
     for(let i=0;i<count;i++){
       const a=start+step*(i+.16),b=start+step*(i+.84)
       iron.line([[a,.15],[a,.765],[a+.027,.825],[a+.089,h],[b-.089,h],
         [b-.027,.825],[b,.765],[b,.15]].map(([u,y])=>point(u,y,.309)),.027,pine)
       for(const t of [a,b])detail.pipe(point(t,.16,.309),point(t,.226,.309),.05,.047,0x455b53,6,true)
     }
     const n=Math.ceil((end-start)/.52)
     let last:V[]=[]
     for(let i=0;i<=n;i++){
       const u=start+.11+(end-start-.22)*i/n,height=.54+.126*rng()+.067*Math.sin(u*.93)
       const r=.272+.055*rng(),w=-.068+.038*Math.sin(u*3)
       const section=[point(u,.155,w-r*.74),point(u,height-.13,w-r),point(u,height,w-r*.56),
          point(u,height+.031,w+r*.46),point(u,height-.113,w+r*.94),point(u,.155,w+r*.79)]
       if(i)for(let j=0;j<5;j++)green.quad(last[j],last[j+1],section[j+1],section[j],
          [0x394c2e,0x698044,0x78894a,0x586d38,0x3b562e][j],.85+.25*rng())
       if(!i||i===n){
         const cap=i?section.slice().reverse():section
         green.quad(cap[0],cap[1],cap[2],cap[3],0x516331)
         green.quad(cap[0],cap[3],cap[4],cap[5],0x425727)
       }
       if(i&&i<n)for(let j=0;j<5;j++){
         const a=u+.35*(rng()-.5),d=w+.42*(rng()-.5),top=height+.122*rng()
         const color=rng()<.12?0xbc4b43:rng()<.54?0x77874b:0x91a751
         for(const s of [-1,1]){
           const tip=point(a+s*.104,top+.05,d+s*.043)
           detail.quad(point(a,top-.085,d),point(a+s*.063,top-.046,d-.019),tip,
             point(a+s*.032,top-.023,d+.045),color)
         }
       }
       last=section
     }
     return
   }
   const tcm=lot===2,tint=tcm?0x1d433e:0x858f90
   for(const y of [h-.05,tcm?h-.37:open?.11:.31])iron.pipe(point(start+.05,y),point(end-.05,y),.037,.037,tint,7,true)
   for(let i=0;i<=count;i++){
     const a=start+.06+i*(end-start-.12)/count
     iron.pipe(point(a,top-.02),point(a,h),.054,.047,tint,7,true)
     if(i===count)break
     const d=(end-start-.12)/count
     if(open){
       // Open frames along the service aisles keep the ground readable
       // from the low chase camera. Only the outer return has solid panels.
       for(let j=1;j<6;j++){
         const t=a+j*d/6
         iron.pipe(point(t,.106),point(t,h-.05),.013,.013,tint,4,false)
       }
       if(i%3===0)detail.pipe(point(a+.05,.135),point(a+d-.05,h-.085),.022,.022,tint,5,false)
       continue
     }
     if(!tcm){
       // Pale pressed panels and their narrow folded ribs on the outer return.
       for(let j=0;j<4;j++){
         const l=a+d*j/4+.009,r=a+d*(j+1)/4-.009
         const shade=j%2?0xb3bdbc:0xc8d0cb
         iron.quad(point(l,.166,.01),point(l,h-.09,.01),point(r,h-.09,.01),point(r,.166,.01),shade)
         detail.quad(point(r,.166,.01),point(r,h-.09,.01),point(r+.016,h-.09,-.028),point(r+.016,.166,-.028),0x738285)
       }
       continue
     }
     for(let k=1;k<10;k++){
       const t=a+k*d/10
       iron.pipe(point(t,.153),point(t,h-.35),.014,.014,pine,4,false)
     }
     // Three pressed-steel rosettes per section. Thin strips run between
     // real tubular rails, sharing the post silhouettes at distance.
     for(let k=0;k<3;k++)for(const s of [-1,1]){
       const mid=a+(k+.5)*d/3
       let q=point(mid,h-.357),r=point(mid,h-.339)
       for(let j=1;j<=8;j++){
         const angle=j*tau/8,u=mid+s*d*.076*(1-Math.cos(angle)),y=h-.21-.146*Math.cos(angle)
         const m=point(u+.074*Math.sin(angle),y-.009),n=point(u+.074*Math.sin(angle),y+.009)
         detail.quad(q,r,n,m,pine);q=m;r=n
       }
     }
   }
 }
 edge(0,0,6,21,true);edge(0,0,32,45,true);edge(0,1,2,11,true)
 edge(0,1,21,34,true);edge(0,2,3,15,true)
 edge(0,9,11,33);edge(0,9,42,53)
 edge(1,1,12,34);edge(1,1,51,67);edge(1,4,29,56)
 edge(2,1,16,40);edge(2,1,82,100);edge(2,0,31,45)
}

function lighting(iron:Form,lumens:Form,colliders:Obstacle[]){
 const sites:Point[]=[[-1261,349],[-1210,361],[-1173,369],[-1333,366],[-1293,409],
   [-1433,421],[-1475,487],[-1382,410],[-1374,508],[-1217,441],[-1175,452],[-1246,535]]
 for(const [x,z] of sites){
   const h=z<380?6.43:8.29
   colliders.push({x,z,yaw:0,width:.45,depth:.45,height:h+.12})
   iron.block(x,.091,z,.45,.218,.45,0x9e9f99,.386,.386)
   iron.block(x,.219,z,.30,.051,.30,0x485861)
   iron.column(x,z,[[.231,.119],[.55,.116],[.78,.091],[h-.45,.052],[h,.054]],0x79848a,8)
   iron.pipe([x-.78,h,z],[x+.78,h,z],.041,.041,0x546574,6,true)
   for(const s of [-1,1]){
     iron.pipe([x,h-.39,z],[x+s*.54,h,z],.032,.027,0x718089,5,false)
     iron.block(x+s*.884,h+.022,z,.545,.157,.327,0x515f69,.463,.274)
     lumens.block(x+s*.884,h-.076,z,.413,.038,.246,0xfff6de,.467,.28)
   }
 }
}

export function createLakeYards(data:Scenery,surfaces?:Pick<Surfaces,'road'>){
 const root=new Group(),colliders:Obstacle[]=[],curb:ParkedPlacement[]=[]
 root.name='Nam Van · Tower parking'
 let closed=false
 const release=()=>{if(!closed){closed=true;freeGroup(root)}}
 if(!aligned(data))return Object.assign(root,{colliders,curb,update(_eye:Vector3,_night:number,_wet:number){},dispose:release})
 curb.push(...localCars())
 const {mat:deck,mesh:surface}=asphalt(root,surfaces),dry=surfaces?new Color().setRGB(.64,.78,.899):deck.color.clone()
 const iron=new Form(),detail=new Form(),green=new Form(),lumens=new Form()
 frontages(iron,detail,green,colliders)
 lighting(iron,lumens,colliders)
 function batch(f:Form,label:string,roughness:number,metalness:number,cast=true){
   const mat=new MeshStandardMaterial({vertexColors:true,roughness,metalness,side:DoubleSide})
   const mesh=new Mesh(f.geometry(),mat)
   mesh.name='Lake yards · '+label;mesh.castShadow=cast;mesh.receiveShadow=true;root.add(mesh)
   return mesh
 }
 const paint=batch(marks(),'paint',.81,0,false)
 paint.material.polygonOffset=true;paint.material.polygonOffsetFactor=-.65;paint.material.polygonOffsetUnits=-1
 const frame=batch(iron,'perimeter and poles',.695,.22)
 const trim=batch(detail,'ironwork and shoots',.77,.15,false)
 const hedge=batch(green,'hedges',.94,0)
 coatGarden(hedge.geometry,hedge.material)
 const lens=batch(lumens,'lenses',.29,.08,false)
 lens.material.emissive.setHex(0xffdbac)
 const ground=groundRange(640,1000,surface),boundary=groundRange(430,660,frame,hedge,lens)
 const stalls=groundRange(234,330,paint),leaves=groundRange(89,137,trim)
 function update(eye:Vector3,night:number,wet:number){
   if(closed)return
   const d=Math.hypot(Math.max(0,-1497-eye.x,eye.x+1130),Math.max(0,341-eye.z,eye.z-556))
   root.visible=ground(d)
   boundary(d);stalls(d);leaves(d)
   if(!root.visible)return
   frame.material.roughness=.695-.32*wet
   paint.material.roughness=.81-.45*wet
   deck.roughness=.953-.58*wet;deck.metalness=.021+.078*wet
   deck.color.copy(dry).multiplyScalar(1-.36*wet)
   lens.material.emissiveIntensity=2.74*night
 }
 return Object.assign(root,{colliders,curb,update,dispose:release})
}
