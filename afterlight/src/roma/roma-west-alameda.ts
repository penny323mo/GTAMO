/** East side of Alameda Dr. Carlos d'Assumpção at Rua de Roma.
 * Footprint returns © OpenStreetMap contributors, ODbL 1.0.
 * Heights, fixtures and storefront contents are interpretations. */
import {Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {Form} from './furnish-form.ts'
import {officeWall} from './alameda-profile.ts'
import {arcadeShops,type Bay} from './arcade-shops.ts'
import type {Obstacle} from '../sim/physics.ts'

const steel=0x1b5347,brass=0xa1875d
function barrier(f:Form,colliders:Obstacle[],x:number,z0:number,z1:number,bays:number){
 const pitch=(z1-z0)/bays
 colliders.push({x,z:(z0+z1)*.5,width:.104,depth:z1-z0+.105,height:1.01,yaw:0,vault:true})
 for(let i=0;i<=bays;i++){
   const z=z0+i*pitch
   f.column(x,z,[[.105,.066],[.149,.066],[.177,.047],[.954,.041],[.988,.056],[1.031,.046],[1.047,.013]],steel,8)
   if(!i)continue
   for(const y of [.241,.932])f.pipe([x,y,z-pitch],[x,y,z],.027,.027,steel,7,false)
   for(const j of [-1,1])f.pipe([x+.011*j,.254,z-.5*pitch+j*(pitch/2-.055)],
    [x+.011*j,.921,z-.5*pitch-j*(pitch/2-.055)],.019,.019,steel,6,false)
   f.pipe([x-.039,.588,z-.5*pitch],[x+.039,.588,z-.5*pitch],.051,.051,0x266355,10)
 }
}
function noEntry(f:Form,x:number,z:number){
 f.column(x,z,[[.105,.072],[.145,.072],[.172,.041],[2.516,.037],[2.551,.03]],0x7e8381)
 const disc=(r:number,d:number,c:number)=>f.pipe([x,2.34,z+d],[x,2.34,z+d+.019],r,r,c,32)
 disc(.375,.043,0x949895);disc(.37,.062,0xf3efe6);disc(.354,.081,0xb51220)
 f.block(x,2.34,z+.102,.521,.119,.01,0xfff9f4)
}

function phones(f:Form,colliders:Obstacle[],x:number,z:number){
 // Paired street telephones alongside the first granite pier.
 colliders.push({x,z,width:.67,depth:1.37,height:2.23,yaw:0})
 f.block(x,.282,z,.67,.394,1.37,0x292727)
 for(const sign of [-1,1]){
   const a=z+.328*sign
   f.block(x+.066,1.286,a,.411,1.81,.603,0xada99c)
   f.block(x-.143,1.407,a,.031,1.216,.502,0x495252)
   f.block(x-.185,1.358,a,.046,.348,.314,0x938c7f)
   for(const y of [1.339,1.396,1.453])for(const v of [-.047,0,.047])
     f.block(x-.216,y,a+v+.024,.018,.034,.036,0x373b37)
   for(const s of [-1,1]){
     f.block(x-.098,1.502,a+s*.28,.467,1.318,.04,0xd7d4bf)
     f.pipe([x-.272,1.467+.182*s,a-.171],[x-.18,1.467+.182*s,a-.171],.062,.072,0x153f56)
   }
   f.line([[x-.284,1.655,a-.171],[x-.295,1.46,a-.171],[x-.284,1.275,a-.171]],.034,0x214867,9)
   f.line([[x-.257,1.236,a-.158],[x-.253,.995,a-.135],[x-.223,.921,a-.08],[x-.181,.967,a],[x-.165,1.186,a]],.012,0x272728)
   f.block(x-.046,2.135,a,.64,.169,.635,0xc9c7b6)
   f.block(x-.374,2.133,a,.029,.093,.539,0x235878)
 }
}

function pier(f:Form,south:boolean,x:number,z:number,high:number){
 const granite=south?0x494345:0xb6b5af
 const w=south?.76:.988,d=south?.816:1.061
 f.casting(x,z,[[-.031,w+.104,d+.099,.025],[.27,w+.104,d+.099,.025],[.32,w+.049,d+.044,.021]],south?0x302c2e:0x83847e)
 f.block(x,(high+.317)*.5,z,w,high-.317,d,granite)
 for(const t of [-1,1]){
   f.block(x-.5*w-.011,(high+.31)/2,z+t*(d*.5-.039),.031,high-.31,.039,south?0x6b6060:0xcac8bf)
   f.block(x,(high+.31)/2,z+t*d*.5,.017,high-.31,.014,south?0x282625:0x989891)
 }
 for(let h=.83;h<high-.19;h+=.93)f.block(x,h,z,w+.014,.015,d+.015,south?0x312d30:0x888782)
 f.block(x,high-.16,z,w+.143,.19,d+.113,south?0x524a49:0xb3afa5,w+.18,d+.19)
 f.block(x,high-.036,z,w+.26,.105,d+.22,south?0x393333:0xaaa99f)
 return {x,z,width:w+.05,depth:d+.046,height:high,yaw:0}
}

// Wall varies by almost one metre over a block. Keep the soffit,
// granite and shop ribbon on the same slight skew around the corner.
function arcade(f:Form,metal:Form,lights:Form,colliders:Obstacle[],camera:Obstacle[],south:boolean,shops:Bay[]){
 const start=south?10.398:-17.097,end=south?62.78:-69.31
 const bays=south?8:7,pitch=(end-start)/bays
 const deep=south?3.23:3.71,high=south?7.69:8.36
 const cover=south?0x3d3434:0x787675,mid=(start+end)/2
 camera.push({x:officeWall(mid)-deep*.5,z:mid,width:deep+1.17,depth:Math.abs(end-start)+1,
   yaw:Math.atan(south?.01468:.0246),base:high-.23,height:13.45-high+.23})
 for(let k=0;k<=bays;k++){
   const z=start+k*pitch,x=officeWall(z)-deep
   colliders.push(pier(f,south,x,z,high))
   if(!k){
     if(south)phones(metal,colliders,x-.757,z+.91)
     continue
   }
   const center=z-pitch*.5,wall=officeWall(center),w=Math.abs(pitch)
   const side=south?-1:1
   const sill=south?.712:.454
   const bank=!south&&k<=3
   const shop=k===1&&south
   const glass=(south?[0x223434,0x233842,0x444243,0x273239]:[0x333c49,0x4a5253,0x303944,0x313638])[k%4]
   const fascia=bank?0x344fb2:shop?0x6ba0ad:[0x493f39,0x365c55,0x7f393e,0x674e3b,0x527274][k%5]
   // Heavy return slab, inset transom, vents and cap wrapping to the upper storeys.
   const nose=wall-deep-.49
   f.block(wall-deep*.52,high+.212,center,deep+1.17,.47,w+.053,cover)
   f.block(nose+.078,(high+13.14)/2,center,.283,13.14-high,w+.042,south?0x8c7869:0xb6b2a6)
   f.block(nose-.087,high+.11,center,.14,.262,w+.04,south?0x9f7041:0xccc6b9)
   f.block(nose-.034,13.08,center,.455,.305,w+.09,south?0x826f5c:0xa1998e)
   for(let j=0;j<4;j++){
     const az=center+w*(j-1.5)/4
     const span=w/4-.104
     f.block(nose-.083,10.85,az,.12,3.59,span,south?0x82796f:0xaba898)
     f.block(nose-.191,10.99,az,.164,2.16,span-.17,glass)
     f.block(nose-.293,9.85,az,.15,.104,span-.071,0x514e4a)
     metal.block(nose-.239,10.876,az,.136,.067,span-.175,south?brass:0x797976)
   }
   const r=wall-.835
   shops.push({z:center,width:w,glass:r-.327,sign:r-.59,upper:r-.312,sill,south,index:k-1})
   f.block(r+.219,3.83,center,.357,7.73,w+.077,0x393534)
   f.block(r-.066,2.14,center,.261,4.034,w-.04,glass)
   f.block(r-.213,sill*.5,center,.198,sill,w-.251,shop?0x759099:0x43413f)
   const bg=bank?0x64696a:0x37474a
   for(let j=0;j<5;j++){
     const c=center+(j-2)*(w-.47)/5,width=(w-.47)/5
     const door=j===1&&(!bank||k>1)
     f.block(r-.28,door?1.78:1.997,c,.075,door?3.347:2.576,width-.081,
       door?0x1b2829:shop?0x8c836c:bank?bg:glass)
     metal.block(r-.352,1.89,c-width*.5,.096,3.56,.057,0x878586)
     if(door){
       metal.block(r-.407,1.34,c-.344,.069,.645,.043,0xc6b698)
       metal.block(r-.345,2.874,c,.092,.098,width,0x73695e)
     }
     f.block(r-.24,6.04,c,.127,2.826,width-.087,j%2?0x314348:0x293840)
   }
   if(bank&&k===1)for(let i=0;i<25;i++){
     metal.block(r-.354,.781+.103*i,center,.066,.051,w-.27,0x484c50)
   }
   if(shop)for(let i=0;i<4;i++)for(let j=0;j<3;j++){
     const a=center+1.443+i*.409
     metal.block(r-.36,.928+j*.497,a,.036,.396,.331,[0xb0c0af,0xddc793,0xa6987d][(i+j)%3])
     metal.block(r-.39,.988+j*.497,a,.021,.048,.217,0x475944)
   }
   f.block(r-.376,4.015,center,.408,.889,w+.034,fascia)
   f.block(r-.376,3.527,center,.492,.097,w+.029,bank?0xc5bbb3:0x898176)
   f.block(r-.37,4.529,center,.534,.125,w+.05,0x504844)
   f.block(r-.277,7.696,center,.448,.164,w+.029,0x2f2b2b)
   f.block(r-.143,2.226,center+side*(w*.5-.118),.662,4.269,.222,south?0x624f49:0xbebdb6)
   lights.block(r-.541,3.473,center,.085,.041,w-.36,0xffe5bb)
   for(const t of [-1,0,1]){
     const a=center+t*w*.317
     metal.block(wall-deep*.65,high-.029,a,.46,.067,.415,0x353131)
     lights.block(wall-deep*.65,high-.076,a,.289,.045,.279,0xffe2b4)
   }
   colliders.push({x:wall-.667,z:center,width:1.3,depth:w,height:4.62,yaw:0})
 }
}
export function createAlameda(){
 const root=new Group(),colliders:Obstacle[]=[],cameraBounds:Obstacle[]=[]
 root.name='Alameda · arcades at Rua de Roma'
 const f=new Form(),trim=new Form(),lit=new Form()
 barrier(f,colliders,-144.39,-13.52,-8.64,3)
 barrier(f,colliders,-144.31,5.04,9.59,3)
 noEntry(trim,-143.82,-10.21)
 colliders.push({x:-143.82,z:-10.21,width:.119,depth:.119,height:2.7,yaw:0},
  {x:-133.24,z:-7.26,width:.172,depth:.172,height:2.615,yaw:0},
  {x:-139.78,z:3.83,width:1.113,depth:.206,height:1.63,yaw:Math.PI-.123})
 const bays:Bay[]=[]
 for(const south of [false,true])arcade(f,trim,lit,colliders,cameraBounds,south,bays)
 function part(form:Form,label:string,roughness:number,metalness:number){
   const m=new Mesh(form.geometry(),new MeshStandardMaterial({vertexColors:true,roughness,metalness}))
   m.name='roma:alameda:'+label
   m.castShadow=m.receiveShadow=label!=='lights'
   root.add(m)
   return m
 }
 const main=part(f,'arcade',.796,.061),detail=part(trim,'hardware',.47,.354),light=part(lit,'lights',.42,.042)
 light.material.emissive.setHex(0xffdfaf);light.material.emissiveIntensity=.08
 const shops=arcadeShops(bays)
 if(shops)root.add(shops)
 let disposed=false
 return Object.assign(root,{colliders,cameraBounds,
  update(eye:Vector3,night:number,wet:number){
   const distance=Math.hypot(eye.x+139,Math.max(0,Math.abs(eye.z+3)-67))
   main.visible=distance<315
   detail.visible=distance<114
   light.visible=distance<195
   if(shops){shops.visible=distance<195;shops.material.emissiveIntensity=.3+.5*night;for(const o of shops.children)((o as typeof shops).material).emissiveIntensity=night}
   light.material.emissiveIntensity=.07+1.61*night
   main.material.roughness=.796-.206*wet
  },
  dispose(){
   if(disposed)return
   disposed=true
   if(shops)for(const o of shops.children as (typeof shops)[]){o.material.dispose();o.geometry.dispose()}
   if(shops){shops.material.map?.dispose();shops.material.dispose();shops.geometry.dispose()}
   for(const mesh of [main,detail,light]){
     mesh.material.dispose()
     mesh.geometry.dispose()
   }
   root.clear()
  }
 })
}
