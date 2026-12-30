import {DynamicDrawUsage,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,type BufferGeometry} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

export type Livery='orange'|'yellow'
export type Berth={x:number;z:number;yaw:number;livery:Livery}
/** Praceta de 1 de Outubro terminus, nose to the west. Their colliders stay with the street pack. */
export const berths:readonly Berth[]=[
  {x:-569,z:43,yaw:-Math.PI/2,livery:'orange'},{x:-556,z:43,yaw:-Math.PI/2,livery:'yellow'},{x:-543,z:43,yaw:-Math.PI/2,livery:'orange'},
]

/** Buses laid over at a terminus, built by tools/blender/bus.py. One draw per finish and livery. */
export class TerminusBuses extends Group{
  private finishes:MeshStandardMaterial[]=[]
  private parts:BufferGeometry[]=[]
  private last=-1
  constructor(scene:Group,list:readonly Berth[]=berths){
    super()
    this.name='terminus:buses'
    scene.updateMatrixWorld(true)
    scene.traverse(o=>{
      if(!(o instanceof Mesh))return
      const m=o.material as MeshStandardMaterial,row=list.filter(b=>o.name.startsWith(b.livery))
      this.parts.push(o.geometry)
      if(!this.finishes.includes(m)){this.finishes.push(m);for(const t of [m.map,m.emissiveMap])if(t)t.anisotropy=8}
      if(!row.length)return
      const mesh=new InstancedMesh(o.geometry,m,row.length),at=new Matrix4()
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      row.forEach((b,i)=>mesh.setMatrixAt(i,at.makeRotationY(b.yaw).setPosition(b.x,0,b.z)))
      mesh.name='terminus:'+o.name;mesh.receiveShadow=true;mesh.castShadow=m.name==='paint'
      mesh.computeBoundingSphere();this.add(mesh)
    })
  }
  update(eye:{x:number;z:number},night:number,wet:number){
    this.visible=berths.some(b=>Math.hypot(b.x-eye.x,b.z-eye.z)<420)
    const state=Math.round(night*50)*100+Math.round(wet*50)
    if(!this.visible||state===this.last)return
    this.last=state
    for(const m of this.finishes){
      const glass=m.name==='glass'
      m.emissiveIntensity=.12+1.05*night
      m.roughness=glass?.08:.36-.17*wet;m.envMapIntensity=(glass?1.5:1)*(1-.5*night)
    }
  }
  dispose(){
    for(const m of this.finishes){m.map?.dispose();m.emissiveMap?.dispose();m.dispose()}
    for(const o of this.children)if(o instanceof InstancedMesh)o.dispose()
    for(const g of this.parts)g.dispose()
    this.removeFromParent()
  }
}
export async function loadBuses(url='./assets/bus.glb'){
  return new TerminusBuses((await new GLTFLoader().loadAsync(url)).scene)
}
