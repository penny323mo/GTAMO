/** Original geometry. Footprints © OpenStreetMap contributors, ODbL 1.0.
 * See design/roma/lake-pavilions.md for the site photographs and estimates. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Envelope,MappedBuilding} from '../city/footprint.ts'
import type {Point} from '../world/types.ts'
import {Form,tau,type V} from './furnish-form.ts'

const shedId=640261101,bowlId=960062015
const barn:Point[]=[[-1388.73,367.63],[-1383.08,385.28],[-1439.24,402.9],[-1444.88,385.23]]
const bowl:Point[]=[
 [-1701.02,297.54],[-1698.44,295.02],[-1696.85,291.78],[-1696.42,288.2],[-1697.2,284.67],
 [-1699.11,281.59],[-1701.93,279.31],[-1705.35,278.09],[-1708.97,278.05],[-1712.26,279.13],
 [-1715.04,281.21],[-1717.01,284.06],[-1717.96,287.37],[-1717.82,290.84],[-1716.58,294.06],
 [-1714.38,296.75],[-1711.43,298.6],[-1707.9,299.44],[-1704.29,299.07],
]
const {cos,sin,hypot}=Math
const same=(p:MappedBuilding['points'],q:Point[])=>p.length===q.length&&p.every(([x,z],i)=>x===q[i][0]&&z===q[i][1])

export function lakeShell(b:MappedBuilding&{pt?:string}){
 if(b.id!==shedId&&b.id!==bowlId)return
 if(b.kind!=='yes'||b.base!==0||b.height!==null||b.levels!==null||b.heightSource!=='unknown'||b.zh||b.pt)return
 if(b.id===shedId){if(same(b.points,barn))return 'shed' as const}
 else if(same(b.points,bowl))return 'bowl' as const
}

const cx=-1707.22866,cz=288.68908,stage=2.08
// The central circle is the only horizontal cap. The same 32-sided casting
// fits both generic envelope batches. The surrounding terraces stay resident.
export function addBowl(shell:Envelope,points:Point[]){
 if(!same(points,bowl)&&!same(points,bowl.slice().reverse()))return
 const circle=(r:number)=>Array.from({length:32},(_,i):Point=>[cx+r*cos(-i*tau/32),cz+r*sin(-i*tau/32)])
 const foot=circle(2.63),deck=circle(2.72)
 shell.walls(foot,-.025,stage-.18,0x8a8379)
 shell.walls(deck,stage-.18,stage,0xc9c5b8)
 shell.cap(deck,stage,true,0x797e7b)
}

function finish(parent:Group,f:Form,title:string,metalness:number,roughness:number){
 const mat=new MeshStandardMaterial({vertexColors:true,metalness,roughness,side:DoubleSide})
 const m=new Mesh(f.geometry(),mat)
 m.name=title;m.receiveShadow=true;parent.add(m)
 return m
}

// From the road the tall side is an open, shaded ventilation belt above
// corrugated panelling. Interpolate both surveyed long edges independently.
function busShed(root:Group){
 const body=new Form(),roof=new Form(),detail=new Form()
 const steel=0x305985,deep=0x234373,white=0xc1caca,rail=0x6a7c88
 const [a,b,c,d]=barn,len=58.85,half=9.26,eave=6.97,ridge=8.92
 const at=(x:number,y:number,z:number):V=>{
   // A 10 mm clearance keeps Float32 eaves inside the original parcel.
   const u=(.01+x*(1-.02/len))/len,v=.5+.5*z*(1-.01/half)/half
   const axis=(k:number)=>((1-u)*a[k]+u*d[k])*(1-v)+((1-u)*b[k]+u*c[k])*v
   return [axis(0),y,axis(1)]
 }
 function member(f:Form,x:number,y:number,z:number,w:number,h:number,l:number,color:number){
   const p=(i:number,j:number,k:number)=>at(x+i*w*.5,y+j*h*.5,z+k*l*.5)
   for(const s of [1,-1]){
     f.quad(p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1),color)
     f.quad(p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1),color)
     f.quad(p(-1,-1,s),p(-1,1,s),p(1,1,s),p(1,-1,s),color)
   }
 }
 const pitch=(z:number)=>ridge-(ridge-eave)*Math.abs(z)/half
 const trim=.19,span=len-2*trim,bays=10
 for(const s of [-1,1]){
   // Double slope with folded metal edge, soffit, and real standing seams.
   const tile=(x:number,z:number,h=0)=>at(x,pitch(z)+h,z*s)
   for(let i=0;i<40;i++){
     const l=i*len/40,r=(i+1)*len/40
     roof.quad(tile(l,0),tile(l,half),tile(r,half),tile(r,0),i%3?0x2b63af:0x316cb7)
     if(i>0)detail.pipe(tile(l,.07,.014),tile(l,half-.07,.014),.036,.036,0x588ac5,4,false)
   }
   roof.quad(tile(0,0,-.21),tile(len,0,-.21),tile(len,half,-.21),tile(0,half,-.21),0x30415a)
   roof.quad(tile(0,half),tile(len,half),tile(len,half,-.48),tile(0,half,-.48),0x1d4785)
   for(const x of [0,len]){
     roof.quad(tile(x,0),tile(x,half),tile(x,half,-.235),tile(x,0,-.235),deep)
   }
   const z=s*(half-.31)
   member(body,len*.5,.17,z,span,.36,.3,0x737e80)
   member(body,len*.5,1.86,z,span,3.08,.115,white)
   for(const y of [.44,3.43,6.46])member(body,len*.5,y,z,span,.156,.216,steel)
   for(let i=0;i<=bays;i++){
     const x=trim+span*i/bays
     member(body,x,3.29,z,.198,6.66,.26,steel)
     if(i===bays)continue
     const r=x+span/bays
     for(let k=1;k<5;k++){
       const xx=x+(r-x)*k/5
       member(detail,xx,4.97,z,.052,3.01,.075,steel)
     }
     for(let k=1;k<=14;k++){
       const xx=x+(r-x)*k/15
       detail.pipe(at(xx,.53,z+s*.06),at(xx,3.34,z+s*.06),.026,.026,0x9bafb9,4,false)
     }
     if(i===0||i===bays-1){
       detail.pipe(at(x,3.46,z),at(r,6.43,z),.061,.061,rail,5,false)
       detail.pipe(at(x,6.43,z),at(r,3.46,z),.061,.061,rail,5,false)
     }
   }
 }
 for(const x of [trim,len-trim]){
   member(body,x,1.71,0,.21,3.47,2*half-.62,white)
   for(const y of [.31,3.43,6.47])member(body,x,y,0,.25,.157,2*half-.55,deep)
   for(let i=1;i<9;i++)member(detail,x,4.96,(half-.31)*(i/4-1),.12,2.94,.098,steel)
   for(const s of [-1,1]){
     const q=(z:number,y:number)=>at(x,y,s*z)
     roof.quad(q(0,6.43),q(half-.21,6.43),q(half-.21,6.81),q(0,ridge-.165),0x2858a0)
     for(let i=1;i<19;i++){
       const z=(half-.25)*i/19
       detail.pipe(q(z,6.45),q(z,pitch(z)-.209),.028,.028,0x3d71a9,4,false)
     }
   }
 }
 for(let i=0;i<=bays;i++){
   const x=trim+span*i/bays
   member(body,x,6.26,0,.16,.195,2*half-.49,deep)
   for(let j=0;j<12;j++){
     const za=(j-6)*1.48,zb=za+1.48
     const q=(k:number,z:number)=>at(x,k%2?pitch(z)-.25:6.32,z)
     body.pipe(q(j,za),q(j+1,zb),.074,.074,rail,4,false)
   }
 }
 detail.pipe(at(.03,ridge,0),at(len-.03,ridge,0),.095,.095,0x487bb7,6,false)
 const shell=finish(root,body,'車棚 · base and trusses',.24,.58)
 const steelRoof=finish(root,roof,'車棚 · folded roof',.37,.46)
 const fine=finish(root,detail,'車棚 · seams and mullions',.33,.47)
 return (p:Vector3,night:number,wet:number)=>{
   const d=hypot(p.x+1414,p.z-385.26)
   fine.visible=d<(fine.visible?205:178)
   shell.castShadow=steelRoof.castShadow=d<98
   steelRoof.material.roughness=.47-wet*.249
   steelRoof.material.envMapIntensity=1.022-.37*night
   shell.material.roughness=.6-wet*.28
   fine.material.roughness=.51-wet*.239
 }
}

// High edge faces the roundabout. The main opening looks back towards the
// square, along the inward normal of the two-sided green strip 960062013.
function whiteBowl(root:Group){
 const outer=new Form(),seats=new Form(),joint=new Form()
 const unit=Math.PI/180,axis=-.253
 const at=(angle:number,r:number,h:number):V=>[cx+cos(angle+axis)*r,h,cz+sin(angle+axis)*r]
 const head=(a:number)=>5.31+1.23*cos(a)
 const stone=0xeeeae0,lip=0xf5f3e6,shadow=0xaca99e
 const sweep=(a:number,b:number,n:number,fn:(a:number,b:number)=>void)=>{
   for(let i=0;i<n;i++)fn(a+(b-a)*i/n,a+(b-a)*(i+1)/n)
 }
 const iso=(f:Form,a:number,b:number,r:number,s:number,y:number,h:number,col:number)=>
   f.quad(at(a,r,y),at(b,r,y),at(b,s,h),at(a,s,h),col)
 const start=-108*unit,end=108*unit
 sweep(start,end,54,(a,b)=>{
   const profile=(u:number):V[]=>[
     at(u,2.56,.06),at(u,5.74,.92+.22*cos(u)),at(u,8.53,2.62+.63*cos(u)),
     at(u,10.43,head(u)-.21),at(u,10.43,head(u)),at(u,9.91,head(u)-.03),at(u,9.28,4.16),
   ]
   const m=profile(a),n=profile(b)
   for(let k=1;k<m.length;k++)outer.quad(m[k-1],n[k-1],n[k],m[k],k<3?0xc3bdab:k===5?lip:stone)
   if(a===start||Math.abs(b-end)<1e-6){
     const t=a===start?a:b
     // Close only the cut surface. A fan from inside the section avoids
     // coplanar end panels and never spans the wedge open to the plaza.
     const section=profile(t)
     section.push(at(t,2.72,stage))
     const center=outer.vertex(at(t,6.31,2.27),shadow)
     const indices=section.map(q=>outer.vertex(q,shadow))
     for(let i=0;i<indices.length;i++)outer.tri(center,indices[i],indices[(i+1)%indices.length])
   }
   for(let k=0;k<8;k++){
     const r=2.72+k*.82,h=stage+k*.26
     iso(seats,a,b,r,r,h,h+.26,k%2?0xb4b4ac:0xbfbcb3)
     iso(seats,a,b,r,r+.82,h+.26,h+.26,k%2?0xe3dfd5:0xdddacf)
     iso(joint,a,b,r,r+.048,h+.272,h+.272,lip)
   }
   // A dark expansion joint just below the inclined coping.
   joint.pipe(at(a,10.403,head(a)-.198),at(b,10.403,head(b)-.198),.04,.04,0xbab6a9,4,false)
 })
 // Radial dividers grow into separated, cantilevered fingers around the
 // open sector. Their box sections have distinct soffits and end faces.
 function rib(t:number,front:boolean){
   const width=front?.34:.176
   const edge=(r:number,h:number,s:number):V=>{
     const p=at(t,r,h)
     return [p[0]-s*width*sin(t+axis),h,p[2]+s*width*cos(t+axis)]
   }
   const stations=front?[[2.57,2.02,.92],[5.48,2.41,1.27],[8.33,3.17,2.57],[10.36,head(t),head(t)-.47]]
     :[[2.7,2.46,2.06],[9.31,4.63,3.97],[10.21,head(t)+.05,head(t)-.34]]
   const ring=stations.map(([r,h,k])=>[edge(r,h,-1),edge(r,h,1),edge(r,k,1),edge(r,k,-1)])
   for(let j=1;j<ring.length;j++){
     const a=ring[j-1],b=ring[j]
     for(let i=0;i<4;i++){
       const k=(i+1)%4
       outer.quad(a[i],b[i],b[k],a[k],i===0?lip:i===2?shadow:0xd6d1c5)
     }
   }
   for(const m of [ring[0],ring[ring.length-1]])outer.quad(m[0],m[1],m[2],m[3],stone)
 }
 for(let i=-3;i<=3;i++)rib(i*36*unit,false)
 for(const s of [-1,1])for(const angle of [127,147,165])rib(s*angle*unit,true)
 // Six shallow approach steps and the long narrow spine remain inside the
 // mapped perimeter. This module does not apply any terrain elevation.
 function slab(r:number,s:number,left:number,right:number,low:number,high:number,color:number){
   const q=(x:number,y:number,z:number):V=>[cx-x*cos(axis)-z*sin(axis),y,cz-x*sin(axis)+z*cos(axis)]
   outer.quad(q(r,high,left),q(r,high,right),q(s,high,right),q(s,high,left),color)
   outer.quad(q(s,low,left),q(s,high,left),q(s,high,right),q(s,low,right),shadow)
   for(const v of [left,right])outer.quad(q(r,low,v),q(r,high,v),q(s,high,v),q(s,low,v),0xcec9bc)
 }
 for(let i=0;i<6;i++)slab(10.33-(i+1)*.36,10.33-i*.36,-.81,.81,-.019,.175*(i+1),stone)
 for(const s of [-1,1]){
   const a=2.64,b=8.19
   const p=(u:number,k:number,y:number)=>at(Math.PI+s*k/u,u,y)
   outer.quad(p(a,0,stage),p(a,.73,stage),p(b,.73,1.05),p(b,0,1.05),lip)
   outer.quad(p(a,.73,.24),p(a,.73,stage),p(b,.73,1.05),p(b,.73,.15),shadow)
 }
 const body=finish(root,outer,'白碗 · outer shell',.035,.8)
 const fan=finish(root,seats,'白碗 · seating',.022,.83)
 const joints=finish(root,joint,'白碗 · terrace edges',.095,.72)
 return (p:Vector3,night:number,wet:number)=>{
   const d=hypot(p.x-cx,p.z-cz)
   body.castShadow=fan.castShadow=d<92
   joints.visible=d<(joints.visible?208:186)
   body.material.roughness=.79-wet*.32
   body.material.envMapIntensity=1.12-.43*night
   fan.material.roughness=.82-wet*.34
   joints.material.roughness=.72-wet*.3
 }
}

export function createLakePavilions(buildings:readonly MappedBuilding[]){
 const root=new Group(),facades=new Set<number>()
 root.name='西灣湖廣場與觀光塔街'
 const updates:ReturnType<typeof busShed>[]=[]
 for(const id of [shedId,bowlId]){
   const list=buildings.filter(b=>b.id===id)
   if(!list.length||!list.every(b=>lakeShell(b)))continue
   const site=new Group()
   site.name=id===shedId?'觀光塔街 · 藍頂車棚':'西灣湖廣場 · 白碗'
   updates.push(id===shedId?busShed(site):whiteBowl(site))
   root.add(site);facades.add(id)
 }
 let disposed=false
 return Object.assign(root,{
   facades:facades as ReadonlySet<number>,
   update(p:Vector3,night:number,wet:number){
     if(!disposed)for(const update of updates)update(p,night,wet)
   },
   dispose(){
     if(disposed)return
     disposed=true
     root.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose()}})
     updates.length=0;root.removeFromParent();root.clear()
   },
 })
}
