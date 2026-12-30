import {Group,Mesh,MeshStandardMaterial,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

/** Four corners, foot then head, of a closed solid's west plane. */
export type Cover=[Vector3,Vector3,Vector3,Vector3]
const west=(from:number,to:number,top:number):Cover=>{
  const at=(u:number,y:number)=>new Vector3(-437.04-6.44*u/98.54,y,-267.45+98.33*u/98.54)
  return [at(from,0),at(to,0),at(to,top),at(from,top)]
}
/** Interior light by day and by night, for each finish of the model. */
const lamps:Record<string,[number,number]>={white:[.02,6],blue:[.02,6],veil:[0,.75],slat:[0,2.6],lobby:[.55,1.1],
  board:[.42,.95],gold:[.06,.8],lamp:[.5,2.2]}
const mirror:Record<string,number>={white:1.5,blue:1.9,veil:1.5,gold:1.7}

/** StarWorld Hotel, built by tools/blender/star.py. Shared by every zone, owned by the game. */
export class StarModel extends Group{
  readonly covers=[west(.5,98,29.2),west(38.4,98,88.2)]
  private finishes:MeshStandardMaterial[]=[]
  private last=-1
  constructor(scene:Group){
    super()
    this.name='star:model'
    this.add(scene)
    scene.position.set(-411,0,-214)
    scene.traverse(o=>{
      if(!(o instanceof Mesh))return
      const m=o.material as MeshStandardMaterial
      for(const t of [m.map,m.emissiveMap])if(t)t.anisotropy=8
      o.receiveShadow=true;o.castShadow=m.name==='trim'
      o.matrixAutoUpdate=false;o.updateMatrix()
      if(!this.finishes.includes(m))this.finishes.push(m)
    })
    this.updateMatrixWorld(true)
  }
  weather(night:number,wet:number){
    const state=Math.round(night*100)*200+Math.round(wet*100)
    if(state===this.last)return
    this.last=state
    for(const m of this.finishes){
      const [day,dark]=lamps[m.name]??[0,0]
      m.emissiveIntensity=day+(dark-day)*night
      m.envMapIntensity=(mirror[m.name]??1)*(1-.45*night)
    }
  }
  dispose(){
    for(const m of this.finishes){m.map?.dispose();m.emissiveMap?.dispose();m.dispose()}
    this.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
    this.removeFromParent()
  }
}
export async function loadStar(url='./assets/star.glb'){
  return new StarModel((await new GLTFLoader().loadAsync(url)).scene)
}
