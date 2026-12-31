import {Color,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {floor,forms,inset,sites,type Forms,type Site} from './nape-offices-frame.ts'
import {noticeSheet,notices} from './nape-offices-notices.ts'
import {wraps,wrapSheet} from './nape-offices-wraps.ts'
import {curtain} from './nape-offices-curtain.ts'
import {scaffold,yard} from './nape-offices-site.ts'

const finishes={frame:[.67,.14],glass:[.19,.38],mesh:[.94,0],detail:[.57,.2],lamps:[.39,.03]} as const
type Finish=keyof Forms
const kinds=Object.keys(finishes) as Finish[]
const lightDay=new Color(0xa6c2d2),lightNight=new Color(0x263950)

function construction(root:Group,site:Site,colliders:Obstacle[],signs?:MeshStandardMaterial,boards?:MeshStandardMaterial){
 const group=new Group(),fine:Mesh[]=[],coats=new Map<Finish,MeshStandardMaterial>()
 const {x,z,w,d,id,yaw}=site,c=Math.cos(yaw),s=Math.sin(yaw)
 group.name='NAPE · '+id;group.userData.lot=id
 group.position.set(x,0,z);group.rotation.y=yaw;root.add(group)
 function solid(u:number,v:number,width:number,depth:number,height:number){
  colliders.push({x:x+c*u+s*v,z:z+c*v-s*u,width,depth,height,yaw})
 }
 for(const sign of [-1,1]){
  solid(0,sign*(d/2-inset),w-2*inset+.31,.31,2.44)
  solid(sign*(w/2-inset),0,.31,d-2*inset+.31,2.44)
 }
 solid(0,-d*.29,25.36,11.6,6.1)
 const yardForms=forms()
 function bake(parent:Group,k:Forms){
  for(const kind of kinds){
   if(k[kind].empty||(kind==='lamps'&&parent!==group))continue
   let mat=coats.get(kind)
   if(!mat){
    const [roughness,metalness]=finishes[kind]
    mat=new MeshStandardMaterial({vertexColors:true,roughness,metalness,fog:false,
      transparent:kind==='mesh',opacity:kind==='mesh'?.72:1,depthWrite:kind!=='mesh'})
    mat.name='NAPE '+id+' '+kind
    if(kind==='lamps')mat.emissive.setHex(0xffbd64)
    coats.set(kind,mat)
   }
   const obj=new Mesh(k[kind].geometry(),mat)
   obj.name=parent.name+' · '+kind
   obj.castShadow=kind==='frame'
   obj.receiveShadow=kind!=='lamps'&&kind!=='mesh'
   if(kind==='detail'||kind==='lamps')fine.push(obj)
   parent.add(obj)
  }
 }
 for(const p of site.towers){
  const tower=new Group(),k=forms()
  k.lamps=yardForms.lamps
  tower.name=group.name+' · '+p.levels+'F'
  tower.userData.levels=p.levels
  group.add(tower)
  if(id===12)scaffold(k,p)
  else curtain(k,p)
  bake(tower,k)
  solid(p.x,p.z,p.w,p.d,floor(p.levels))
 }
 yard(yardForms,site);bake(group,yardForms)
 if(signs){const labels=notices(site,signs);group.add(labels);fine.push(labels)}
 if(boards){const pictures=wraps(site,boards);group.add(pictures);fine.push(pictures)}
 return {x,z,fine,coats}
}

export function createNapeOffices(printed=false){
 const root=new Group(),colliders:Obstacle[]=[]
 root.name='NAPE · public offices'
 const signs=noticeSheet(),boards=printed?wrapSheet():undefined
 const work=sites.map(s=>construction(root,s,colliders,signs,boards))
 const haze=new Color()
 let disposed=false
 return Object.assign(root,{
  colliders,
  update(eye:Vector3,night:number,wet:number){
   if(disposed)return
   haze.copy(lightDay).lerp(lightNight,night)
   for(const {x,z,fine,coats} of work){
    const distance=Math.hypot(eye.x-x,eye.z-z)
    for(const obj of fine)obj.visible=distance<214
    const mist=Math.min(.82,Math.max(0,distance-45)*(.0011+wet*.001))
    for(const [kind,m] of coats){
     m.color.setScalar(1-mist)
     m.roughness=finishes[kind][0]*(1-.27*wet)
     if(kind==='lamps')m.emissiveIntensity=.096+night*1.15
     else m.emissive.copy(haze).multiplyScalar(.56*mist)
    }
   }
  },
  dispose(){
   if(disposed)return
   disposed=true
   root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
   for(const {coats,fine} of work){
    for(const m of coats.values())m.dispose()
    coats.clear();fine.length=0
   }
   signs?.map?.dispose();signs?.dispose()
   boards?.map?.dispose();boards?.dispose()
   root.clear()
  }
 })
}
