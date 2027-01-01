import {
  type BufferGeometry,DataTexture,DoubleSide,Float32BufferAttribute,Group,LinearFilter,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,Vector3,
} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import {freeGroup} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random} from './furnish-form.ts'
import {grove,plants,palm,understory} from './plaza-green.ts'
import {calcada,groundUV} from './plaza-stone.ts'
import {path,streetLamp,bench} from './plaza-walk.ts'
import {brick,wave,border} from './public-stone.ts'
import {waterCourt} from './ccm-water.ts'
import {addWynnLake} from './wynn-lake.ts'
import {passage} from './arts-link.ts'
import {gardenFit} from './arts-cut.ts'
import type {RoadKernel} from '../world/street.ts'
import {paintArtsCrossings} from './arts-crossings.ts'
import {addLakesideLink} from './lakeside-link.ts'
import {createOrientWalk} from './orient-walk.ts'
import {paveG} from './amaral-stops.ts'
import {addApproach} from './amaral-approach-mesh.ts'
import {streetPlanting} from './public-green.ts'

/** Whether paving lies here, from the triangles that draw it. A blade's width is kept clear. */
export function pavedBy(sheets:readonly BufferGeometry[],size=2){
  const cells=new Map<string,number[][]>()
  for(const g of sheets){
    const p=g.getAttribute('position'),index=g.getIndex(),n=index?.count??p.count
    for(let i=0;i<n;i+=3){
      const [a,b,c]=[0,1,2].map(k=>index?index.getX(i+k):i+k) as [number,number,number]
      if(Math.max(p.getY(a),p.getY(b),p.getY(c))>.3)continue
      const t=[p.getX(a),p.getZ(a),p.getX(b),p.getZ(b),p.getX(c),p.getZ(c)]
      const area=(t[2]!-t[0]!)*(t[5]!-t[1]!)-(t[4]!-t[0]!)*(t[3]!-t[1]!)
      if(Math.abs(area)<1e-5)continue
      if(area<0)[t[2],t[3],t[4],t[5]]=[t[4]!,t[5]!,t[2]!,t[3]!]
      for(let x=Math.floor((Math.min(t[0]!,t[2]!,t[4]!)-.1)/size);x<=(Math.max(t[0]!,t[2]!,t[4]!)+.1)/size;x++)for(let z=Math.floor((Math.min(t[1]!,t[3]!,t[5]!)-.1)/size);z<=(Math.max(t[1]!,t[3]!,t[5]!)+.1)/size;z++){
        const key=x+','+z;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(t)
      }
    }
  }
  const beside=(t:number[],i:number,j:number,x:number,z:number)=>{const u=t[j]!-t[i]!,v=t[j+1]!-t[i+1]!;return (u*(z-t[i+1]!)-v*(x-t[i]!))/Math.hypot(u,v)>-.08}
  return (x:number,z:number)=>!!cells.get(Math.floor(x/size)+','+Math.floor(z/size))?.some(t=>beside(t,0,2,x,z)&&beside(t,2,4,x,z)&&beside(t,4,0,x,z))
}
function rootShade(points:[number,number,number][]){
  const size=64,rgba=new Uint8Array(size*size*4).fill(255)
  for(let i=0;i<size*size;i++){
    const r=Math.hypot((i%size+.5)/size-.5,(Math.floor(i/size)+.5)/size-.5)*2
    rgba[4*i+3]=Math.round(228*(Math.max(0,1-r*r)**2*.47+Math.max(0,1-r*1.71)**2*.52))
  }
  const map=new DataTexture(rgba,size,size)
  map.magFilter=map.minFilter=LinearFilter;map.needsUpdate=true
  const mat=new MeshBasicMaterial({map,color:0x172217,transparent:true,depthWrite:false,side:DoubleSide,opacity:.83})
  const f=new Form(),uv:number[]=[]
  for(const [x,z,r] of points){
    f.quad([x-r,.006,z-r],[x-r,.006,z+r],[x+r,.006,z+r],[x+r,.006,z-r],0xffffff)
    uv.push(0,0,0,1,1,1,1,0)
  }
  const g=f.geometry()
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const roots=new Mesh(g,mat)
  roots.name='Public gardens · canopy shade'
  return roots
}
function gardens(data:Scenery,stone:Form,iron:Form,lens:Form,colliders:Obstacle[],clear:(x:number,z:number)=>boolean,lake:boolean){
 for(const id of [405596034,405596036,405596037,405596041,405596042,405596047,405596048,405596054,421505279]){
   const p=data.ground!.paths.find(r=>r.id===id)
   if(!p)continue
   const width=id===405596034||id===421505279?3.46:2.24
   path(stone,p.points,width+.23,-.004,0x675c53)
   path(stone,p.points,width,-.001+(id%11)*.00019,0xfff4db)
 }
 function light(x:number,z:number){
   if(!clear(x,z))return
   streetLamp(iron,lens,x,z)
   colliders.push({x,z,yaw:0,width:.23,depth:.23,height:4})
 }
 for(let i=0;i<14;i++){
   const x=-752.4+14.74*i,z=-269.96-i*.33
   light(x,z+(i%2?-2.83:2.74))
 }
 for(const [x,z] of [[-513,-277.5],[-491.1,-275.43],[-494.2,-250.41],[-468,-279.4],[-458.81,-276.75]])light(x,z)
 for(const [x,z,s] of [[-721.22,-262.22,1],[-747.55,-277.31,-1],[-667.76,-265.19,1],[-492.94,-278.54,1]]){
   if(!clear(x,z))continue
   bench(iron,x,z,s)
   colliders.push({x,z,yaw:0,width:.68,height:.91,depth:2.04})
 }
 // The promenade facing the museum has limestone waves beside the narrow pool.
 wave(stone,[162.79,3.1],[163.25,74.17],3.63,.008,5.36)
 wave(stone,[151.29,2.2],[151.54,84.19],2.58,.006,4.74)
 border(stone,[151.62,90.31],[195.53,90.19],2.82)
 wave(stone,[198.76,72.45],[276.46,74.96],5.44,.006,7.41)
 border(stone,[196.94,74.83],[194.86,135.78],4.03)
 for(let i=0;i<6;i++){
   light(165.44,6.43+i*12.54)
   light(203.06+i*13.41,78.62+i*.331)
 }
 for(const id of [402296681,485141927,192180036]){
   if(id===192180036&&lake)continue
   const water=data.ground!.water.find(o=>o.id===id)
   if(!water)continue
   const loop=water.points.concat([water.points[0]])
   path(stone,loop,.51,.018,0x766d65)
   path(stone,loop,.436,.021,0xe4dbc9)
   for(let i=1;i<loop.length;i++){
     const [x,z]=loop[i-1],[u,v]=loop[i],n=Math.ceil(Math.hypot(u-x,v-z)/1.03)
     for(let k=0;k<n;k++){
       const a=k/n,b=(k+.982)/n
       iron.quad([x+(u-x)*a,-.075,z+(v-z)*a],[x+(u-x)*a,.021,z+(v-z)*a],
         [x+(u-x)*b,.021,z+(v-z)*b],[x+(u-x)*b,-.075,z+(v-z)*b],k%3===0?0x8d8070:0x9c907d)
     }
   }
 }
}
function finish(f:Form,material:MeshStandardMaterial,name:string){
 const mesh=new Mesh(groundUV(f.geometry()),material)
 mesh.receiveShadow=true;mesh.name=name
 return mesh
}
export function createPublicWalks(data:Scenery,kernel?:RoadKernel,orientClaims?:ReadonlySet<number>){
 if(!data.ground)throw Error('缺少街區地面資料')
 const root=new Group(),colliders:Obstacle[]=[]
 root.name='NAPE · public promenades'
 const layout=streetPlanting(data)
 const link=addLakesideLink(root,data,layout)
 const {trees,leafy,palms,approach}=layout
 const updateApproach=addApproach(root,data,approach,colliders)
 const stone=new Form(),brickField=new Form(),stripes=new Form(),iron=new Form(),light=new Form()
 passage(stone,brickField,iron,light,colliders,gardenFit(data.roads,data.altitude,kernel))
 paintArtsCrossings(stripes,data.roads,data.altitude)
 const lake=addWynnLake(root,data,colliders)
 gardens(data,stone,iron,light,colliders,layout.clear,!!lake)
 paveG(data,stone)
 const pale=finish(stone,calcada(),'NAPE · limestone wave')
 const court=orientClaims&&createOrientWalk(data,orientClaims,pale.material.map)
 if(court?.children.length){
   root.add(court)
   colliders.push(...court.colliders)
 }
 const red=finish(brickField,brick(),'藝園 · red pavers')
 // Trodden and rained on for years: duller and browner than new clay.
 if(typeof document!=='undefined')(red.material as MeshStandardMaterial).color.setRGB(.62,.8,.86)
 const crossingPaint=finish(stripes,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.74}),'藝園 · crossings')
 const metal=finish(iron,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.69,metalness:.254}),'NAPE · public railings')
 const glass=finish(light,new MeshStandardMaterial({vertexColors:true,emissive:0xffdc94,roughness:.42}),'NAPE · garden lights')
 const shade=rootShade([...trees.map(t=>[t.x,t.z,t.size*3.6] as [number,number,number]),...[...palms,...approach.palms].map(([x,z])=>[x,z,2.1] as [number,number,number])])
 metal.castShadow=true
 root.add(pale,red,crossingPaint,metal,glass,shade)
 const rng=random(542097105)
 const pool=waterCourt(root,colliders,trees,pale.material)
 const crowd=grove(root,colliders,trees,365)
 const fronds=plants(root,'palm',palm(),palms,1.19,rng)
 const foliage=plants(root,'planting',understory(),leafy,1.12,rng)
 for(const [x,z] of palms)colliders.push({x,z,width:.38,depth:.38,yaw:0,height:5.7})
 let released=false
 return Object.assign(root,{
  colliders,trees,paved:pavedBy([pale.geometry,red.geometry]),claimed:lake?.claimed??new Set<number>(),
  update(p:Vector3,night:number,wet:number,time=performance.now()*.001){
   if(released)return
   link?.update(p,night,wet)
   updateApproach(p,wet)
   court?.update(p,night,wet)
   const {x,z}=p
   pool(p,time,wet,night)
   lake?.update(p,night,wet,time)
   crowd(x,z,night);fronds(x,z);foliage(x,z)
   const garden=Math.hypot(x+479,z+275)
   red.visible=crossingPaint.visible=garden<400
   const d=Math.min(garden,Math.hypot(x+691,z+239),Math.hypot(x-200,z-57))
   pale.visible=d<407
   metal.visible=glass.visible=d<266
   metal.castShadow=d<164
   glass.material.emissiveIntensity=.09+night*1.88
   red.material.roughness=.88-.52*wet
   pale.material.roughness=.89-.49*wet
   metal.material.roughness=.69-.31*wet
   shade.material.opacity=.83-.15*wet-.21*night
  },
  dispose(){
    if(released)return
    released=true
    // Detach the borrower before releasing the shared limestone texture.
    court?.removeFromParent();court?.dispose()
    freeGroup(root)
  },
 })
}
