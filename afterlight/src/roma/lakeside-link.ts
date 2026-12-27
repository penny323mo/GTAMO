// © OpenStreetMap contributors, ODbL 1.0. Projected outlines and exclusions
// from the 2026-12-25 extract. Provenance and limits in design/roma/lakeside-link.md.
import {DataTexture,DoubleSide,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,RepeatWrapping} from 'three'
import type {Scenery} from '../world/district.ts'
import {contains} from '../world/index.ts'
import {distance,mix,projectToSegment,type Point,type Position} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {groundRange} from './ground-range.ts'
import {coatGarden} from './median-leaves.ts'
import {groundUV} from './plaza-stone.ts'
import {area} from './plaza-walk.ts'
import type {streetPlanting} from './public-green.ts'

type Planting=ReturnType<typeof streetPlanting>
const trail:Point[]=[
 [-1257.02,301.56],[-1260.54,325.06],[-1259.59,329.69],[-1257.09,334.05],[-1251.04,338.83],
 [-1243.18,343.34],[-1235.42,346.25],[-1224.26,348.98],[-1181.14,359.18],[-1172.36,361.37],
 [-1162.42,364.74],[-1148.28,369.76],[-1134.47,372.61],[-1118.0,375.7],[-1110.35,377.14],
 [-1107.36,378.17],[-1103.93,379.86],[-1101.23,382.09],[-1100.05,384.1],[-1099.47,387.82],
 [-1100.4,394.13],[-1102.4,404.08],[-1128.11,540.82],[-1134.45,548.99],[-1150.92,549.54],
 [-1167.6,548.08],
]
const forest:Point[]=[
 [-1292.96,304.3],[-1286.6,313.26],[-1274.83,318.48],[-1265.26,328.0],[-1269.09,338.91],
 [-1221.19,344.09],[-1219.98,334.49],[-1212.22,330.81],[-1163.94,343.13],[-1158.27,343.49],
 [-1155.3,340.99],[-1152.3,339.83],[-1137.89,344.79],[-1136.21,349.48],[-1130.11,352.83],
 [-1118.97,351.87],[-1109.28,345.26],[-1107.34,341.6],[-1107.11,332.19],[-1165.61,320.03],
 [-1253.45,307.71],
]
const scrub:Point[]=[
 [-1361.62,366.16],[-1299.11,346.69],[-1298.66,332.33],[-1307.01,328.64],[-1325.58,327.35],
 [-1328.49,322.01],[-1325.63,306.85],[-1332.92,305.67],[-1347.61,309.51],[-1356.14,315.84],
 [-1361.61,324.9],[-1369.2,356.85],
]
const inlet:Point[]=[
 [-1101.81,371.36],[-1109.78,369.53],[-1139.24,364.55],[-1153.31,360.62],[-1163.39,357.13],
 [-1170.16,354.68],[-1176.83,352.72],[-1213.9,343.83],[-1216.47,342.8],[-1218.87,341.38],
 [-1219.62,338.99],[-1218.72,336.77],[-1216.77,335.25],[-1214.15,334.9],[-1164.29,346.82],
 [-1160.57,346.85],[-1156.94,344.94],[-1153.18,342.31],[-1147.4,344.05],[-1141.24,345.92],
 [-1140.33,349.56],[-1137.59,352.01],[-1131.31,354.56],[-1122.12,354.72],[-1114.61,351.66],
 [-1110.02,349.52],[-1106.15,345.69],[-1103.72,341.86],[-1101.08,335.95],
]
const streets:[number,number,Point[]][]=[
 [138279932,6.95,[[-1105.11,327.48],[-1251.22,302],[-1302.51,291.89],[-1377.48,281.49]]],
 [321628439,3.8,[[-1251.22,302],[-1257.02,301.56],[-1321.37,296.73],[-1335.33,296.77],[-1344.76,298.66],[-1353.02,301.97],[-1360.18,307.34],[-1365,314],[-1368.46,321.13]]],
 [372591207,3.8,[[-1324.73,316.05],[-1282.35,320.47],[-1274.38,357.31],[-1352.86,389.28]]],
 [372591211,3.8,[[-1146.7,380.69],[-1203.53,365.75],[-1233.68,362.15],[-1274.38,357.31],[-1284,416.41]]],
 [377881814,6.95,[[-1288.35,285.1],[-1249.5,292.12],[-1103.48,318.47]]],
]

function same(a:Point[],b:Point[]){
 return a.length===b.length&&b.every(([x,z],i)=>a[i][0]===x&&a[i][1]===z)
}
function matches(data:Scenery){
 const g=data.ground
 if(!g)return false
 const paths=g.paths.filter(p=>p.id===1461842507),woods=g.parks.filter(p=>p.id===1300555546),land=g.land.filter(p=>p.id===1)
 if(paths.length!==1||woods.length!==1||land.length!==1||!same(woods[0].points,forest))return false
 const p=paths[0]
 if(p.width!==2.4||p.widthSource!=='estimated'||p.kind!=='footway'||p.layer!==0||p.bridge||p.tunnel||
    p.nodes.length!==trail.length||p.nodes[0]!==13408744507||!same(p.points,trail))return false
 const bank=land[0].points
 const i=bank.findIndex(([x,z])=>x===inlet[0][0]&&z===inlet[0][1])
 if(i<0||!same(bank.slice(i,i+inlet.length),inlet))return false
 for(const [id,width,points] of streets){
   const matches=data.roads.filter(r=>r.id===id)
   if(matches.length!==1)return false
   const [r]=matches
   if(r.bridge||r.tunnel||r.layer!==0||r.width!==width||!same(r.points,points)||
      r.nodes.length!==points.length||r.nodes.some(n=>data.altitude.get(n)!==0))return false
   if(id===321628439&&r.nodes[1]!==p.nodes[0])return false
 }
 return true
}

// At the inlet end of the path the mature stand is on the far side of the water.
// Keep both marked starts, the forum and the two long views of the tower open.
const openings:[Point,Point][]=[
 [[-1188,357.5],[-1393,310]],[[-1188,357.35],[-1468,302.32]],
 [[-1253,307.82],[-1900.23,366.24]],[[-1258.03,308.28],[-1392,216]],
]
function clearance(p:Point[],x:number,z:number,closed=false){
 let d=Infinity
 for(let i=closed?0:1;i<p.length;i++)d=Math.min(d,projectToSegment(x,z,p[(i+p.length-1)%p.length],p[i]).distance)
 return d
}
function canopy(layout:Planting){
 const rng=random(1300555546)
 const trees:Planting['trees']=[]
 function plant(x:number,z:number,size:number,row=false){
   if(!layout.clear(x,z)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<7.4)||
      layout.trees.some(t=>Math.hypot(t.x-x,t.z-z)<6.4)||
      openings.some(([a,b])=>projectToSegment(x,z,a,b).distance<6.3))return
   // Long axis parallel to w1025960468 so the low crown clears buses.
   const phase=row?-Math.atan2(2.54,15.38)+(rng()-.5)*.045:rng()*tau
   trees.push({x,z,size,phase,tint:.16+.75*rng()})
 }
 // Three mapped trunks (9459090239, 246, 247) and the short w1025960468.
 // The other two rows overlap the active avenue or its existing street trees.
 plant(-1340.9,346.56,1.13);plant(-1165.85,332.25,1.14);plant(-1145.2,338.38,1.04)
 for(let i=0;i<=2;i++)plant(mix(-1150.45,-1135.07,i/2),mix(326.31,328.85,i/2),.72+.048*rng(),true)
 // Estimate only within w1300555546. Unsurveyed trunks need a bigger margin
 // from the path and live road furniture than the three mapped trunks above.
 for(let i=0;i<740;i++){
   const x=-1293+186*rng(),z=304+49*rng()
   if(!contains(x,z,forest)||clearance(forest,x,z,true)<1.42||clearance(trail,x,z)<4.3||
      streets.some(([,width,points])=>clearance(points,x,z)<width*.5+6.2))continue
   plant(x,z,.92+.35*rng())
 }
 layout.trees.push(...trees)
 for(const t of trees)for(let i=0;i<2;i++){
   const a=t.phase+i*2.45,r=.81+.68*rng(),x=t.x+r*Math.cos(a),z=t.z+r*Math.sin(a)
   if(contains(x,z,forest)&&layout.clear(x,z))layout.leafy.push([x,z])
 }
}

// Offset adjacent segments to their common intersection at every bend.
// The shoulder is measured perpendicular to each segment, including at joins.
function flank(i:number,offset:number):Point{
 const [x,z]=trail[i]
 const normal=(a:number,b:number)=>{
   const p=trail[a],q=trail[b],d=distance(p,q)
   return [(p[1]-q[1])/d,(q[0]-p[0])/d]
 }
 const a=normal(Math.max(0,i-1),Math.max(1,i)),b=normal(i,i+1)
 const scale=offset/(1+a[0]*b[0]+a[1]*b[1])
 return [x+(a[0]+b[0])*scale,z+(a[1]+b[1])*scale]
}
function paving(){
 const f=new Form(),rnd=random(1461842507)
 // Leave the mouth of w321628439, its kerb and the change of paving
 // by the pitches to their own renderers.
 for(let i=0;i<18;i++){
   const length=distance(trail[i],trail[i+1]),start=i===0?4.62:0,n=Math.ceil((length-start)/2.07)
   const offsets=[-1.198,-1.071,-1.054,1.054,1.071,1.198]
   const rows=offsets.map(s=>[flank(i,s),flank(i+1,s)])
   const p=(j:number,t:number,h:number):V=>{
     const [a,b]=rows[j]
     return [mix(a[0],b[0],t),h,mix(a[1],b[1],t)]
   }
   for(let k=0;k<n;k++){
     const a=(start+(length-start)*k/n)/length,b=(start+(length-start)*(k+1)/n)/length
     const c=b-.018/length
     for(let j=0;j<5;j++){
       const seam=j===1||j===3,light=j===2?.91+.09*rnd():.79+.13*rnd(),h=seam?-.005:-.003
       f.quad(p(j,a,h),p(j+1,a,h),p(j+1,c,h),p(j,c,h),seam?0x807d72:j===2?0xdfd6c4:0xb6b3a7,light)
       f.quad(p(j,c,h),p(j+1,c,h),p(j+1,b,h),p(j,b,h),0x938e7e)
     }
   }
 }
 return f
}

// Close the gap between the dry land mesh (-0.024 m) and the estuary
// (-1.7 m). Stay on the coast polyline, without changing any water area.
function inletFace(){
 const f=new Form(),rng=random(543902198)
 const bands=[-.024,-.16,-.97,-1.25,-1.74],tint=[0x99998b,0x858277,0x62675f,0x424c42]
 for(let i=1;i<inlet.length;i++){
   const a=inlet[i-1],b=inlet[i],n=Math.ceil(distance(a,b)/1.55)
   const pos=(k:number,h:number):V=>[mix(a[0],b[0],k/n),h,mix(a[1],b[1],k/n)]
   for(let j=0;j<n;j++)for(let l=0;l<4;l++){
     const y=bands[l],z=bands[l+1]
     f.quad(pos(j,y),pos(j+1,y),pos(j+1,z),pos(j,z),tint[l],.83+.22*rng())
   }
 }
 return f
}

function beds(layout:Planting){
 const f=new Form(),rng=random(1312959441)
 // Keep the planted edge 8 mm on the land side, including after float32 upload.
 const bank=inlet.slice(1,9).map(([x,z]):Point=>[x,z+.008])
 const rim=[...trail.slice(7,15).map((_,i)=>flank(i+7,-1.22)),...bank]
 area(f,scrub,-.017,0x809258)
 area(f,rim,-.017,0x849958)
 // Irregular overlapping groups of low, shade-tolerant growth. The floor
 // remains visible between groups. Leave the path approach at eye level open.
 function clump(x:number,z:number,r:number,h:number){
   const ink=[0x75934f,0x6a874b,0x7d924d,0x829c66][Math.floor(4*rng())]
   const crown=f.vertex([x,.98*h,z],ink,1.33)
   const bottom:number[]=[],shoulder:number[]=[]
   const phase=tau*rng()
   for(let i=0;i<9;i++){
     const a=phase+i*tau/9,d=(.72+.27*rng())*r,u=Math.cos(a)*d,v=Math.sin(a)*d
     bottom.push(f.vertex([x+u,-.02,z+v],ink,.54))
     shoulder.push(f.vertex([x+u*.68,(.5+.47*rng())*h,z+v*.68],ink,.87+.28*rng()))
   }
   for(let i=0;i<9;i++){
     const j=(i+1)%9
     f.tri(bottom[j],bottom[i],shoulder[i]);f.tri(shoulder[i],shoulder[j],bottom[j])
     f.tri(shoulder[j],shoulder[i],crown)
   }
 }
 for(let i=0;i<245;i++){
   const x=-1369+70*rng(),z=305.7+60*rng(),r=.77+2.48*rng()
   if(contains(x,z,scrub)&&clearance(scrub,x,z,true)>r&&layout.clear(x,z))clump(x,z,r,.38+.73*rng())
 }
 for(let i=7;i<14;i++){
   const a=trail[i],b=trail[i+1],len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
   for(let j=.68+rng();j<len;j+=.83+.72*rng()){
     const s=2.43+2.64*rng(),x=a[0]+j*u+s*v,z=a[1]+j*v-s*u
     if(!contains(x,z,rim)||!layout.clear(x,z)||clearance(rim,x,z,true)<.98)continue
     if(rng()<.52)layout.leafy.push([x,z])
     else clump(x,z,.54+.44*rng(),.21+.36*rng())
   }
 }
 return f
}

function grit(){
 const n=128,pixels=new Uint8Array(n*n*4),rng=random(9177)
 for(let i=0;i<pixels.length;i+=4){
   pixels[i]=pixels[i+1]=pixels[i+2]=Math.floor(104+48*rng())
   pixels[i+3]=255
 }
 const grain=new DataTexture(pixels,n,n)
 grain.wrapS=grain.wrapT=RepeatWrapping
 grain.minFilter=LinearMipmapLinearFilter;grain.magFilter=LinearFilter
 grain.generateMipmaps=true;grain.needsUpdate=true
 return grain
}

/** Append before public-walks builds its shared grove, foliage and root shadows.
 * Ownership of all meshes, colliders and disposal stays with public-walks. */
export function addLakesideLink(root:Group,data:Scenery,layout:Planting){
 if(!matches(data))return
 canopy(layout)
 const build=(f:Form,name:string)=>{
   const mesh=new Mesh(groundUV(f.geometry()),new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.9}))
   mesh.name='Nam Van · '+name;mesh.receiveShadow=true
   root.add(mesh)
   return mesh
 }
 const walk=build(paving(),'green corridor approach'),edge=build(inletFace(),'inlet edge')
 const low=build(beds(layout),'low planting')
 coatGarden(low.geometry,low.material)
 const bank=groundRange(640,1000,walk,edge),shrubs=groundRange(500,690,low)
 walk.material.bumpMap=grit();walk.material.bumpScale=.014
 return {update({x,z}:Position,night:number,wet:number){
   const d=Math.hypot(x+1236,z-342)
   bank(d);shrubs(d)
   walk.material.roughness=.89-.48*wet
   low.material.roughness=.94-.19*wet
   edge.material.roughness=.82-.34*wet
   edge.material.color.setScalar(1-.12*night-.18*wet)
   low.material.color.setScalar(1-.19*wet)
   walk.material.color.setScalar(1-.26*wet)
 }}
}
