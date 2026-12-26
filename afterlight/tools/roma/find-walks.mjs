// Evaluate proposed on-foot views on public footways. Unverified viewpoints, no release credit.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import {CityIndex,contains} from '../../src/world/index.ts'
import {gradedRoads,surface,makeKernel,roadAt} from '../../src/world/street.ts'
import {napePreload,selectView} from '../../src/world/district.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Physics} from '../../src/sim/physics.ts'
import {distance} from '../../src/world/types.ts'
import {walkFloor} from '../../src/world/walks.ts'
const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await Physics.init()
const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
texture.userData.sharedSurface=true
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
const {resident,scenery}=napePreload(index,heights)
const city=new Waterfront(scenery,kernel,mats),physics=new Physics()
const targets=[
 ['wynn',-670.42,-149.84,94.5,155],['mgm',-560.98,219.80,120,190],
 ['arc',-400.38,-73.55,213.8,150],['star',-411.81,-206,162.5,128],
 ['ccm',245,153,34,63],['art',182,110,35,62],['xian',123,105,52,65]
]
const records=[]
for(const [key,x,z,h,ideal] of targets){
 const map=selectView(index,heights,{x,z,id:1})
 const zone=new Zone(map,kernel,mats,true,resident,city)
 physics.replace(zone.obstacles)
 const {district:d,altitude:a}=map,options=[]
 const check=([px,pz],bonus)=>{
   const dx=x-px,dz=z-pz,len=Math.hypot(dx,dz),u=dx/len,v=dz/len
   if(len<ideal*.45||len>ideal*1.8||Math.abs(dx)>204||Math.abs(dz)>204)return
   const base=surface(d,a,px,pz,0)
   if(base.kind!=='land'||d.buildings.some(b=>b.base<2.1&&contains(px,pz,b.points)))return
   for(let j=-4.5;j<=6.3;j+=.72){
     const q=px+j*u,r=pz+j*v
     if(!physics.isClear(q,walkFloor(q,r)??0,r,.48))return
   }
   const eye={x:px-u*3.8,z:pz-v*3.8,y:1.09}
   let score=0
   for(const side of [-16,0,16])for(const y of [4,17,h*.5,h*.93]){
     const dest={x:x+v*side,y,z:z-u*side}
     const f=physics.sight(eye,dest)/Math.hypot(dest.x-eye.x,dest.y-eye.y,dest.z-eye.z)
     score+=Math.min(1,f*1.4)*(side===0?2:1)*(y===4?1.3:1)
   }
   const street=roadAt(d,px,pz)
   if(!street)return
   if(street.distance>30&&!bonus)return
   score-=Math.abs(len/ideal-1)*3
   score+=bonus?1:0
   options.push({key,p:[px,pz],score,road:street.road.zh,camera:[eye.x,eye.y,eye.z],look:[x,Math.min(h*.45,1.09+.16*len),z]})
 }
 for(const r of [...d.paths,...d.roads]){
   if(r.bridge||r.tunnel||r.foot==='no')continue
   const path=d.paths.includes(r)
   for(let j=1;j<r.points.length;j++){
     const a=r.points[j-1],b=r.points[j],l=distance(a,b)
     if(l<1)continue
     const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
     for(let k=Math.min(3,l/2);k<l;k+=5.4)for(const side of path?[0]:[1,-1]){
       const off=side*(r.width/2+1.84)
       check([a[0]+k*u-v*off,a[1]+k*v+u*off],path)
     }
   }
 }
 const chosen=[]
 for(const op of options.sort((a,b)=>b.score-a.score)){
   if(chosen.some(s=>distance(s.p,op.p)<ideal*.33))continue
   chosen.push(op)
   if(chosen.length===6)break
 }
 console.log(key,options.length,'/',chosen.length)
 records.push(...chosen)
 zone.dispose()
}
city.dispose();physics.dispose()
writeFileSync('evidence/roma/walks/choices.json',JSON.stringify(records,null,2)+'\n')
