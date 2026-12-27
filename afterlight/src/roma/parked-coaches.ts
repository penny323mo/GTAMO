import {
 BufferGeometry,Color,DataTexture,DoubleSide,DynamicDrawUsage,Group,InstancedMesh,LinearFilter,Matrix4,
 MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,Vector3,type Material,
} from 'three'
import {chassis,wheelGeometry} from '../actors/chassis.ts'
import {Surface} from '../actors/mesh.ts'
import {coachStripe,destinationStrokes,transit} from '../actors/transit.ts'
import type {DepotBus} from '../life/depot-fleet.ts'
import {Form,type V} from './furnish-form.ts'

const ivory=0xf0e6cb,rubber=0x191e25,windowTint=0x263846
// A near parked bus and a boarded bus share the actual transit shell, glazing,
// sliding door, wheels and cabin in bind pose. Split only the enamel faces.
function closeBody(){
 const parts={body:new Surface(),lamps:new Surface(),windows:new Surface(),rig:chassis('bus'),paint:0xff00ff}
 wheelGeometry(parts);transit(parts)
 const body=parts.body.geometry(false),c=body.getAttribute('color'),idx=body.index!
 const painted:number[]=[],other:number[]=[]
 for(let i=0;i<idx.count;i+=3){
   const v=idx.getX(i)
   const enamel=c.getX(v)===1&&c.getY(v)===0&&c.getZ(v)===1
   ;(enamel?painted:other).push(v,idx.getX(i+1),idx.getX(i+2))
 }
 // Shared immutable vertices. No second copy of the 16k triangle cabin.
 const livery=new BufferGeometry()
 for(const key of ['position','normal'])livery.setAttribute(key,body.getAttribute(key))
 livery.setIndex(painted);livery.computeBoundingSphere();body.setIndex(other)
 return {body,livery,glass:parts.windows.geometry(false),lights:parts.lamps.geometry(false)}
}
// Reuse the near model's paths, but draw the middle-distance hardware in the
// same opaque instance. No transparent cabinet behind 60 overlapping panes.
function approach(f:Form){
 const front=(x:number,y:number,w:number,h:number,z:number,color:number)=>{
   f.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color)
 }
 const stroke=(x:number,y:number,u:number,v:number,z:number,r:number,color:number)=>{
   const k=r/Math.hypot(u-x,v-y),a=(v-y)*k,b=(x-u)*k
   f.quad([x+a,y+b,z],[u+a,v+b,z],[u-a,v-b,z],[x-a,y-b,z],color)
 }
 const pane=(a:V,b:V,c:V,d:V,lo:number,hi:number)=>{
   const i=f.vertex(a,lo)
   f.vertex(b,lo);f.vertex(c,hi);f.vertex(d,hi)
   f.tri(i,i+1,i+2);f.tri(i,i+2,i+3)
 }
 pane([-1.064,1.207,4.571],[1.064,1.207,4.571],[1.032,2.403,4.539],[-1.032,2.403,4.539],0x253e52,0x64829a)
 front(0,1.164,2.208,.134,4.589,ivory)
 front(0,1.517,2.104,.049,4.579,0x435d70)
 f.block(0,2.558,4.501,2.17,.388,.133,rubber,2.118,.126)
 destinationStrokes(path=>{
   for(let j=1;j<path.length;j++){
     const [x,y]=path[j-1],[u,v]=path[j]
     stroke(x,y,u,v,4.581,.018,0xffb942)
   }
 })
 f.block(0,.736,4.575,1.17,.376,.099,rubber)
 for(let j=0;j<4;j++)front(0,.605+j*.081,1.091,.031,4.63,0x9aafbd)
 // Rear hatch, radiator and clustered tail lights.
 front(0,1.931,2.243,1.447,-4.569,ivory)
 front(0,1.924,1.994,.968,-4.574,rubber)
 pane([.919,1.521,-4.58],[-.919,1.521,-4.58],[-.919,2.321,-4.58],[.919,2.321,-4.58],0x24374c,0x436b86)
 for(let j=0;j<6;j++)front(0,.58+j*.085,1.264,.044,-4.603,rubber)
 for(let j=0;j<11;j++){
   const z=-2.58+j*.275
   f.quad([-.724,3.071,z],[.724,3.071,z],[.724,3.071,z-.098],[-.724,3.071,z-.098],0x748995)
 }
 const pillars=[-4.32,-3.31,-2.24,-1.15,-.053,1.041,2.132,3.226,4.249]
 for(const s of [-1,1]){
   const at=(y:number,z:number,x=1.199):V=>[x*s,y,z]
   const strip=(y:number,z:number,w:number,h:number,col:number,x=1.204)=>{
     f.quad(at(y,z,x),at(y,z+w,x),at(y+h,z+w,x),at(y+h,z,x),col)
   }
   f.block(s*.866,.788,4.566,.448,.37,.115,rubber)
   front(s*.866,.843,.386,.148,4.631,0xcde7f2)
   front(s*.97,.682,.169,.059,4.632,0xf29c2b)
   front(s*.895,.354,.281,.067,4.634,0xabbac3)
   stroke(s*.557,1.177,s*.45,1.46,4.598,.016,rubber)
   stroke(s*.903,1.329,s*.12,1.464,4.6,.021,rubber)
   front(s*.919,.825,.274,.671,-4.618,rubber)
   for(let j=0;j<3;j++)front(s*.919,.642+j*.181,.214,.126,-4.624,j===1?0xf39d32:0xd73d27)
   f.block(s*1.346,2.061,4.39,.148,.321,.135,rubber)
   f.line([[s*1.11,2.568,4.339],[s*1.345,2.531,4.418],[s*1.346,2.144,4.39]],.032,0x353e49,5)
   f.block(s*1.17,2.616,-.015,.075,.3,8.875,ivory)
   f.block(s*1.172,1.248,-.034,.05,.115,8.854,ivory)
   for(const z of [-4.317,4.31])f.block(s*1.163,1.875,z,.071,1.365,.187,ivory)
   for(let j=0;j<pillars.length-(s>0?2:1);j++){
     const a=pillars[j]+.042,b=pillars[j+1]-.042
     pane(at(1.348,a),at(1.348,b),at(2.433,b),at(2.433,a),j%2?0x263a4a:0x293b4b,0x577386)
     strip(2.202,a,b-a,.037,rubber)
   }
   const belt=coachStripe(s)
   for(let j=1;j<belt.length;j++){
     const [,y,z]=belt[j-1],[,v,w]=belt[j]
     for(const [h,t,c] of [[0,.044,ivory],[.085,.019,0xe69435]]){
       f.quad(at(y+h-t,z),at(v+h-t,w),at(v+h+t,w),at(y+h+t,z),c)
     }
   }
   for(const z of [-3.919,-1.533,1.647,3.069])strip(.963,z,.116,.059,0xed9629)
   strip(.312,-1.99,3.98,.047,0x9aaab4)
   for(const z of [-2.465,2.667]){
     f.pipe([s*.84,.425,z],[s*1.21,.425,z],.43,.43,rubber,14)
     // Exposed hub caps only. The back of each hub lies within the tyre.
     for(const [r,x,color,n] of [[.253,1.216,0xb7c3cc,12],[.165,1.222,0x485a6d,10],[.093,1.226,0x8a98a0,8]]){
       const center=f.vertex(at(.425,z,x),color),ring=[]
       for(let j=0;j<n;j++){
         const a=s*j*Math.PI*2/n
         ring.push(f.vertex(at(.425+r*Math.cos(a),z+r*Math.sin(a),x),color))
       }
       for(let j=0;j<n;j++)f.tri(center,ring[j],ring[(j+1)%n])
     }
   }
   f.block(0,.362,s*4.557,2.29,.193,.128,0x353e49)
 }
 f.block(1.194,1.427,3.739,.043,2.167,1.025,rubber)
 for(const z of [3.306,3.782]){
   const at=(h:number,d:number):V=>[1.221,h,z+d]
   pane(at(.446,0),at(.446,.406),at(2.426,.406),at(2.426,0),0x213346,0x52748b)
 }
 f.block(1.227,1.293,3.739,.019,.083,.979,rubber)
 f.block(1.242,1.415,3.728,.02,.795,.031,0xd5983b)
}
function outline(detail:boolean){
 const fittings=new Form(),panels=new Form()
 if(detail){
   panels.casting(0,0,[[.26,2.27,9.01,.14],[.4,2.36,9.19,.13],[1.24,2.37,9.13,.15]],0xffffff)
   fittings.casting(0,0,[[1.237,2.38,9.12,.17],[2.56,2.31,9.04,.18],[2.74,2.28,8.99,.21]],windowTint)
   fittings.casting(0,0,[[2.71,2.375,9.04,.18],[2.87,2.28,8.99,.21]],ivory)
   fittings.block(0,2.969,-1.07,1.69,.19,3.92,0xc6cdd0,1.55,3.75)
   fittings.block(0,2.951,2.55,1.51,.15,1.035,ivory)
   approach(fittings)
 }else{
   // Beyond the approach tier keep the running gear, canopy, belt line and roof pods.
   panels.block(0,.745,0,2.36,.98,9.17,0xffffff)
   fittings.block(0,1.95,0,2.36,1.43,9.12,windowTint,2.28,9.02)
   fittings.block(0,2.77,0,2.37,.216,9.03,ivory,2.28,8.99)
   fittings.block(0,2.97,-1.064,1.68,.19,3.908,0xc4cbc9)
   for(const z of [-2.465,2.667])fittings.block(0,.318,z,2.412,.6,.77,rubber)
   for(const s of [-1,1]){
     const x=1.193*s
     const at=(y:number,z:number):V=>[x,y,z]
     fittings.quad(at(1.18,-4.44),at(1.18,4.44),at(1.31,4.44),at(1.31,-4.44),ivory)
     for(const z of [-3.2,-2.13,-1.06,0,1.06,2.13,3.2])
       fittings.quad(at(1.31,z-.05),at(1.31,z+.05),at(2.63,z+.05),at(2.63,z-.05),rubber)
   }
 }
 return {panels:panels.geometry(),fittings:fittings.geometry()}
}
function shade(){
 const bytes=new Uint8Array(32*64*4)
 for(let j=0;j<64;j++)for(let i=0;i<32;i++){
   const x=Math.abs(i-15.5)/16,z=Math.abs(j-31.5)/32
   const a=Math.max(0,1-Math.pow(x**4+z**4,.25))
   bytes.set([255,255,255,Math.round(234*Math.min(1,a*2.68))],4*(j*32+i))
 }
 const map=new DataTexture(bytes,32,64)
 map.minFilter=map.magFilter=LinearFilter;map.needsUpdate=true
 return new MeshBasicMaterial({map,color:0x0b1018,transparent:true,depthWrite:false,polygonOffset:true,
   polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
type Batch={mesh:InstancedMesh;paint:boolean;drawn:number[]}
export function parkCoaches(root:Group,records:DepotBus[]){
 const close=closeBody(),mid=outline(true),far=outline(false)
 const cabin=new MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.17,side:DoubleSide})
 const paint=new MeshStandardMaterial({roughness:.361,metalness:.23})
 const glass=new MeshStandardMaterial({vertexColors:true,roughness:.14,metalness:.28,transparent:true,opacity:.63,
  side:DoubleSide,depthWrite:false})
 glass.forceSinglePass=true
 const lights=new MeshBasicMaterial({vertexColors:true,toneMapped:false})
 const contact=shade(),all:Batch[]=[]
 function batch(name:string,g:BufferGeometry,m:Material,tint=false,shadow=false){
   const mesh=new InstancedMesh(g,m,Math.max(1,records.length)),drawn:number[]=[]
   mesh.name='Zona B · '+name;mesh.count=0;mesh.visible=false;mesh.userData.drawn=drawn
   mesh.instanceMatrix.setUsage(DynamicDrawUsage)
   if(tint){mesh.setColorAt(0,new Color());mesh.instanceColor!.setUsage(DynamicDrawUsage)}
   mesh.castShadow=shadow;mesh.receiveShadow=m!==contact&&m!==lights
   const b={mesh,paint:tint,drawn}
   root.add(mesh);all.push(b);return b
 }
 const near=[batch('coach close',close.body,cabin,false,true),batch('coach enamel',close.livery,paint,true,true),
   batch('coach windows',close.glass,glass),batch('coach optics',close.lights,lights)]
 const medium=[batch('coach middle',mid.fittings,cabin,false,true),batch('coach skirt',mid.panels,paint,true,true)]
 const distance=[batch('coach distance',far.fittings,cabin),batch('coach far enamel',far.panels,paint,true)]
 const patch=batch('parked shade',new PlaneGeometry(3.56,11.1).rotateX(-Math.PI/2),contact)
 const tint=new Color(),matrix=new Matrix4(),lift=new Matrix4().makeTranslation(0,.006,0)
 const tier=records.map(()=>-1),moved=records.map(r=>[r.x,r.z,r.yaw,r.y,r.support])
 function add(b:Batch,r:DepotBus){
   const k=b.mesh.count++
   b.mesh.setMatrixAt(k,matrix)
   if(b.paint)b.mesh.setColorAt(k,tint.setHex(r.color))
   b.drawn.push(r.seed)
 }
 function update(camera:Vector3,night:number,wet:number){
   paint.roughness=.361-.172*wet;glass.roughness=.18-.095*wet
   cabin.roughness=.49-.147*wet;lights.color.setScalar(.33+.09*night)
   contact.opacity=.7-.055*night+.08*wet
   let changed=false,nearby=false
   for(let i=0;i<records.length;i++){
     const r=records[i],pos=moved[i]
     const d=(camera.x-r.x)**2+(camera.z-r.z)**2+(camera.y-r.y-1.38)**2
     const old=tier[i]
     const next=r.active?-1:d<(old===2?10.8:9.8)**2?2:d<(old===1?67:62)**2?1:d<348**2?0:-1
     if(next>=0)nearby=true
     if(next!==old||pos[0]!==r.x||pos[1]!==r.z||pos[2]!==r.yaw||pos[3]!==r.y||pos[4]!==r.support){
       pos[0]=r.x;pos[1]=r.z;pos[2]=r.yaw;pos[3]=r.y;pos[4]=r.support;tier[i]=next;changed=true
     }
   }
   if(!changed)return nearby
   for(const b of all){b.mesh.count=0;b.drawn.length=0}
   for(let i=0;i<records.length;i++){
     const r=records[i],q=tier[i]
     if(q<0)continue
     if(r.support)matrix.copy(r.support)
     else matrix.makeRotationY(r.yaw).setPosition(r.x,r.y,r.z)
     for(const b of q===2?near:q===1?medium:distance)add(b,r)
     if(r.support)matrix.multiply(lift)
     else matrix.elements[13]=r.y+.006
     add(patch,r)
   }
   for(const {mesh} of all){
     mesh.visible=mesh.count>0
     if(!mesh.visible)continue
     mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
     mesh.computeBoundingSphere()
   }
   return nearby
 }
 return update
}
