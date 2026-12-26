import {Color,DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {crossings,isMarineRoad,type Crossing} from '../world/marine-roads.ts'
import type {Elevations} from '../world/street.ts'
import {clamp,type Road} from '../world/types.ts'
import {Form} from './furnish-form.ts'
import {frames} from './straits-frames.ts'
import {projectLamps,type DeckLamp} from './straits-light.ts'
import {structures} from './straits-towers.ts'
import {deck,extensions,type Trims} from './straits-deck.ts'

const skyBlue=new Color(0x809ba9),overcast=new Color(0xa4adb4),navy=new Color(0x283445)
function build(id:Crossing,roads:Road[],alt:Elevations){
  const run=frames(id,roads,alt)
  const body=new Form(),lamps=new Form(),fine:Trims=new Map()
  structures(body,lamps,run)
  const anchors=projectLamps(id,deck(body,lamps,fine,run),roads,alt)
  extensions(body,fine,run,roads,alt)
  const stone=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,fog:false,roughness:.84,metalness:.065})
  const light=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,fog:false,emissive:0xffc984})
  const mesh=(name:string,b:Form,mat:MeshStandardMaterial)=>{
    const o=new Mesh(b.geometry(),mat)
    o.name=id+' / '+name
    return o
  }
  const core=mesh('structure',body,stone),lit=mesh('lights',lamps,light)
  const trim=[...fine].filter(([,f])=>!f.empty).map(([key,f])=>mesh('rail '+key,f,stone))
  const all=[core,lit,...trim]
  // A single O(1) nearest-station sample suffices for the marine haze. The
  // fine batches are independently culled using their own bounding spheres.
  const a=run.at(run.start),c=run.at(run.end)
  return {all,anchors,update(camera:Vector3,night:number,wet:number){
    const z=clamp(camera.z,a.z,c.z)
    const x=a.x+(c.x-a.x)*(z-a.z)/(c.z-a.z)
    const dist=Math.hypot(camera.x-x,camera.z-z)
    const mist=clamp((dist-100)/4100,0,1)
    const haze=clamp(mist*(.82+wet*.54)+.08*wet,0,1)
    stone.color.setScalar((1-.79*haze)*(1-.27*night))
    stone.roughness=.82-.47*wet
    stone.emissive.copy(skyBlue).lerp(overcast,wet).lerp(navy,night)
    stone.emissiveIntensity=haze*.91+.023*night
    core.visible=dist<6150
    lit.visible=core.visible&&night>.025
    light.color.setScalar(1+night*(6.1-3.28*haze))
    light.emissiveIntensity=night*(.73-.48*haze)
    for(const t of trim){
      const s=t.geometry.boundingSphere!
      t.visible=s.center.distanceToSquared(camera)<(s.radius+233)**2
    }
  },dispose(){
    for(const m of all)m.geometry.dispose()
    stone.dispose();light.dispose()
  }}
}

/** Permanent, single-owner structure batches. Asphalt remains exclusively
 * owned by Horizon and Avenue through their regular replace() handoff. */
export function createStraits(roads:Road[],alt:Elevations){
  const root=new Group()
  root.name='澳氹 · Pontes'
  const unique=new Map(roads.filter(isMarineRoad).map(r=>[r.id,r]))
  const spans:ReturnType<typeof build>[]=[],lamps:DeckLamp[]=[]
  for(const id of Object.keys(crossings) as Crossing[]){
    const group=crossings[id]
    if(!group.main.every(key=>unique.has(key)))continue
    const keys=[...group.main,...group.bikes,...group.lower,...group.links]
    const rows=keys.flatMap(key=>unique.get(key)??[])
    const span=build(id,rows,alt)
    root.add(...span.all);spans.push(span);lamps.push(...span.anchors)
  }
  return Object.assign(root,{
    lamps,
    update(camera:Vector3,night:number,wet:number){for(const s of spans)s.update(camera,night,wet)},
    dispose(){
      for(const s of spans)s.dispose()
      spans.length=0;lamps.length=0;root.removeFromParent();root.clear()
    },
  })
}
