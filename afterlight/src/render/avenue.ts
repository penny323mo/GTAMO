import {Color,DoubleSide,Group,MeshStandardMaterial,Vector3} from 'three'
import type {View} from '../world/stream.ts'
import {ribbonData, type RoadKernel} from '../world/street.ts'
import {distance,mix,type Point,type Road} from '../world/types.ts'
import {Faces,freeGroup,Props,rand} from './geometry.ts'
import {asphaltMaterial,pavementMaterial} from './materials.ts'
import type {Obstacle} from '../sim/physics.ts'

export const practiceRail:Obstacle={x:72,z:-5.45,width:2.7,depth:.12,height:.86,yaw:Math.PI/2,vault:true}
type Lamp={x:number;z:number;y:number}
export class Avenue extends Group {
  readonly lamps:Lamp[]=[]
  readonly obstacles:Obstacle[]=[]
  private asphalt=asphaltMaterial()
  private sidewalk=pavementMaterial()
  private sea=new MeshStandardMaterial({color:0x1a697a,roughness:.29,metalness:.44,side:DoubleSide})
  private props=new Props()
  private view:View
  constructor(view:View,kernel:RoadKernel){
    super()
    this.view=view
    const {district:d,altitude:alt}=view
    const ground=new Faces(),water=new Faces(),parks=new Faces(),streets=new Faces(),paths=new Faces()
    water.polygon([[-20000,-20000],[-20000,20000],[20000,20000],[20000,-20000]],-1.7,10)
    for(const p of d.land)ground.polygon(p.points,-.047,4)
    for(const p of d.water)water.polygon(p.points,-.025,8)
    for(const p of d.parks)parks.polygon(p.points,-.033,4)
    const crossing=new Set(d.crossings.map(p=>p.id))
    const junctions=new Map<number,number>()
    for(const r of d.roads)for(const id of r.nodes)junctions.set(id,(junctions.get(id)??0)+1)
    for(const r of d.paths){
      if(r.tunnel||r.bridge||r.layer!==0)continue
      paths.strip(ribbonData(kernel,r,alt,-r.width/2,r.width/2),-.022,3.5)
    }
    for(const r of d.roads){
      const half=r.width/2
      const strip=ribbonData(kernel,r,alt,-half,half)
      streets.strip(strip,-.008+Math.max(-.001,Math.min(.001,r.layer*.0007)),5.7)
      this.details(r,crossing,junctions)
    }
    ground.addTo(this,this.sidewalk)
    paths.addTo(this,this.sidewalk)
    water.addTo(this,this.sea)
    parks.addTo(this,new MeshStandardMaterial({color:0x57815b,side:DoubleSide,roughness:1}))
    streets.addTo(this,this.asphalt)
    this.localProps()
    this.props.emit(this)
  }
  private details(r:Road,crossings:Set<number>,junctions:Map<number,number>){
    const {altitude:alt,x:cx,z:cz}=this.view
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
        this.props.box(x,mix(y0,y1,l/len)+y,z,width,h,depth,col,angle)
      }
      const near=Math.min(Math.hypot(a[0]-cx,a[1]-cz),Math.hypot(b[0]-cx,b[1]-cz))<240 || len>60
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
          if(Math.hypot(x-cx,z-cz)<148)this.lamp(x,z,u,v,yaw)
          if(j+7.8<end){
            const [x,z]=at(j+7.8,-edge-1.04)
            if(Math.hypot(x-cx,z-cz)<136)this.tree(x,z,yaw,r.id+i*11+Math.round(j))
          }
          if(room>33 && j+10<end){
            const [x,z]=at(j+10,edge+1.25)
            if(Math.hypot(x-cx,z-cz)<163)this.tree(x,z,yaw,r.id+Math.round(j))
          }
        }
      }
      travelled+=len
    }
  }
  private lamp(x:number,z:number,u:number,v:number,yaw:number){
    const p=this.props
    p.pole(x,.29,z,.133,.58,0x364653);p.pole(x,2.98,z,.063,5.96,0x506474)
    p.pole(x,.72,z,.082,.09,0xb0975c)
    const dx=-v,dz=u,headX=x+dx*1.09,headZ=z+dz*1.09
    p.branch(new Vector3(x,5.55,z),new Vector3(headX,6,headZ),.05,0x485d66)
    p.box(headX,6,headZ,.42,.14,.92,0x4d5967,yaw)
    p.box(headX,5.92,headZ,.35,.052,.81,0xffedd0,yaw,true)
    this.lamps.push({x:headX,y:5.89,z:headZ})
    this.obstacles.push({x,z,width:.18,depth:.18,height:6,yaw})
  }
  private tree(x:number,z:number,yaw:number,seed:number){
    const p=this.props,rng=rand(seed),h=3.05+rng()*.96
    p.box(x,.004,z,1.28,.088,1.19,0x6b675d,yaw)
    p.box(x,.057,z,1.05,.035,.98,0x544e40,yaw)
    p.pole(x,h/2,z,.116,h,0x604c42)
    for(let j=0;j<6;j++){
      const a=j*2.4+seed,r=.49+rng()*.73
      const end=new Vector3(x+r*Math.cos(a),h+rng()*.85,z+r*Math.sin(a))
      p.branch(new Vector3(x,h*.61,z),end,.074,0x58483b)
      const size=.8+rng()*.52
      p.leaf(end.x,end.y+.39,end.z,size,size*.93,size*.94,[0x477353,0x396947,0x668d4b,0x5d884e][j%4],a)
    }
    p.leaf(x,h+1.22,z,1.34,1.28,1.45,0x568356,rng()*6)
    this.obstacles.push({x,z,width:.28,depth:.28,height:h,yaw:0})
  }
  private localProps(){
    if(Math.hypot(this.view.x,this.view.z)>320)return
    const p=this.props
    const r=practiceRail
    for(const side of [-1,1]){
      p.pole(r.x,.43,r.z+1.28*side,.052,.86,0x304f59)
      p.pole(r.x,.68,r.z+1.28*side,.055,.075,0xe8cf73)
    }
    for(const h of [.27,.82])p.box(r.x,h,r.z,.084,.084,2.7,0x365966)
    this.obstacles.push(r)
    for(let x=23;x<=68;x+=6){
      for(const side of [-1,1])p.box(x,.008,2.13+side*.85,5.7,.018,.055,0xedeadd)
      p.box(x-2.86,.008,2.13,.05,.018,1.7,0xedeadd)
    }
    for(let x=18;x<=121;x+=11.75){
      p.box(x,.014,-3,.69,.022,.31,0x262b2f)
      for(let j=0;j<6;j++)p.box(x-.28+j*.11,.031,-3,.041,.012,.3,0x686964)
    }
  }
  weather(wet:number,night:number){
    this.asphalt.roughness=.92-.66*wet
    this.asphalt.metalness=.045+wet*.31
    this.asphalt.color.setScalar(1-.23*wet)
    this.sidewalk.roughness=.88-.48*wet
    this.sea.color.copy(seaDay).lerp(seaNight,night)
  }
  dispose(){freeGroup(this)}
}
const seaDay=new Color(0x1d8194),seaNight=new Color(0x0b2242)
