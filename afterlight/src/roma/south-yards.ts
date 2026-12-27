import {cullRigidInstances} from '../render/instance-frustum.ts'
import {
 Color,DoubleSide,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,type Vector3,
} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Position} from '../world/types.ts'
import type {DepotBus} from '../life/depot-fleet.ts'
import {Faces,freeGroup} from '../render/geometry.ts'
import {asphaltMaterial,type Surfaces} from '../render/materials.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {ParkedPlacement} from './parked.ts'
import {Form,type V} from './furnish-form.ts'
import {hash} from './parked-geometry.ts'
import {zoneB} from './zone-b-data.ts'
import {publicLot,southLayout,type Bay} from './south-layout.ts'
import {parkCoaches} from './parked-coaches.ts'

const paint=[0x287777,0x926043,0x346980,0x9f3935,0x425478,0x118372,0xb4863d,0x8f3723,0x688b75]
function bus(b:Bay):DepotBus{
 const {x,z,yaw,seed}=b,y=0
 const solid={x,z,yaw,base:y,width:2.42,depth:9.25,height:3.09}
 return {x,y,z,yaw,seed,color:paint[hash(seed^0xf30)%paint.length],active:false,damage:0,public:b.lot===publicLot,solid}
}
function stripes(bays:Bay[]){
 const f=new Form()
 for(const b of bays){
   const c=Math.cos(b.yaw),s=Math.sin(b.yaw),w=b.width*.5,d=b.depth*.5
   const pt=(i:number,j:number):V=>[b.x+c*i+s*j,-.0105,b.z-s*i+c*j]
   const bike=b.kind==='scooter',coach=b.kind==='bus'
   const col=hash(b.seed)%7===0?0xd7d1b9:0xeee9d8
   const gain=.77+hash(b.seed+165)%25/100
   function line(i:number,j:number,width:number,length:number,hex=col){
     const x=i-width*.5,z=j-length*.5
     f.quad(pt(x,z),pt(x,z+length),pt(x+width,z+length),pt(x+width,z),hex,gain)
   }
   const t=bike?.048:coach?.087:.068
   // Paint the two halves of the common divider separately, avoiding overlap.
   for(const side of [-1,1]){
     line((w-t*.375)*side,0,t*.75,b.depth)
     line((w-(bike?.12:.245))*side,d-t*.5,(bike?.24:.49)-t*1.5,t)
     if(coach)line((w-.32)*side,-d+.47,.49,.10,0xe8b24c)
   }
   line(0,-d+t*.5,b.width-1.5*t,t)
   // Worn datum bars at alternate berth heads. No invented bay numbers.
   if(coach)for(const side of [-1,1])line(side*.825,-d+.228,.385,.079)
 }
 return f.geometry()
}
function tower(){
 const f=new Form(),lamp=new Form()
 f.block(0,.124,0,.57,.273,.57,0x989790,.52,.52)
 f.block(0,.278,0,.369,.052,.369,0x485159)
 for(const x of [-.138,.138])for(const z of [-.138,.138])
   f.pipe([x,.294,z],[x,.349,z],.026,.021,0xb5b7b9,6,true)
 f.column(0,0,[[.276,.146],[.43,.146],[.49,.116],[1.38,.109],[1.49,.086],[7.82,.051]],0x66727c,9)
 for(let i=0;i<4;i++){
   const y=.46+i*.166
   f.pipe([0,y,0],[0,y+.16,0],.128-i*.003,.125-i*.003,i%2?0x32383b:0xe9aa3e,9,false)
 }
 f.pipe([0,7.55,0],[0,7.86,0],.091,.087,0x52616a,8,false)
 for(const sign of [-1,1]){
   f.line([[0,7.578,0],[sign*.623,7.956,0],[sign*1.066,7.956,0]],.041,0x75808a,7)
   f.block(sign*1.248,7.981,0,.734,.153,.351,0x51606a,.625,.27)
   lamp.block(sign*1.27,7.903,0,.582,.05,.274,0xfff0c1,.635,.298)
 }
 return {base:f.geometry(),lens:lamp.geometry()}
}
function lighting(parent:Group,positions:Position[]){
 const {base,lens}=tower(),pole=new MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.36})
 const light=new MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.08,emissive:0xffca8e})
 const poles=new InstancedMesh(base,pole,positions.length),bulbs=new InstancedMesh(lens,light,positions.length)
 poles.name='Zona B · mast and paired heads';bulbs.name='Zona B · luminaire lenses'
 poles.castShadow=poles.receiveShadow=true
 cullRigidInstances(poles)
 const matrix=new Matrix4()
 for(const [i,p] of positions.entries()){
   matrix.makeRotationY((p.x> -710?.08:-.132)).setPosition(p.x,0,p.z)
   poles.setMatrixAt(i,matrix);bulbs.setMatrixAt(i,matrix)
 }
 parent.add(poles,bulbs)
 return light
}
export function createSouthYards(data:Scenery,surfaces:Surfaces){
 const root=new Group(),court=new Group()
 root.name='Zona B · south parking';court.name='Zona B · yard fixtures'
 const {bays,lamps}=southLayout(data.roads)
 const curb:ParkedPlacement[]=[],buses:DepotBus[]=[],colliders:Obstacle[]=[]
 for(const b of bays){
   if(!b.occupied)continue
   if(b.kind!=='bus'){
     const {kind,x,z,yaw,seed}=b
     curb.push({kind,x,z,yaw,seed})
   }else{
     const coach=bus(b)
     buses.push(coach);colliders.push(coach.solid)
   }
 }
 const deck=new Faces()
 for(const lot of zoneB.parking)deck.polygon(lot.points,-.0155,3.61)
 const asphalt=asphaltMaterial(surfaces.road)
 const hard=deck.addTo(court,asphalt)
 hard.name='Zona B · parking courts'
 const white=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.81,
    polygonOffset:true,polygonOffsetFactor:-.65,polygonOffsetUnits:-1})
 const paint=new Mesh(stripes(bays),white)
 paint.name='Zona B · bay dividers';paint.receiveShadow=true;court.add(paint)
 const light=lighting(court,lamps)
 for(const p of lamps)colliders.push({...p,width:.57,depth:.57,height:7.9,yaw:0})
 const updateFleet=parkCoaches(root,buses)
 root.add(court)
 const dry=new Color().setRGB(.585,.782,.938)
 let closed=false
 function update(at:Vector3,night:number,wet:number){
   if(closed)return
   // A bus may have been driven outside the original estate.
   const near=updateFleet(at,night,wet)
   const d=Math.hypot(Math.max(0,-965-at.x,at.x+252),Math.max(0,288-at.z,at.z-635))
   court.visible=d<395
   root.visible=court.visible||near
   if(!court.visible)return
   paint.visible=d<175
   asphalt.roughness=.945-.614*wet;asphalt.color.copy(dry).multiplyScalar(1-.34*wet)
   asphalt.metalness=.031+.071*wet
   white.roughness=.81-.49*wet
   light.emissiveIntensity=night*2.9
 }
 return Object.assign(root,{buses,curb,colliders,lamps:lamps.map(p=>({...p,y:7.94})),update,
   dispose(){if(!closed){closed=true;freeGroup(root)}},
 })
}
