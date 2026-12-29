import {Vector3,type Mesh,type Quaternion,type SkinnedMesh} from 'three'

// Orthographic coordinates at the prop centre. The third component is depth
// along the incoming path, the other two span a plane normal to that path.
const cell=28,side=48,mid=side/2
const index=(v:number)=>Math.max(0,Math.min(side-1,Math.floor(v*cell)+mid))

function surface(mesh:Mesh,position:Vector3,dir:Vector3,orientation?:Quaternion){
  const count=mesh.geometry.attributes.position.count
  const heads=new Int32Array(side*side).fill(-1),next=new Int32Array(count)
  const xyz=new Float32Array(count*3),v=new Vector3()
  for(let j=0;j<count;j++){
    mesh.getVertexPosition(j,v)
    if(orientation)v.multiply(mesh.scale).applyQuaternion(orientation)
    else v.applyMatrix4(mesh.matrixWorld).sub(position)
    const x=v.x*dir.z-v.z*dir.x,y=v.y,k=index(x)+side*index(y)
    xyz[j*3]=x;xyz[j*3+1]=y;xyz[j*3+2]=v.x*dir.x+v.z*dir.z
    next[j]=heads[k];heads[k]=j
  }
  return {xyz,indices:mesh.geometry.index!.array,heads,next}
}
type Surface=ReturnType<typeof surface>

// Interpolate the depth of each covering triangle at the other shape's
// projected vertices. A negative separation means the solver let the angled
// rim through the skin. Both sides matter for hollow or slotted objects.
function separation(vertices:Surface,faces:Surface,sign:number,gap:number,contact?:Vector3){
  const {xyz:p,heads,next}=vertices,{xyz:v,indices}=faces
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const x=v[a],y=v[a+1],bx=v[b]-x,by=v[b+1]-y,cx=v[c]-x,cy=v[c+1]-y
    const den=bx*cy-cx*by
    if(Math.abs(den)<1e-12)continue
    const x0=index(Math.min(x,v[b],v[c])),x1=index(Math.max(x,v[b],v[c]))
    const y0=index(Math.min(y,v[b+1],v[c+1])),y1=index(Math.max(y,v[b+1],v[c+1]))
    for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
      for(let j=heads[row*side+col];j>=0;j=next[j]){
        const k=j*3,u=p[k]-x,w=p[k+1]-y,s=(u*cy-w*cx)/den
        if(s<0||s>1)continue
        const t=(w*bx-u*by)/den
        if(t<0||s+t>1)continue
        const z=v[a+2]*(1-s-t)+v[b+2]*s+v[c+2]*t
        const distance=sign*(z-p[k+2])
        if(distance<gap){
          gap=distance
          // Keep the point on the resident, not the uncorrected prop.
          // It can be either a projected vertex or an interior triangle point.
          contact?.set(p[k],p[k+1],sign<0?p[k+2]:z)
        }
      }
    }
  }
  return gap
}

export function impactSurface(prop:Mesh,skin:SkinnedMesh,dir:Vector3){
  if(!skin.geometry.index||!prop.geometry.index)return
  skin.parent?.updateWorldMatrix(true,false)
  skin.updateMatrixWorld(true)
  const person=surface(skin,prop.position,dir)
  return (orientation:Quaternion,contact?:Vector3)=>{
    const object=surface(prop,prop.position,dir,orientation)
    const first=separation(person,object,-1,Infinity,contact)
    const gap=separation(object,person,1,first,contact)
    if(contact&&Number.isFinite(gap)){
      const {x,y,z}=contact
      contact.set(x*dir.z+z*dir.x,y,z*dir.z-x*dir.x).add(prop.position)
    }
    return gap
  }
}
