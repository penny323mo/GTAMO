/** Field layout, west end of Rua de Roma. See design/roma-west-street.md.
 * Interpolated bay counts, plate seeds, door locations and clearances are
 * game geometry. No plate numbers or individual vehicles were transcribed. */
import type {FurnishingKind,Location,Side} from './furnish-layout.ts'
import type {RomaBay} from './parked-layout.ts'
import type {ParkedPlacement} from './parked.ts'
import type {Paint,Drain} from './marking-layout.ts'
import {gardenEdge} from './alameda-profile.ts'
import {gates,stationsWest,westCrossings,westEdge,westGround,westSides,westSign} from './roma-west-profile.ts'

export function westBays(){
 const bays:RomaBay[]=[]
 function row(key:string,side:Side,x0:number,pitch:number,types:string,clear:number[],depth:number,angle:number){
   const sign=westSign(side)
   for(let i=0;i<types.length;i++){
     const kind=types[i]==='s'?'scooter':types[i]==='v'?'van':'car',small=kind==='scooter'
     const x=x0+i*pitch,seed=810000+key.charCodeAt(0)*100+i
     bays.push({id:key+(i+1),side,seed,x,z:sign*(westEdge(x,side)-depth),yaw:(sign>0?Math.PI:0)+angle,
       width:small?.91:2.42,depth:small?2.08:4.94,kind,estimated:true,vacant:clear.includes(i)})
   }
 }
 // Keep a gap in the double scooter row for riders leaving the inner rank.
 row('G','north',-62.08,2.79,'cvcvccvcccvc',[3,9],2.75,.084)
 row('H','south',-63,2.79,'vcccvc',[2],2.66,-.056)
 row('I','south',-43,.996,'ssssssssssssss',[3,9],1.31,-.138)
 row('J','south',-129.46,2.76,'ccvcvccvccvcc',[2,8,11],2.69,.062)
 row('K','north',-102.27,2.77,'cvccc',[3],2.74,-.042)
 row('L','north',-129.82,.988,'s'.repeat(25),[4,5,10,13,17,18,22],1.23,.099)
 row('M','north',-129.82,.988,'s'.repeat(25),[0,4,5,9,10,13,17,18,22],4.13,-.107)
 return bays
}
export function westParking():ParkedPlacement[]{
 const colours=[0x254054,0xdddfdc,0x34383a,0xe9ebe5,0xb6bec7,0x643035,0xdddcd5,0x30313e,0xb49172]
 return westBays().filter(p=>!p.vacant).map(({kind,seed,x,z,yaw})=>{
   const bike=kind==='scooter'
   return {kind,seed,x,z,yaw:yaw+.026*Math.sin(seed*179),
     color:bike?undefined:colours[(seed*7+Math.floor(seed/3))%colours.length],
     reversed:bike?seed%8===0:seed%3!==2}
 })
}

export function westFurniture(){
 const plan:Location[]=[]
 for(const side of westSides){
   const dir=westSign(side),n=dir<0
   const add=(kind:FurnishingKind,x:number,offset:number,size=1,depth?:number)=>{
     const edge=westEdge(x,side),z=dir*(depth??edge+offset)
     const y=westGround(x,z)
     if(y===undefined||Math.abs(y-.105)>.001)throw Error('Unseated west fixture '+[kind,x,z,y])
     plan.push({kind,x,y,z,size,side,id:'W-'+side+'-'+kind+'-'+plan.length,variant:91+plan.length,
       setback:Math.abs(z)-edge,source:'westCourt',estimated:true,yaw:n?0:Math.PI})
   }
   const [a,b]=gates[side]
   for(const mid of [a,b])for(const sign of [-1,1]){
     const x=mid+sign*3.53
     for(const depth of n?[7.44,9.13,10.98,12.66]:[2.12,3.89,5.56])add('post',x,0,.94,depth)
   }
   for(let x=a+4.85;x<=b-4.5;x+=1.58)add('post',x,.37,.94)
   for(const x of [-142.61,-140.96,-139.31,-138.19,-134.21,-27.26,-25.39,-21.25,-19.66,-18.03,-16.34])
     add('post',x,.41,.98)
   for(const x of n?[-130.38,-119.6,-107.75,-99.9,-89.92,-62.29,-50.18,-40.04,-30.38]:
       [-128.92,-117.31,-105.83,-96.21,-61.72,-49.09,-40.96,-30.36]){
     add('tree',x,.76,.88+.108*Math.cos(x))
   }
   add('sapling',a+5.42,1.89,.96)
   add('sapling',b-5.21,1.89,.94)
   add('tree',n?-20.21:-18.46,1.98,n?1.14:.98)
   add('tree',n?-141.13:-140.78,2.24,.95)
   if(n){
     for(const x of [-128.09,-92.73,-75.95,-57.07,-31.97])add('arm',x,.43)
     for(const x of [-96.21,-52.45,-34.65])add('meter',x,.346)
     add('hydrant',-138.95,1.47)
   }else{
     for(const x of [-125.22,-112.84,-98.11,-59.61])add('meter',x,.33)
   }
 }
 return plan
}

export function paintWest(paint:Paint[],drainage:Drain[]){
 const rect=(kind:Paint['kind'],x:number,z:number,w:number,d:number)=>{
   paint.push({id:'west-'+paint.length,kind,holes:[],points:[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]})
 }
 for(const x of westCrossings){
   const n=-Math.min(westEdge(x-1.38,'north'),westEdge(x+1.38,'north'))+.28
   const s=Math.min(westEdge(x-1.38,'south'),westEdge(x+1.38,'south'))-.28
   const pitch=(s-n)/9.5
   for(let j=0;j<10;j++)rect('zebra',x,n+(j+.25)*pitch,2.76,.50*pitch)
 }
 for(const s of westSides){
   const sign=westSign(s)
   const t=stationsWest(s)
   for(let j=1;j<t.length;j++){
     const a=t[j-1],b=t[j],mid=(a+b)/2
     const za=westEdge(a,s),zb=westEdge(b,s)
     if(Math.max(za,zb)>(s==='north'?8.7:3.55)||gates[s].some(g=>Math.abs(g-mid)<3.34))continue
     paint.push({kind:'edge',id:'west-'+paint.length,holes:[],points:[
       [a,sign*(za-.195)],[a,sign*(za-.284)],[b,sign*(zb-.284)],[b,sign*(zb-.195)]]})
   }
   for(const x of s==='north'?[-141.5,-79.11,-26.72,-17.84]:[-139.46,-76.25,-20.33]){
     const yaw=-Math.atan(sign*(westEdge(x+.5,s)-westEdge(x-.5,s)))
     drainage.push({kind:'grate',id:'west-drain-'+x,x,y:0,z:sign*(westEdge(x,s)-.504),width:.74,depth:.38,yaw})
   }
 }
 // Faded split arrows just beyond the Alameda zebra. The dashed
 // separation is an internal guide within the one-way approach.
 for(const [hand,z,turn] of [['left',-4.22,-1],['right',-1.13,1]] as const){
   let part=0
   const trace=(pts:number[][])=>paint.push({kind:'guide',id:'west-turn-'+hand+'-'+part++,holes:[],
     points:pts.map(([u,v])=>[-129.36+u,z+turn*v])})
   trace([[-1.94,-.099],[.85,-.099],[.66,-.398],[1.96,0],[.66,.398],[.85,.099],[-1.94,.099]])
   trace([[-.98,.099],[-.68,.73],[-.87,.85],[.08,1.08],[-.43,.31],[-.53,.54],[-.77,.099]])
 }
 for(const x of [-130,-124.57,-113.54,-108.1,-97.55,-92.05,-86.6,-81.15,-75.7,-70.25,-64.8,-53.1,-47.5,-37.51,-32.04])
   rect('guide',x,-2.64,1.78,.09)
 for(const [z0,z1] of [[-28.3,-16.01],[14.98,31.02]]){
   const n=z0<0?2:3
   for(let j=0;j<=n;j++){
     const z=z0+(z1-z0)*j/n
     rect('outline',gardenEdge(z)+1.232,z,2.34,.075)
   }
   for(const dir of [.087,2.391]){
     paint.push({kind:'outline',id:'west-bay-'+z0+'-'+dir,holes:[],points:[
       [gardenEdge(z0)+dir-.037,z0],[gardenEdge(z0)+dir+.037,z0],
       [gardenEdge(z1)+dir+.037,z1],[gardenEdge(z1)+dir-.037,z1]]})
   }
 }
 for(const x of [-119,-103,-58,-43])rect('guide',x,-2.64,1.78,.09)
 rect('stop-line',-15.24,-.36,.29,7.04)
 for(const x of [-111.16,-79.32,-32.7]){
   drainage.push({kind:'round',id:'west-sewer-'+x,x,y:0,z:-3.54,width:.648,depth:.648,yaw:0})
   drainage.push({kind:'utility',id:'west-box-'+x,x,y:.105,z:-14.06,width:.86,depth:.55,yaw:0})
 }
}
