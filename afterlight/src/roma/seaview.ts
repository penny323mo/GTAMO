/** 海景花園・利景閣. Rings and heights © OpenStreetMap contributors, ODbL 1.0.
 * The bay rhythm and finishes are an original study. See design/roma/zone-b/seaview.md. */
import {
 DataTexture,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,
 RepeatWrapping,type Vector3,
} from 'three'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {edges,locate,type Edge} from './sightline-kit.ts'
import {Sheet,at,rnd,tone} from './west-kit.ts'

const podium=334133654,tower=334133648
const ivory=0xe7e3da,jade=0x81a69a,trim=0x456e66,aluminium=0xacb5ab
const deck=13.8,roof=55.4
type Parts={stone:Sheet;glass:Sheet;warm:Sheet;hardware:Sheet;silhouette:Sheet}

// © OpenStreetMap contributors (ODbL). Retain the ordered coordinates,
// including the courtyard. Area alone cannot distinguish shifted corners.
const garageRing:Point[]=[[-378.5,163.22],[-377.55,209.71],[-377.34,219.65],[-431.5,220.55],[-431.64,213.68],
 [-432.66,164.12],[-428.41,164.05],[-421.99,163.94],[-388.46,163.39]]
const homeRing:Point[]=[[-391.02,190.85],[-387.81,190.79],garageRing[8],...garageRing.slice(0,8),
 [-421.33,191.62],[-417.37,191.54],[-415.43,194.26],[-414.72,200.41],[-416.68,203.21],
 [-422.17,203.43],[-421.9,209.68],[-387.51,208.32],[-387.76,202.64],[-389.92,202.72],
 [-391.3,200.29],[-392.2,194.08]]

// Both ways have base=0 and share their outer edges. A clipped or changed
// ring must never erase the ordinary building.
function matches(b:Building|undefined,id:number):b is Building{
 if(!b||b.id!==id||b.base!==0||b.heightSource!=='height')return false
 const block=id===podium,p=b.points,ring=block?garageRing:homeRing
 return b.height===(block?deck:roof)&&(block||b.levels===16)&&p.length===ring.length&&
   ring.every(([x,z],i)=>p[i]?.[0]===x&&p[i][1]===z)
}

// Four returns leave an actual void in the wall. Only the backing surface
// spans it, at a separate depth. This also works on the courtyard's facets.
function reveal(s:Sheet,f:Edge,a:number,b:number,lo:number,hi:number,depth:number,paint:number){
 const p=(x:number,y:number,z:number)=>at(f,x,y,z)
 const A=p(a,lo,0),B=p(b,lo,0),C=p(b,hi,0),D=p(a,hi,0)
 const e=p(a,lo,-depth),h=p(a,hi,-depth),g=p(b,hi,-depth),k=p(b,lo,-depth)
 s.quad(A,e,h,D,tone(paint,.77));s.quad(k,B,C,g,tone(paint,.67))
 s.quad(A,B,k,e,tone(paint,.96));s.quad(h,g,C,D,tone(paint,.44))
}

function parking(p:Parts,f:Edge){
 const {stone:s,hardware:h,silhouette:far}=p
 const count=Math.max(1,Math.round(f.l/6.4)),w=f.l/count
 const cap=deck-.89,step=cap/3
 for(let j=0;j<3;j++){
   const l=j*step,t=l+step,lo=l+(j?1.14:.94),hi=t-.61
   far.face(f,0,f.l,l,lo,0,jade);far.face(f,0,f.l,lo,hi,0,0x384a47)
   far.face(f,0,f.l,hi,t,0,jade)
   s.face(f,0,f.l,l,lo,0,jade);s.face(f,0,f.l,hi,t,0,jade)
   for(let i=0;i<count;i++){
     const left=i*w,right=left+w,a=left+.36,b=right-.36
     const depth=j ? .98 : 1.16
     s.face(f,left,a,lo,hi,0,jade);s.face(f,b,right,lo,hi,0,jade)
     reveal(s,f,a,b,lo,hi,depth,jade)
     s.face(f,a,b,lo,hi,-depth,tone(0x263534,.78+rnd(i*19+j)*.34))
     // The inner beam and support sit behind the street-side ventilation slots.
     s.trim(f,a+(b-a)*.68,(lo+hi)/2,-.62,.24,hi-lo-.02,.36,0x455753)
     s.face(f,a,b,hi-.28,hi-.02,-.57,0x36433f)
     if(j){
       h.trim(f,(a+b)*.5,lo+.18,-.15,b-a-.045,.055,.075,aluminium)
       for(let k=1;k<=3;k++){
         const post=a+(b-a)*k/4
         h.face(f,post-.023,post+.023,lo+.01,lo+.34,-.175,trim)
       }
     }else{
       // Diagonal ventilation screen. Every strip ends at a jamb or a rail.
       const l=lo+.08,t=hi-.08
       for(const side of [-1,1]){
         const d=side===1?-.135:-.185
         for(let q=a-(t-l);q<b-.04;q+=.43){
           const u=Math.max(0,a-q),v=Math.min(t-l,b-.035-q)
           if(v-u<.04)continue
           const point=(i:number,dx:number)=>at(f,q+i+dx,side>0?l+i:t-i,d)
           const from=side>0?u:v,to=side>0?v:u
           h.quad(point(from,0),point(from,.035),point(to,.035),point(to,0),0xc6d2c6)
         }
       }
       for(const y of [l,t])h.trim(f,(a+b)/2,y,-.093,b-a-.02,.067,.14,trim)
     }
   }
   h.trim(f,f.l*.5,t-.12,.052,f.l-.06,.079,.058,0x5b8377)
 }
 s.face(f,0,f.l,cap,deck,0,ivory);far.face(f,0,f.l,cap,deck,0,ivory)
 s.trim(f,f.l/2,deck-.25,.21,f.l-.015,.34,.215,0xeae4d6)
 s.trim(f,f.l/2,.19,.064,f.l-.06,.36,.07,0x627572)
}

function condenser(h:Sheet,f:Edge,x:number,y:number){
 // Two brackets, an enamel casing and a recessed dark intake with louvres.
 for(const u of [x-.31,x+.31])h.trim(f,u,y-.324,.48,.059,.073,.49,0x6d7777)
 h.trim(f,x,y,.437,.86,.56,.442,0xc3c5b9)
 h.face(f,x-.35,x+.19,y-.222,y+.222,.445,0x425256)
 for(let j=-2;j<=2;j++)h.face(f,x-.35,x+.19,y+j*.078-.013,y+j*.078+.013,.456,aluminium)
}

function housing(p:Parts,f:Edge,face:number){
 const {stone:s,hardware:h,silhouette:far}=p
 const end=face===2||face===8||face===9
 const outside=face>=3&&face<=7
 const count=end?1:Math.max(1,Math.round(f.l/4.75)),w=f.l/count
 const crown=roof-.74,step=(crown-deck)/13
 if(f.l<3){
   s.face(f,0,f.l,deck,crown,0,ivory);far.face(f,0,f.l,deck,crown,0,ivory)
 }else for(let j=0;j<13;j++){
   const y=deck+step*j,lo=y+.85,hi=y+step-.59
   const paint=tone(ivory,.94+.06*rnd(face*37+j))
   s.face(f,0,f.l,y,lo,0,paint);s.face(f,0,f.l,hi,y+step,0,paint)
   if(f.l>8&&!end){
     far.face(f,0,f.l,y,lo,0,ivory);far.face(f,0,f.l,lo,hi,0,0x73938e)
     far.face(f,0,f.l,hi,y+step,0,ivory)
   }else far.face(f,0,f.l,y,y+step,0,ivory)
   for(let i=0;i<count;i++){
     const seed=face*1223+j*67+i,x=(i+.5)*w
     const span=end ? .87 : w*(i%4===2 ? .69 : .83)
     const a=x-span/2,b=x+span/2
     s.face(f,i*w,a,lo,hi,0,paint);s.face(f,b,(i+1)*w,lo,hi,0,paint)
     reveal(s,f,a,b,lo,hi,.32,trim)
     const pane=rnd(seed)<.33?p.warm:p.glass
     pane.face(f,a,b,lo,hi,-.32,tone(rnd(seed+175)>.62?0x819e99:0x557773,.76+.36*rnd(seed+97)))
     s.face(f,a,b,hi-.37,hi-.30,-.24,trim)
     if(end)continue
     for(const dir of [-1,1]){
       const u=x+dir*span*.19
       s.face(f,u-.043,u+.043,lo,hi,-.206,0x42655f)
     }
     if(!outside)continue
     // Small differences in open curtains, sill shadows and service racks
     // break the repetition without moving the mapped façade or street edge.
     h.trim(f,x,lo-.06,.108,span+.14,.108,.114,0xb3c4b8)
     if(rnd(seed+190)<.29)h.face(f,a+.04,a+span*.21,lo+.04,hi-.40,-.282,0xaebdb3)
     if(rnd(seed+193)<.23)condenser(h,f,b-.43,lo-.47)
   }
 }
 for(const sheet of [s,far])sheet.face(f,0,f.l,crown,roof,0,0xd5dcd2)
 s.trim(f,f.l*.5,roof-.52,.13,f.l-.02,.135,.14,trim)
 s.trim(f,f.l*.5,roof-.105,.24,f.l-.02,.19,.25,0x94aa9f)
}

function tiles(){
 // A repeating ceramic joint and subtle mineral variation, no image inputs.
 const size=64,pixels=new Uint8Array(size*size*4)
 for(let i=0;i<size*size;i++){
   const x=i%size,y=Math.floor(i/size),seam=x%8===0||y%8===0
   const value=225+Math.round(16*rnd((x>>3)*11+(y>>3))+11*rnd(i))-(seam?27:0)
   pixels.set([value,value,value,255],i*4)
 }
 const t=new DataTexture(pixels,size,size)
 t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true
 t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(6,6);t.needsUpdate=true
 return t
}

export function createSeaview(buildings:readonly Building[]){
 const root=new Group(),claimed:number[]=[],colliders:Obstacle[]=[]
 root.name='海景花園・利景閣'
 const coarse=new Group(),street=new Group(),close=new Group()
 const materials:MeshStandardMaterial[]=[]
 let ceramic:DataTexture|undefined,released=false
 const base=buildings.find(b=>b.id===podium),homes=buildings.find(b=>b.id===tower)
 function outline(points:Point[],bottom:number,top:number){
   for(const f of edges(points)){
     const [x,z]=locate(f,f.l/2,-.20)
     colliders.push({x,z,width:f.l+.04,height:top-bottom,base:bottom,depth:.40,yaw:f.yaw})
   }
 }
 if(matches(base,podium)&&matches(homes,tower)){
   claimed.push(podium,tower)
   outline(base.points,0,deck);outline(homes.points,deck,roof)
   const p:Parts={stone:new Sheet(),glass:new Sheet(),warm:new Sheet(),hardware:new Sheet(),silhouette:new Sheet()}
   for(const f of edges(base.points))parking(p,f)
   edges(homes.points).forEach((f,i)=>housing(p,f,i))
   for(const sheet of [p.stone,p.silhouette]){
     sheet.roof(base.points,deck,0x9caa9d);sheet.roof(homes.points,roof,0xb6bbb5)
   }
   ceramic=tiles()
   const stone=new MeshStandardMaterial({vertexColors:true,map:ceramic,bumpMap:ceramic,bumpScale:.013})
   const glass=new MeshStandardMaterial({vertexColors:true,metalness:.35})
   const warm=new MeshStandardMaterial({vertexColors:true,metalness:.27,emissive:0xffc077,emissiveIntensity:0})
   const metal=new MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.51})
   const far=new MeshStandardMaterial({vertexColors:true,roughness:.7})
   materials.push(stone,glass,warm,metal,far)
   coarse.name='seaview:skyline';street.name='seaview:elevation';close.name='seaview:hardware'
   stone.name='stone';glass.name='glazing';warm.name='rooms';metal.name='fittings';far.name='silhouette'
   p.stone.bake(street,stone,true);p.glass.bake(street,glass,false);p.warm.bake(street,warm,false)
   p.hardware.bake(close,metal,true);p.silhouette.bake(coarse,far,false)
   root.add(street,close,coarse)
   // Sheet also supplies UV1 for the hotels’ emissive palettes. This site
   // uses a separate warm-glass material and never samples that channel.
   root.traverse(o=>{if(o instanceof Mesh)o.geometry.deleteAttribute('uv1')})
   coarse.visible=false
 }
 return Object.assign(root,{claimed,colliders,
   update(camera:Vector3,night:number,wet:number){
     if(released||!claimed.length)return
     const d=Math.hypot(Math.max(0,Math.abs(camera.x+405)-28),Math.max(0,Math.abs(camera.z-192)-29))
     // Hysteresis keeps transitions quiet when the chase arm swings near a threshold.
     street.visible=d<(street.visible?286:258);coarse.visible=!street.visible
     close.visible=d<(close.visible?106:94)
     const [stone,glass,warm]=materials
     stone.roughness=.84-.26*wet
     glass.roughness=warm.roughness=.32-.15*wet
     warm.emissiveIntensity=.51*night
   },
   dispose(){
     if(released)return
     released=true
     root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
     for(const m of materials)m.dispose()
     ceramic?.dispose();root.removeFromParent();root.clear()
   },
 })
}
