import {BufferGeometry,Color,Float32BufferAttribute,Uint16BufferAttribute,Vector3} from 'three'

export type Point=[number,number,number]
export type Rail=[number,number,number,number?,number?]
export type Quality=0|1|2
export const pi=Math.PI,tau=2*pi
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
export const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
export const power=(n:number,p:number)=>Math.sign(n)*Math.abs(n)**p
export function sample(n:number,fn:(t:number)=>Point){return Array.from({length:n+1},(_,i)=>fn(i/n))}
export function hash(n:number){
  n=Math.imul(n^n>>>16,0x7feb352d)
  n=Math.imul(n^n>>>15,0x846ca68b)
  return (n^n>>>16)>>>0
}
export function spline(keys:readonly [number,number][],z:number){
 let i=0
 while(i+2<keys.length && z>keys[i+1][0])i++
 const k=keys[i],l=keys[i+1],prev=keys[i-1]??k,next=keys[i+2]??l
 const d=l[0]-k[0],t=clamp((z-k[0])/d)
 const a=d*(l[1]-prev[1])/(l[0]-prev[0]),b=d*(next[1]-k[1])/(next[0]-k[0])
 return k[1]+t*(a+t*(3*(l[1]-k[1])-2*a-b+t*(2*(k[1]-l[1])+a+b)))
}
/** Retain corners and bound the deviation of small trim from its design rail.
 * A straight chrome strip only needs two stations, independent of lamp density. */
function simplify(points:Point[],tolerance:number):Point[]{
 if(points.length<=2)return points
 const out:Point[]=[points[0]]
 function visit(i:number,j:number){
   const [x,y,z]=points[i],[a,b,c]=points[j],u=a-x,v=b-y,w=c-z
   const l=u*u+v*v+w*w||1
   let max=tolerance*tolerance,index=-1
   for(let k=i+1;k<j;k++){
     const [a,b,c]=points[k],qx=a-x,qy=b-y,qz=c-z
     const t=clamp((qx*u+qy*v+qz*w)/l)
     const d=(qx-t*u)**2+(qy-t*v)**2+(qz-t*w)**2
     if(d>max){max=d;index=k}
   }
   if(index!==-1){visit(i,index);visit(index,j)}
   else out.push(points[j])
 }
 visit(0,points.length-1)
 return out
}
export const coat=-1,glass=-2
const slot=0x1000000
export const metal=(colour:number)=>colour+slot
export const satin=(colour:number)=>colour+slot*2
export const rubber=(colour:number)=>colour+slot*3
export const lens=(colour:number)=>colour+slot*4
export const rear=(colour:number)=>colour+slot*5
export const amber=(colour:number)=>colour+slot*6
export const bright=(colour:number)=>colour+slot*7
export const tyre=rubber(0x17191e),dark=rubber(0x11151a),seal=rubber(0x15191f)
export const silver=metal(0xc6cdd1),chrome=metal(0xe9eff2),alloy=satin(0x899198),under=0x0c1117
export const red=rear(0xad1120),pulse=rear(0xff5140),orange=amber(0xec8221)
export const smoked=lens(0x15212a),reflect=bright(0xe3f3ff)
const lookup=new Map<number,Color>()
function colour(hex:number){
 const c=lookup.get(hex)
 if(c)return c
 const value=new Color(hex)
 lookup.set(hex,value)
 return value
}

class Stream{
 positions:number[]=[]
 colours:number[]=[]
 uv:number[]=[]
 indices:number[]=[]
 add(p:Point,c:Color,brightness:number,k:number){
  const n=this.positions.length/3
  this.positions.push(p[0],p[1],p[2]);this.colours.push(c.r*brightness,c.g*brightness,c.b*brightness)
  this.uv.push((k+.5)/8,.5)
  return n
 }
 finish(mapped=false){
  if(!this.indices.length)return null
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(this.positions,3))
  g.setAttribute('color',new Float32BufferAttribute(this.colours,3))
  // Only the trim samples the 8-slot finish table. Integer UVs keep
  // every sample at the same texel, leaving room for distinct LOD shells.
  if(mapped)g.setAttribute('uv',new Uint16BufferAttribute(this.uv.map(t=>Math.round(t*65535)),2,true))
  g.setIndex(this.indices)
  g.computeVertexNormals()
  g.computeBoundingBox();g.computeBoundingSphere()
  return g
 }
}

export type Part='coat'|'trim'|'glass'
export const sectors=['coat','trim','glass'] as const
/** Build each curved patch once per archetype. RGB stays in linear light;
 * the shared UV chooses a numerical finish, never a photograph or badge. */
export class Loft {
 readonly q:Quality
 readonly fine:boolean
 readonly mid:boolean
 private sheets:Record<Part,Stream>={coat:new Stream(),trim:new Stream(),glass:new Stream()}
 private transform?: (p:Point)=>Point
 constructor(q:Quality){this.q=q;this.fine=q===2;this.mid=q>0}
 count(far:number,mid:number,near:number){return this.fine?near:this.mid?mid:far}
 map(fn?: (p:Point)=>Point){this.transform=fn}
 private layer(ink:number){
    if(ink===coat)return this.sheets.coat
    if(ink===glass&&this.fine)return this.sheets.glass
    return this.sheets.trim
 }
 private tone(ink:number){
   return ink===coat?colour(0xffffff):ink===glass?colour(this.fine?0x3c5766:0x283b4c):colour(ink%slot)
 }
 grid(ink:number,nu:number,nv:number,fn:(u:number,v:number,i:number,j:number)=>Point,wrap=false,
   shade?:(u:number,v:number)=>number){
   const s=this.layer(ink),start=s.positions.length/3,cols=wrap?nu:nu+1
   const c=this.tone(ink),finish=ink===glass?4:Math.max(0,Math.floor(ink/slot))
   for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){
     const u=i/nu,v=j/nv,p=fn(u,v,i,j)
     s.add(this.transform?this.transform(p):p,c,shade?shade(u,v):1,finish)
     if(j && (wrap||i<nu)){
       const a=start+(j-1)*cols+i,b=start+(j-1)*cols+(i+1)%cols
       s.indices.push(a,b,b+cols,a,b+cols,a+cols)
     }
   }
 }
 /** Cross section as two local radii, centred independently at each station. */
 shell(ink:number,axis:'x'|'y'|'z',rails:Rail[],n=this.count(8,12,24),exponent=.66,close=true){
   const s=this.layer(ink),first=s.positions.length/3
   const xyz=(h:number,a:number,b:number):Point=>axis==='y'?[a,h,b]:axis==='z'?[a,b,h]:[h,a,b]
   this.grid(ink,n,rails.length-1,(u,_v,_i,j)=>{
     const [h,ra,rb,ca=0,cb=0]=rails[j]
     return xyz(h,(ca+ra*power(Math.cos(tau*u),exponent)),cb+rb*power(Math.sin(tau*u),exponent))
   },true)
   if(!close)return
   for(const edge of [0,rails.length-1]){
     const [h,,,ca=0,cb=0]=rails[edge]
     const mid=xyz(h,ca,cb)
     const center=s.add(this.transform?this.transform(mid):mid,this.tone(ink),1,ink<0?0:Math.floor(ink/slot))
     const k=first+edge*n
     for(let i=0;i<n;i++){
       const a=k+i,b=k+(i+1)%n
       if(edge===0)s.indices.push(center,b,a)
       else s.indices.push(center,a,b)
     }
   }
 }
 oval(ink:number,center:Point,radii:Point,n=this.count(7,9,14),exp=1){
   const [x,y,z]=center,[a,b,c]=radii
   if(!this.fine)n=Math.min(n,this.mid?8:6)
   const rails:Rail[]=[],steps=this.count(2,3,Math.max(a,b,c)<.023?4:7)
   for(let j=0;j<=steps;j++){
     const t=(j/steps-.5)*(pi-.085)
     const r=power(Math.cos(t),exp)
     rails.push([y+b*power(Math.sin(t),exp),a*r,c*r,x,z])
   }
   this.shell(ink,'y',rails,n,exp)
 }
 pad(ink:number,p:Point,size:Point,round=.13,n=this.count(8,12,16)){
   const [x,y,z]=p,a=size[0]*.5,b=size[1]*.5,c=size[2]*.5
   const e=Math.min(a,b,c)*Math.min(.82,round*2.38)
   this.shell(ink,'y',[[y-b,a-e,c-e,x,z],[y-b+e,a,c,x,z],[y+b-e,a,c,x,z],[y+b,a-e,c-e,x,z]],n,round+.07)
 }
 /** Transport a frame along a polyline, so curved hoops and hoses have no kinks at axis changes. */
 path(ink:number,points:Point[],radius:number,rings=this.count(4,5,7),radiusEnd=radius,tone=1){
   points=simplify(points,this.count(.009,.0048,.00048))
   if(!this.fine)rings=Math.min(rings,this.mid?4:3)
   const a=new Vector3(),b=new Vector3(),tangent=new Vector3(),x=new Vector3(),y=new Vector3()
   const last=points.length-1
   this.grid(ink,rings,last,(u,v,i,j)=>{
     if(!i){
       tangent.subVectors(b.fromArray(points[Math.min(last,j+1)]),a.fromArray(points[Math.max(0,j-1)])).normalize()
       if(!j){
         if(Math.abs(tangent.y)<.91)x.set(0,1,0)
         else x.set(0,0,1)
       }
       x.addScaledVector(tangent,-x.dot(tangent)).normalize()
       y.crossVectors(tangent,x).normalize()
     }
     const p=points[j],r=mix(radius,radiusEnd,v)
     const m=r*Math.cos(tau*u),n=r*Math.sin(tau*u)
     return [p[0]+x.x*m+y.x*n,p[1]+x.y*m+y.y*n,p[2]+x.z*m+y.z*n]
   },true,tone===1?undefined:()=>tone)
 }
 rod(ink:number,a:Point,b:Point,r:number,r1=r,n=this.count(4,6,9)){this.path(ink,[a,b],r,n,r1)}
 torus(ink:number,axis:'x'|'y'|'z',center:Point,r:number,w:number,n=this.count(10,16,26),m=this.count(3,5,7)){
   const [x,y,z]=center
   this.grid(ink,n,m,(u,v)=>{
     const a=(r+w*Math.cos(tau*v))*Math.cos(tau*u),b=(r+w*Math.cos(tau*v))*Math.sin(tau*u),c=w*Math.sin(tau*v)
     if(axis==='x')return [x+c,y+a,z+b]
     if(axis==='y')return [x+a,y+c,z+b]
     return [x+a,y+b,z+c]
   },true)
 }
 finish(){return {coat:this.sheets.coat.finish(),trim:this.sheets.trim.finish(true),glass:this.sheets.glass.finish()}}
}
