/** YOHO 金銀島酒店 · Caminho Marginal do Lago.
 * Plan © OpenStreetMap contributors (ODbL). Design notes in design/roma/yoho.md. */
import {DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {type Form} from './furnish-form.ts'
import {Panels,ox,oz,yaw,local} from './yoho-profile.ts'
import {makeYohoAtlas} from './yoho-glass.ts'
import {tower} from './yoho-tower.ts'
import {podium,podiumDeck} from './yoho-podium.ts'
import {trackRainRoof} from '../render/rain-cover.ts'
import {terrace} from './yoho-terrace.ts'
import {approach} from './yoho-approach.ts'

const hotel=1249374776
const plan:Point[]=[
  [-994.05,-204.93],[-993.37,-201.45],[-991.8,-194.65],[-990.84,-190.42],[-985.01,-170.55],
  [-977.81,-145.23],[-973.38,-126.36],[-973.34,-122.79],[-974.27,-119.01],[-977.72,-115.66],
  [-1005.89,-97.7],[-1008.13,-96.24],[-1013.22,-94.15],[-1015.78,-95.05],[-1018.63,-96.8],
  [-1030.35,-108.45],[-1036.68,-117.82],[-1044.47,-131.73],[-1049.46,-144.29],[-1054.02,-161.86],
  [-1055.58,-178.75],[-1054.75,-189.95],[-1052.1,-200.56],[-1043.13,-220.9],[-1041.8,-223.03],
  [-1041.17,-224.04],[-1039.45,-225.79],[-1036.89,-226.52],[-1034.96,-226.73],[-1007.59,-219.48],
  [-1000.53,-216.4],[-998.33,-214.07],[-996.06,-209.6],[-995.55,-208.1],
]
function checked(data:Scenery){
  const rows=data.buildings.filter(b=>b.id===hotel)
  return rows.length>0&&rows.every(b=>b.kind==='yes'&&b.base===0&&b.heightSource==='unknown'&&
    b.levels===null&&b.height===null&&b.points.length===plan.length&&
    b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1]))
}
export function createYoho(data:Scenery){
  const root=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[],approachColliders:Obstacle[]=[]
  const near=new Group(),mid=new Group(),batches:Mesh[]=[]
  let glass:MeshStandardMaterial|undefined,metal:MeshStandardMaterial|undefined,lights:MeshBasicMaterial|undefined
  let lamps:Mesh|undefined,closed=false
  root.name='金銀島酒店 · YOHO Treasure Island'
  root.position.set(ox,0,oz);root.rotation.y=yaw
  if(checked(data)){
    const q=new Panels()
    claimed.add(hotel)
    trackRainRoof(root,plan,podiumDeck)
    podium(q,colliders,plan.map(local));tower(q);terrace(q);approach(data,q,approachColliders)
    const common={vertexColors:true,side:DoubleSide}
    const map=makeYohoAtlas(),emissiveMap=map.clone()
    emissiveMap.channel=1
    glass=new MeshStandardMaterial({...common,map,emissiveMap,alphaTest:.31,roughness:.135,metalness:.71})
    metal=new MeshStandardMaterial({...common,roughness:.41,metalness:.36})
    lights=new MeshBasicMaterial(common)
    const add=(part:Group,f:Form,m:MeshStandardMaterial|MeshBasicMaterial,name:string)=>{
      const mesh=new Mesh(f.geometry(),m)
      mesh.name=name
      mesh.receiveShadow=m!==lights;mesh.castShadow=m!==lights&&part===root
      batches.push(mesh);part.add(mesh)
      return mesh
    }
    add(root,q.glass,glass,'湖景玻璃、房間與金銀島燈牆')
    add(root,q.shell,metal,'圓角塔翼、銀肋與挑空裙樓')
    lamps=add(root,q.lamps,lights,'南灣湖岸流線燈帶')
    add(mid,q.frames,metal,'窗框、門廊、露台及收口')
    add(near,q.hardware,metal,'門拉手與天台設備')
    add(near,q.terrace,metal,'池畔花園')
    mid.visible=false;near.visible=false
    root.add(mid,near)
  }
  return Object.assign(root,{
    claimed,colliders,approachColliders,
    update(camera:Vector3,night:number,wet:number){
      if(closed||!glass||!metal||!lights||!lamps)return
      const d=Math.hypot(camera.x+1015,camera.z+161)
      mid.visible=d<(mid.visible?514:478);near.visible=d<(near.visible?247:219)
      lamps.visible=night>.022
      glass.roughness=.135-wet*.061;glass.envMapIntensity=2.34-1.53*night
      glass.emissive.setHex(0xfff4ed);glass.emissiveIntensity=.14+night*1.72
      metal.roughness=.44-wet*.196
      metal.emissive.setHex(0xffc072);metal.emissiveIntensity=.019*night
      lights.color.setScalar(.27+2.56*night)
    },
    dispose(){
      if(closed)return
      closed=true
      for(const mesh of batches)mesh.geometry.dispose()
      glass?.map?.dispose();glass?.emissiveMap?.dispose()
      glass?.dispose();metal?.dispose();lights?.dispose()
      batches.length=0;colliders.length=0;approachColliders.length=0;mid.clear();near.clear()
      root.removeFromParent();root.clear()
    },
  })
}
