import {Box3,BufferGeometry,Float32BufferAttribute,Sphere} from 'three'
/** A street is put together while the player drives through the one before. Most
 * of the time that took went into asking for every corner of every triangle by a
 * call of its own. The same sums, straight from the arrays; any geometry of an
 * unusual kind still goes the long way round. */
const slowNormals=BufferGeometry.prototype.computeVertexNormals,slowSphere=BufferGeometry.prototype.computeBoundingSphere
type Plain={array:ArrayLike<number>&{length:number};itemSize:number;count:number;normalized:boolean;isInterleavedBufferAttribute?:boolean;isGLBufferAttribute?:boolean}
const plain=(a:unknown,size=3):a is Plain=>{const q=a as Plain|null|undefined;return !!q&&!q.isInterleavedBufferAttribute&&!q.isGLBufferAttribute&&!q.normalized&&q.itemSize===size}
const floats=(a:unknown):a is Plain&{array:Float32Array}=>plain(a)&&a.array instanceof Float32Array

export function vertexNormals(this:BufferGeometry){
  const P=this.attributes.position as unknown,I=this.index as unknown,old=this.attributes.normal as unknown
  if(!floats(P)||I&&!plain(I,1)||old&&!floats(old))return slowNormals.call(this)
  let N=this.attributes.normal as Float32BufferAttribute|undefined
  if(!N||N.count!==P.count){N=new Float32BufferAttribute(new Float32Array(P.count*3),3);this.setAttribute('normal',N)}
  else (N.array as Float32Array).fill(0)
  const p=P.array,n=N.array as Float32Array,ix=(I as Plain|null)?.array,count=ix?(I as Plain).count:P.count
  for(let i=0;i<count;i+=3){
    const a=(ix?ix[i]!:i)*3,b=(ix?ix[i+1]!:i+1)*3,c=(ix?ix[i+2]!:i+2)*3
    const bx=p[b]!,by=p[b+1]!,bz=p[b+2]!,ux=p[c]!-bx,uy=p[c+1]!-by,uz=p[c+2]!-bz,vx=p[a]!-bx,vy=p[a+1]!-by,vz=p[a+2]!-bz
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    // Read before writing, as the long way does: a folded triangle counts its corner once.
    const ax=n[a]!+x,ay=n[a+1]!+y,az=n[a+2]!+z,dx=n[b]!+x,dy=n[b+1]!+y,dz=n[b+2]!+z,ex=n[c]!+x,ey=n[c+1]!+y,ez=n[c+2]!+z
    n[a]=ax;n[a+1]=ay;n[a+2]=az;n[b]=dx;n[b+1]=dy;n[b+2]=dz;n[c]=ex;n[c+1]=ey;n[c+2]=ez
  }
  for(let i=0;i<n.length;i+=3){const x=n[i]!,y=n[i+1]!,z=n[i+2]!,k=1/(Math.sqrt(x*x+y*y+z*z)||1);n[i]=x*k;n[i+1]=y*k;n[i+2]=z*k}
  N.needsUpdate=true
}
const box=new Box3()
export function boundingSphere(this:BufferGeometry){
  const P=this.attributes.position as unknown
  if(!floats(P)||!P.count||this.morphAttributes.position)return slowSphere.call(this)
  const p=P.array,end=P.count*3,{min,max}=box.makeEmpty()
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity,far=0
  for(let i=0;i<end;i+=3){
    const x=p[i]!,y=p[i+1]!,z=p[i+2]!
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z
  }
  min.set(x0,y0,z0);max.set(x1,y1,z1)
  const c=box.getCenter((this.boundingSphere??=new Sphere()).center)
  for(let i=0;i<end;i+=3){const x=p[i]!-c.x,y=p[i+1]!-c.y,z=p[i+2]!-c.z,d=x*x+y*y+z*z;if(!(d<=far))far=d}
  // Let the long way report what is wrong with it.
  if(Number.isNaN(far))return slowSphere.call(this)
  this.boundingSphere.radius=Math.sqrt(far)
}
export function quickenGeometry(){BufferGeometry.prototype.computeVertexNormals=vertexNormals;BufferGeometry.prototype.computeBoundingSphere=boundingSphere}
