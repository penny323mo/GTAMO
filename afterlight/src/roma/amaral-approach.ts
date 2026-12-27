// Grass and access outlines © OpenStreetMap contributors, ODbL 1.0.
// Plant positions are design estimates within surveyed polygons. The IAM
// planting notice describes proposed work, not a record of completion.
import {contains} from '../world/index.ts'
import {distance,projectToSegment,type Point} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import {random,tau} from './furnish-form.ts'
import type {Tree} from './plaza-green.ts'

type Bed={id:number;run:number;x:number;z:number;radius:number;height:number}
export type Approach={palms:Point[];beds:Bed[]}
type Site=[number,number,number] // x, z, crown scale. Zero selects a palm.
type Strip=[number,number,Site[],Point[][]]
// The two banks are not mirror images. Short, staggered groups preserve
// the open tip of the fork, the entrances and the paved orbital path.
const profiles:Strip[]=[
 [245055146,23,[
  [-926.1,-177.7,.95],[-917.9,-171.8,0],[-902.6,-173.2,.89],[-919.7,-160.1,.81]
 ],[
  [[-929.7,-181.7],[-918,-177.6],[-907.2,-176.1],[-897,-176]],
  [[-926,-174],[-921,-160],[-918.6,-146.8],[-913,-155.5],[-904.4,-168.3]],
  [[-919,-168.3],[-915.3,-164.3],[-910.9,-169.7]]
 ]],
 [406141279,48,[
  [-981.5,-221.3,.89],[-975.9,-212.7,1.12],[-969.4,-204.4,0],[-971,-194.5,0],
  [-964,-186.5,0],[-957.2,-176.2,1.19],[-951.4,-166.4,.91],[-956.8,-159.2,.85],
  [-948.2,-152.1,1.01],[-947.9,-136.2,1.09],[-945.2,-125.7,.93],[-941.2,-113.6,1.04],
  [-946.3,-105.8,.87],[-938.6,-100,0],[-943,-92.5,0],[-940.6,-84.9,0]
 ],[
  [[-981.9,-223.2],[-979,-209.3],[-968,-188],[-960,-173.1]],
  [[-956,-164.6],[-952,-151],[-945.3,-149]], [[-947,-139.2],[-948.7,-128],[-948,-116.1]],
  [[-937.1,-114.1],[-939.5,-102.5],[-940,-91.1]], [[-945.1,-101.3],[-943.3,-90.8],[-941.2,-84.4]]
 ]],
 [406141280,13,[],[
  [[-958,-202.8],[-949.9,-189.9],[-941.6,-175],[-937.6,-165],[-932.9,-150]],
  [[-930.6,-140.2],[-929.5,-130.1]]
 ]],
 [406141282,8,[],[[[-902.8,-144.3],[-896.5,-154.1],[-892.8,-161],[-879.5,-175.1],[-874,-180]]]],
 [406141283,71,[
  [-917.8,-85.1,0],[-911.6,-91.2,0],[-914.1,-100.8,.98],[-904.9,-105.6,.91],
  [-900.8,-114,.92],[-898.8,-125.9,1.03],[-891.9,-137.7,.94],
  [-885,-147.8,.98],[-878.6,-155.7,.94],[-871.6,-160.9,1.18],[-864.6,-171.1,.99],
  [-856.7,-181,1.1],[-848.8,-180.3,0],[-840.4,-188,.9],[-829.9,-200.2,0],
  [-818.7,-204.5,1.08],[-810.3,-203.4,0],[-813.5,-195.5,0]
 ],[
  [[-918.1,-81.6],[-914.6,-94],[-907.9,-108.3]], [[-904.5,-103],[-900.3,-115.4],[-898.4,-124.2]],
  [[-895.8,-133.1],[-889.6,-139.4],[-885,-147.9]], [[-882.6,-153.4],[-875.7,-159.1],[-865.2,-166.5]],
  [[-864.4,-173.4],[-859.7,-181.7],[-850,-179.7]], [[-845.5,-182],[-839.6,-188.4],[-835,-191]],
  [[-831.1,-199.4],[-823.7,-203.7],[-817.2,-204.7],[-803.8,-204.6]],
  [[-835,-194.9],[-833.5,-191.4],[-832.2,-188],[-835.5,-186.1]],
  [[-821.4,-200.8],[-818.5,-198.1],[-816.7,-195.8],[-810.2,-195.7],[-804.9,-197]]
 ]],
 [406141288,7,[],[[[-908,-135.6],[-910.3,-131.9],[-912.7,-127.7]]]]
]

// Walking space and views into both subway heads, P2 and the split.
const views:[Point,Point][]=[
 [[-814,-185.64],[-827.91,-194.66]],[[-950.02,-143.13],[-929.56,-143.95]],
 [[-890.48,-143.12],[-908.28,-139.49]],[[-805.4,-200.26],[-785.06,-201.94]],
 [[-823.66,-197.53],[-803.2,-189.1]],[[-922.21,-119],[-908.2,-191.4]],
 [[-899.2,-181.43],[-949.1,-171.2]]
]
const edge=(x:number,z:number,points:Point[])=>{
 let d=Infinity
 for(let i=0;i<points.length;i++)d=Math.min(d,projectToSegment(x,z,points[i],points[(i+1)%points.length]).distance)
 return d
}
export function plantApproach(data:Scenery,trees:Tree[],clear:(x:number,z:number)=>boolean):Approach{
 const palms:Point[]=[],beds:Bed[]=[]
 let run=0
 const heads=data.buildings.filter(b=>[406141284,406141285,406141286,406141287].includes(b.id))
 for(const [id,count,sites,rows] of profiles){
  const ring=data.ground?.parks.find(p=>p.id===id)?.points
  if(!ring||ring.length!==count)continue
  const rng=random(id)
  const room=(x:number,z:number,r:number)=>{
   if(!clear(x,z)||!contains(x,z,ring)||edge(x,z,ring)<r+.025)return false
   if(heads.some(b=>contains(x,z,b.points)||edge(x,z,b.points)<r+.47))return false
   return views.every(([a,b])=>Math.hypot(x-a[0],z-a[1])>3.15&&(r<.9||projectToSegment(x,z,a,b).distance>2.67))
  }
  for(const [x,z,size] of sites){
   const phase=rng()*tau,tint=.12+rng()*.8
   if(!room(x,z,1)||trees.some(t=>Math.hypot(x-t.x,z-t.z)<5.75)||palms.some(p=>distance(p,[x,z])<5.75))continue
   if(size)trees.push({x,z,size:size*1.22,phase,tint})
   else palms.push([x,z])
  }
  for(const row of rows){
   run++
   for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i],n=Math.ceil(distance(a,b)/1.14)
    for(let j=0;j<n;j++){
     const t=(j+.5)/n
     const x=a[0]+(b[0]-a[0])*t+.23*(rng()-.5),z=a[1]+(b[1]-a[1])*t+.23*(rng()-.5)
     const radius=.57+rng()*.27
     const bank=id===406141279||id===406141283
     const height=bank?.43+rng()*.36:.38+rng()*.28
     if(!room(x,z,radius))continue
     beds.push({id,run,x,z,radius,height})
    }
   }
  }
 }
 return {palms,beds}
}
