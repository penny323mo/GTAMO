/** Avenida da Amizade. Survey references and limits in design/roma/orient-walk.md.
 * Projected street lines © OpenStreetMap contributors, ODbL 1.0. */
import {warmOnArrival} from '../render/arrival-view.ts'
import {DoubleSide,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,type Texture,Vector3} from 'three'
import {freeGroup} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Scenery} from '../world/district.ts'
import type {Point,Position,Road} from '../world/types.ts'
import {Form,random,type V} from './furnish-form.ts'
import {groundRange} from './ground-range.ts'
import {coatGarden} from './median-leaves.ts'
import {palm} from './plaza-green.ts'
import {calcada,groundUV} from './plaza-stone.ts'

const routes=new Map<number,[number,number,Point[]]>([
 [1231146592,[13.25,0,[[-345.41,-296.25],[-314.63,-296.3],[-257.39,-296.38],[-251.05,-296.4]]]],
 [830717361,[3.8,0,[[-314.63,-296.3],[-309.78,-297.92],[-306.05,-300.23],[-303.31,-303.65],
   [-302.28,-306.61],[-301.88,-307.79],[-301.9,-311.02]]]],
 [830717359,[3.8,-1,[[-301.9,-311.02],[-301.97,-332.1],[-301.39,-333.86],[-300.28,-335.35],[-299.87,-335.63],
   [-298.77,-336.41],[-296.99,-336.95],[-275.19,-337.03],[-273.38,-336.54],[-271.83,-335.52],
   [-270.67,-334.07],[-269.99,-332.18],[-269.86,-307.72]]]],
 [830717362,[3.8,0,[[-269.86,-307.72],[-269.48,-306.64],[-268.48,-303.77],[-265.9,-300.48],
   [-262.41,-298.16],[-257.39,-296.38]]]],
 [830717360,[2.4,0,[[-345.48,-312.4],[-341.2,-312.15],[-341.16,-306.96],[-302.28,-306.61]]]],
 [830717363,[2.4,0,[[-269.48,-306.64],[-226.83,-306.6]]]],
])
// Conservative bounds also handle new roads crossing the entire court with
// neither endpoint in it. Both the roof and podium are checked by the hotel.
function fits(data:Scenery,claimed:ReadonlySet<number>){
 if(!data.ground||!claimed.has(205784373)||!claimed.has(205784375))return false
 const seen=new Set<number>(),buildings=new Set<number>()
 const meets=(l:number,r:number,a:number,b:number,margin=0)=>
  r>=-332.4-margin&&l<=-251.45+margin&&b>=-319.09-margin&&a<=-303.09+margin
 for(const b of data.buildings){
  if(b.id===205784373||b.id===205784375){
   if(b.zh!=='新東方置地酒店'||b.base!==0||b.height!==77.8||b.kind!=='yes')return false
   buildings.add(b.id)
  }
  let l=Infinity,r=-Infinity,a=Infinity,h=-Infinity
  for(const [x,z] of b.points){l=Math.min(l,x);r=Math.max(r,x);a=Math.min(a,z);h=Math.max(h,z)}
  if(meets(l,r,a,h))return false
 }
 if(buildings.size!==2)return false
 function check(roads:Road[],path:boolean){
  for(const r of roads){
   const spec=routes.get(r.id)
   if(!spec){
    for(let i=1;i<r.points.length;i++){
     const [x,z]=r.points[i-1],[u,v]=r.points[i]
     if(meets(Math.min(x,u),Math.max(x,u),Math.min(z,v),Math.max(z,v),r.width/2))return false
    }
    continue
   }
   const [width,layer,points]=spec,kind=width===2.4?'path':width===3.8?'service':'primary'
   if(seen.has(r.id)||r.kind!==kind||path!==(kind==='path')||r.oneway!==(!path)||r.tunnel||r.bridge||
      r.width!==width||r.layer!==layer||r.points.length!==points.length||r.nodes.length!==points.length)return false
   for(let i=0;i<points.length;i++){
    const [x,z]=points[i],h=data.altitude.get(r.nodes[i])
    if(r.points[i][0]!==x||r.points[i][1]!==z||(path?h??0:h)!==0)return false
   }
   seen.add(r.id)
  }
  return true
 }
 return check(data.roads,false)&&check(data.ground.paths,true)&&seen.size===routes.size
}

// All colours meet edge to edge, including at the right angles in the
// dark inlay. Keep the unverified centre unobstructed at walking height.
function pavement(f:Form){
 const l=-299.65,r=-272.17,n=-318.97,s=-303.26,y=.001
 const pale=0xf8eddb,dark=0x4d4c4a
 function panel(a:number,b:number,z:number,v:number,c:number){
  f.quad([a,y,z],[a,y,v],[b,y,v],[b,y,z],c)
 }
 const pattern=['01110001','01010101','11010101','00011101']
 const cols=8*12,pitch=(r-l)/cols
 for(const edge of [n,s]){
  const side=edge===n?1:-1
  let z=edge
  const band=(width:number,c:number)=>{
   const v=z+side*width
   panel(l,r,Math.min(z,v),Math.max(z,v),c);z=v
  }
  band(.19,0xded7c7);band(.115,dark);band(.205,pale)
  for(const row of pattern){
   const v=z+side*pitch
   for(let i=0;i<cols;){
    let j=i+1
    while(j<cols&&row[j%8]===row[i%8])j++
    panel(l+pitch*i,l+pitch*j,Math.min(z,v),Math.max(z,v),row[i%8]==='1'?dark:pale)
    i=j
   }
   z=v
  }
  band(.118,dark);band(.17,pale)
 }
 const inset=.798+pitch*4
 panel(l,l+.18,n+inset,s-inset,dark)
 panel(l+.18,r-.18,n+inset,s-inset,0xf3ecde)
 panel(r-.18,r,n+inset,s-inset,dark)
}

// One split in the western street-side row leaves space for the original
// municipal tree. Mapped paths w830717360/363 run between the two courses.
const beds:[number,number,number,number][]=[
 [-332.2,-326.59,-305.08,-303.36],[-325.1,-306.8,-305.08,-303.36],
 [-265,-251.57,-305.01,-303.43],[-331.24,-307.13,-311.13,-308.49],[-264.96,-252.12,-311.16,-308.48],
]
const trees:[number,number,number,number][]=[
 [-320.92,-309.9,.99,1.66],[-310.72,-309.83,1.16,-.57],[-262.43,-309.78,1.09,.78],[-254.72,-309.9,1.01,-2.1],
]

function planting(stone:Form,leaves:Form,tips:Form,colliders:Obstacle[]){
 const rng=random(830717361)
 for(const [a,b,n,s] of beds){
  const w=b-a,d=s-n,x=(a+b)/2,z=(n+s)/2
  stone.casting(x,z,[
   [-.025,w-.076,d-.076,.29],[.069,w-.076,d-.076,.29],[.098,w-.033,d-.033,.3],
   [.312,w-.033,d-.033,.3],[.321,w,d,.32],[.36,w,d,.32],[.38,w-.03,d-.03,.31],
  ],0xc6bba9)
  stone.casting(x,z,[[.377,w-.285,d-.285,.235],[.39,w-.285,d-.285,.235]],0x574735)
  colliders.push({x,z,yaw:0,width:w,depth:d,height:.93})
  const count=Math.ceil(w/.43)
  for(const side of [-1,1]){
   const c=z+side*(d-.33)*.25,r=(d-.36)/4
   const color=side>0?0x8aa748:0x446633
   let prev:V[]=[]
   for(let i=0;i<=count;i++){
    const q=a+.21+(w-.42)*i/count,h=(side===1?.655:.95)+.054*(rng()-.5)+.027*Math.sin(q*1.25)
    const scale=i===0||i===count?.7:1,depth=r*scale
    const p:V[]=[[q,.377,c-depth*.77],[q,h-.13,c-depth],[q,h-.028,c-depth*.66],
     [q,h,c+.019],[q,h-.019,c+depth*.73],[q,h-.118,c+depth],[q,.372,c+depth*.87]]
    if(i)for(let k=1;k<p.length;k++)leaves.quad(prev[k-1],prev[k],p[k],p[k-1],color,.84+.24*rng())
    if(i===0||i===count){
     for(let j=2;j<p.length;j++){
      const u=leaves.vertex(p[0],color,.8),v=leaves.vertex(p[j-1],color,.8),t=leaves.vertex(p[j],color,.8)
      if(i)leaves.tri(u,v,t);else leaves.tri(u,t,v)
     }
    }
    prev=p
    if(i===0||i===count)continue
    for(let j=0;j<4;j++){
     const u=q+.3*(rng()-.5),v=c+depth*(rng()-.5)*1.76,t=h+.07*rng()
     const dx=.067+.04*rng(),dz=(rng()-.5)*.128
     tips.quad([u-dx,h-.086,v-dz],[u,h-.018,v+.053],[u+dx,t,v+dz],[u+.02,t-.045,v-.039],
       side>0?0x92ab48:0x547233,.78+.37*rng())
    }
   }
  }
 }
}

export function createOrientWalk(data:Scenery,claimed:ReadonlySet<number>,tile?:Texture|null){
 const root=new Group(),colliders:Obstacle[]=[]
 root.name='友誼大馬路 · 置地前地'
 let released=false,borrowed:MeshStandardMaterial|undefined
 function dispose(){
  if(released)return
  released=true
  // The shared promenade owns the map. Never change its flags or dispose it.
  if(borrowed)borrowed.map=borrowed.bumpMap=null
  freeGroup(root)
 }
 if(!fits(data,claimed))return Object.assign(root,{colliders,dispose,update(_p:Position,_night:number,_wet:number){}})
 const tiles=new Form(),kerb=new Form(),leaves=new Form(),tips=new Form()
 pavement(tiles);planting(kerb,leaves,tips,colliders)
 const material=()=>new MeshStandardMaterial({vertexColors:true,roughness:.91,side:DoubleSide})
 function batch(f:Form,name:string,mat=material(),cast=true){
  const mesh=new Mesh(groundUV(f.geometry()),mat)
  mesh.name='Orient · '+name;mesh.castShadow=cast;mesh.receiveShadow=true;root.add(mesh)
  return mesh
 }
 if(tile)borrowed=new MeshStandardMaterial({vertexColors:true,map:tile,bumpMap:tile,bumpScale:.012,roughness:.894,side:DoubleSide})
 const stone=batch(tiles,'calçada',borrowed??calcada(),false),curb=batch(kerb,'coping'),crown=batch(leaves,'hedges')
 warmOnArrival(curb,crown)
 coatGarden(crown.geometry,crown.material)
 const shoots=batch(tips,'leaf tips',material(),false)
 const palms=new InstancedMesh(palm(),material(),trees.length)
 palms.name='Orient · palms';palms.receiveShadow=palms.castShadow=true
 const m=new Matrix4(),scale=new Vector3()
 for(const [i,[x,z,h,angle]] of trees.entries()){
  m.makeRotationY(angle).scale(scale.set(.88,h,.88)).setPosition(x,.24,z)
  palms.setMatrixAt(i,m)
  colliders.push({x,z,yaw:0,width:.4,depth:.4,height:6.41*h})
 }
 palms.instanceMatrix.needsUpdate=true
 root.add(palms)
 const approach=groundRange(175,395,stone),hedge=groundRange(205,417,curb,crown)
 const detail=groundRange(51,108,shoots),fronds=groundRange(270,509,palms)
 function update({x,z}:Position,_night:number,wet:number){
  if(released)return
  const distance=Math.hypot(x+291.8,z+310.7)
  approach(distance);hedge(distance);detail(distance);fronds(distance)
  stone.material.roughness=.89-.49*wet
  stone.material.color.setScalar(1-.18*wet)
  curb.material.roughness=.92-.37*wet
  crown.material.roughness=.88-.22*wet
  palms.material.roughness=.91-.27*wet
 }
 return Object.assign(root,{colliders,update,dispose})
}
