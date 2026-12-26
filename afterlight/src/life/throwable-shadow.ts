import {BufferGeometry,DynamicDrawUsage,Float32BufferAttribute,Mesh,MeshBasicMaterial,Vector3} from 'three'
import type {StreetProp} from './throwable-motion.ts'

/** One indexed mesh for the moving contact patches. Sample the actual
 * landing, including lowered kerbs. Never darken the old pickup position. */
export function contactShade(items:StreetProp[],ground:(x:number,z:number)=>number|undefined,compact=false){
  const sides=14,radii=[.006,.48,.73,1],falloff=[.54,.358,.112,0],count=sides*radii.length
  const g=new BufferGeometry(),indices:number[]=[]
  const xyz=new Float32BufferAttribute(new Float32Array(3*count*items.length),3)
  const rgba=new Float32BufferAttribute(new Float32Array(4*count*items.length),4)
  xyz.setUsage(DynamicDrawUsage);rgba.setUsage(DynamicDrawUsage)
  for(let k=0;k<items.length;k++)for(let j=1;j<radii.length;j++)for(let i=0;i<sides;i++){
    const a=k*count+(j-1)*sides+i,b=a-i+(i+1)%sides
    indices.push(a,b,a+sides,b,b+sides,a+sides)
  }
  g.setAttribute('position',xyz);g.setAttribute('color',rgba);g.setIndex(indices)
  const mat=new MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,
    polygonOffset:true,polygonOffsetFactor:-.8,polygonOffsetUnits:-1})
  const mesh=new Mesh(g,mat),axis=new Vector3()
  mesh.name='throwable:contact';mesh.renderOrder=1
  let drawn=-1
  const history=items.map(()=>({item:undefined as StreetProp|undefined,p:new Vector3(0,Infinity,0),q:items[0].mesh.quaternion.clone(),held:false}))
  function update(){
    let dirty=false,slots=0
    for(const item of items){
      if(compact&&!item.mesh.visible)continue
      const k=slots++
      const {half,position:p,mesh:{quaternion:q}}=item,prev=history[k],held=item.state==='held'&&!item.reserved
      if(item===prev.item&&held===prev.held&&prev.p.equals(p)&&prev.q.equals(q))continue
      dirty=true;prev.item=item;prev.held=held;prev.p.copy(p);prev.q.copy(q)
      const y=ground(p.x,p.z)??0
      let rx=0,ry=0,rz=0
      for(let a=0;a<3;a++){
        axis.set(0,0,0).setComponent(a,half.getComponent(a)).applyQuaternion(q)
        rx+=axis.x*axis.x;ry+=Math.abs(axis.y);rz+=axis.z*axis.z
      }
      const extra=Math.min(.16,Math.max(0,p.y-ry-y)*.25)
      const power=held?0:Math.max(0,1-5.56*extra)
      const width=Math.sqrt(rx)*1.67+.039+extra,depth=Math.sqrt(rz)*1.67+.039+extra
      for(let i=0;i<sides;i++){
        const t=2*Math.PI*i/sides,dx=Math.cos(t)*width,dz=Math.sin(t)*depth
        for(let j=0;j<radii.length;j++){
          const n=k*count+j*sides+i,x=p.x+radii[j]*dx,z=p.z+radii[j]*dz,sample=ground(x,z)??0
          const onFloor=Math.abs(sample-y)<.032
          xyz.setXYZ(n,x,(onFloor?sample:y)+.009,z)
          rgba.setXYZW(n,.014,.011,.009,onFloor?falloff[j]*power:0)
        }
      }
    }
    if(drawn!==slots){
      drawn=slots;mesh.visible=slots>0;g.setDrawRange(0,slots*sides*(radii.length-1)*6)
    }
    if(dirty){xyz.needsUpdate=true;rgba.needsUpdate=true;g.computeBoundingSphere()}
  }
  update()
  return {mesh,update,dispose(){g.dispose();mat.dispose()}}
}
