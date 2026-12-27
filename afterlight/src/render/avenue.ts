import {createReclaimedLanes} from '../roma/reclaimed-lanes.ts'
import {isMarineRoad} from '../world/marine-roads.ts'
import {isGardenPath,isLawn} from '../world/ground-cover.ts'
import {lawnTile} from '../roma/plaza-stone.ts'
import {estuary} from './estuary.ts'
import {Streetscape} from '../city/streetscape.ts'
import {DoubleSide,Group,MeshStandardMaterial,type Vector3} from 'three'
import type {View} from '../world/stream.ts'
import {romaDistance} from '../world/district.ts'
import {ribbonData, type RoadKernel} from '../world/street.ts'
import {distance,mix,type Point,type Road} from '../world/types.ts'
import {Faces,freeGroup,Props} from './geometry.ts'
import {asphaltMaterial,pavementMaterial,type Surfaces} from './materials.ts'
import type {Obstacle} from '../sim/physics.ts'

export const practiceRail:Obstacle={x:72,z:-5.45,width:2.7,depth:.12,height:.86,yaw:Math.PI/2,vault:true}
type Lamp={x:number;z:number;y:number;deck?:import('../roma/straits-light.ts').DeckLamp['deck']}
export class Avenue extends Group {
  readonly lamps:Lamp[]=[]
  readonly obstacles:Obstacle[]=[]
  private asphalt:MeshStandardMaterial
  private sidewalk:MeshStandardMaterial
  private walk:MeshStandardMaterial
  private sea=estuary()
  private props=new Props()
  private dressing:Streetscape
  private view:View
  private reclaimed?:ReturnType<typeof createReclaimedLanes>
  private fullStreet:boolean
  constructor(view:View,kernel:RoadKernel,materials:Surfaces,replacedWay?:number,fullStreet=false){
    super()
    this.view=view;this.fullStreet=fullStreet
    this.dressing=new Streetscape({...view,district:{...view.district,stops:[]}})
    this.asphalt=asphaltMaterial(materials.road)
    this.sidewalk=pavementMaterial(materials.slab)
    this.walk=pavementMaterial(materials.walk)
    this.walk.color.setRGB(.83,.87,.91)
    const {district:d,altitude:alt}=view
    const ground=new Faces(),water=new Faces(),parks=new Faces(),streets=new Faces(),paths=new Faces()
    water.polygon([[-20000,-20000],[-20000,20000],[20000,20000],[20000,-20000]],-1.7,10)
    for(const p of d.land)ground.polygon(p.points,-.024,2.001)
    for(const p of d.water)water.polygon(p.points,-.016,8)
    for(const p of d.parks)if(isLawn(p.id))parks.polygon(p.points,-.019,1)
    const crossing=new Set(d.crossings.map(p=>p.id))
    const junctions=new Map<number,number>()
    for(const r of d.roads)for(const id of r.nodes)junctions.set(id,(junctions.get(id)??0)+1)
    for(const r of d.paths){
      if(r.tunnel||r.bridge||r.layer!==0)continue
      paths.strip(ribbonData(kernel,r,alt,-r.width/2,r.width/2),-.014,1.8)
    }
    for(const r of d.roads){
      if(r.id===replacedWay)continue
      const half=r.width/2
      const strip=ribbonData(kernel,r,alt,-half,half)
      if(isGardenPath(r.id)){
        paths.strip(strip,-.012,1.8)
        continue
      }
      streets.strip(strip,-.008+Math.max(-.001,Math.min(.001,r.layer*.0007)),2.05)
      if(!isMarineRoad(r))this.details(r,crossing,junctions)
    }
    ground.addTo(this,this.sidewalk)
    paths.addTo(this,this.walk)
    water.addTo(this,this.sea.material)
    const turf=materials.grass??lawnTile()
    parks.addTo(this,new MeshStandardMaterial({map:turf,bumpMap:turf,bumpScale:.024,
      color:0xd0c6a1,side:DoubleSide,roughness:1})).name='NAPE · planted ground'
    streets.addTo(this,this.asphalt)
    if(replacedWay===undefined)this.localProps()
    this.props.emit(this)
    this.reclaimed=createReclaimedLanes(view,materials)
    if(this.reclaimed)this.add(this.reclaimed)
    this.dressing.finish()
    this.add(this.dressing)
    this.lamps.push(...this.dressing.lamps)
    this.obstacles.push(...this.dressing.obstacles)
  }
  private details(r:Road,crossings:Set<number>,junctions:Map<number,number>){
    const {altitude:alt,x:cx,z:cz}=this.view
    const b=this.view.coverage
    const range=b?(x:number,z:number)=>Math.hypot(Math.max(0,b.west-x,x-b.east),Math.max(0,b.north-z,z-b.south))
      :this.fullStreet?romaDistance:(x:number,z:number)=>Math.hypot(x-cx,z-cz)
    const edge=r.width/2
    let travelled=0
    const furniture=r.kind!=='service' && !r.tunnel
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],len=distance(a,b)
      if(len<.005)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(-v,u)
      const y0=alt.get(r.nodes[i-1])??0,y1=alt.get(r.nodes[i])??0
      const at=(l:number,side:number):Point=>[a[0]+l*u-side*v,a[1]+l*v+side*u]
      const place=(l:number,side:number,width:number,h:number,depth:number,col:number,y:number,angle=yaw)=>{
        const [x,z]=at(l,side)
        const elevation=mix(y0,y1,l/len)
        if(h<=.023&&Math.abs(y1-y0)<.001)this.props.stripe(x,elevation+.003,z,width,depth,col,angle)
        else this.props.box(x,elevation+y,z,width,h,depth,col,angle)
      }
      const near=Math.min(range(...a),range(...b))<240 || len>60
      if(!near || !furniture){travelled+=len;continue}
      const start=(junctions.get(r.nodes[i-1])??0)>1?Math.min(len,5.8):0
      const end=len-((junctions.get(r.nodes[i])??0)>1?5.8:0)
      const room=end-start
      if(room>.4 && Math.abs(y1-y0)<.16){
        for(const s of [-1,1]){
          place((start+end)/2,s*(edge-.15),room,.016,.091,0xf7c555,.008)
          place((start+end)/2,s*(edge+.07),room,.105,.14,0xb0ada5,.027)
          if(r.bridge)place((start+end)/2,s*(edge+.03),room,.91,.21,0x9a9da2,.46)
        }
      }
      if(!r.oneway||r.lanes>1){
        for(let l=2+((5.6-travelled%5.6)%5.6);l<len-1.2;l+=5.6){
          if(l<start || l>end)continue
          place(l,0,2.25,.02,.098,0xeeeae1,.014)
        }
      }
      if(crossings.has(r.nodes[i-1]) && !r.bridge){
        for(let q=-edge+.54;q<edge-.14;q+=.76)place(0,q,2.74,.021,.39,0xebece2,.014)
      }
      if(room>26 && r.oneway){
        const mid=start+room*.42
        place(mid,0,3,.022,.22,0xf3f2e9,.012)
        for(const s of [-1,1])place(mid+1.13,s*.31,1.48,.023,.23,0xf3f2e9,.013,yaw+s*.51)
      }
      if(!r.bridge && !r.tunnel && room>11){
        for(let j=start+6;j<end-1.5;j+=21){
          const [x,z]=at(j,-edge-.83)
          if(range(x,z)<148)this.dressing.lamp(x,z,yaw,r)
          if(j+7.8<end){
            const [x,z]=at(j+7.8,-edge-1.04)
            if(range(x,z)<136)this.dressing.tree(x,z,yaw,r.id+i*11+Math.round(j))
          }
          if(room>33 && j+10<end){
            const [x,z]=at(j+10,edge+1.25)
            if(range(x,z)<163)this.dressing.tree(x,z,yaw,r.id+Math.round(j))
          }
        }
      }
      travelled+=len
    }
  }
  private localProps(){
    if(Math.hypot(this.view.x,this.view.z)>320)return
    const p=this.props
    this.dressing.rail(practiceRail)
    for(let x=23;x<=68;x+=6){
      for(const side of [-1,1])p.box(x,.008,2.13+side*.85,5.7,.018,.055,0xedeadd)
      p.box(x-2.86,.008,2.13,.05,.018,1.7,0xedeadd)
    }
    for(let x=18;x<=121;x+=11.75){
      p.box(x,.014,-3,.69,.022,.31,0x262b2f)
      for(let j=0;j<6;j++)p.box(x-.28+j*.11,.031,-3,.041,.012,.3,0x686964)
    }
  }
  weather(wet:number,night:number,camera?:Vector3){
    this.dressing.update(camera??this.view,night,wet)
    this.reclaimed?.update(camera??this.view,wet)
    this.asphalt.roughness=1-.62*wet
    this.asphalt.metalness=.01+wet*.08
    this.asphalt.color.setRGB(.53,.65,.78).multiplyScalar(1-.39*wet)
    this.sidewalk.roughness=this.walk.roughness=.98-.6*wet
    this.sidewalk.color.setRGB(.883,.986,1.127).multiplyScalar(1-.3*wet)
    this.walk.color.setRGB(.83,.87,.91).multiplyScalar(1-.3*wet)
    this.sea.update(performance.now()*.001,night,wet)
  }
  dispose(){this.dressing.dispose();freeGroup(this)}
}
