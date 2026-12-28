/** Jardim das Artes. Ground-level pavilions occupy part of each eave projection.
 * See design/roma/arts-shelters.md and arts-identity.md for the photo evidence. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

type Site={id:number;cx:number;cz:number;rx:number;rz:number;scale:number;height:number;
  vents:boolean;entries:number[];bays:number;outline:Point[]
  grille?:{bay:number;inset:number;blades:number;colour:number;dividers:number}
  belt:number;spread:number;wide:boolean;closed?:boolean}
const sites:Site[]=[
  {id:405596035,cx:-740.334,cz:-263.359,rx:0,rz:0,scale:0.632,height:3.72,
    vents:true,entries:[3],bays:12,belt:.04,spread:.71,wide:true,closed:true,
    grille:{bay:11,inset:.24,blades:16,colour:0x929697,dividers:0},outline:[
      [-747.23,-266.0],[-745.18,-267.39],[-743.85,-267.74],[-742.43,-268.02],[-740.64,-267.92],
      [-737.89,-267.69],[-736.0,-267.29],[-734.07,-266.44],[-732.87,-265.1],[-732.38,-263.98],
      [-732.51,-262.64],[-733.0,-261.71],[-734.2,-260.22],[-735.4,-259.3],[-736.68,-258.84],
      [-737.97,-258.68],[-739.5,-258.7],[-741.07,-258.74],[-744.66,-259.46],[-746.22,-260.12],
      [-747.15,-261.06],[-748.37,-263.18],[-748.23,-264.66],
    ]},
  {id:405596040,cx:-691.426,cz:-265.698,rx:0.35,rz:0.4,scale:0.661,height:3.84,
    vents:true,entries:[10,11,15],bays:16,belt:.202,spread:.78,wide:false,outline:[
      [-697.63,-270.32],[-694.91,-270.91],[-691.74,-271.03],[-689.72,-271.04],[-687.08,-270.55],
      [-684.02,-269.61],[-682.27,-268.23],[-680.98,-266.09],[-681.04,-264.84],[-681.81,-263.68],
      [-682.93,-262.57],[-684.64,-261.49],[-686.67,-260.52],[-689.23,-260.3],[-691.87,-260.19],
      [-695.3,-260.76],[-697.43,-261.41],[-699.35,-262.19],[-700.77,-263.27],[-701.63,-265.03],
      [-701.49,-267.05],[-700.56,-268.6],[-699.21,-269.69],
    ]},
  {id:405596045,cx:-637.684,cz:-266.981,rx:1.0,rz:0.52,scale:0.569,height:3.71,
    vents:false,entries:[9,10],bays:12,belt:.119,spread:.76,wide:true,
    grille:{bay:6,inset:.202,blades:26,colour:0xd1d2cb,dividers:0},outline:[
      [-642.57,-271.1],[-639.26,-272.27],[-636.39,-271.99],[-633.2,-271.0],[-630.39,-269.12],
      [-630.0,-267.48],[-630.22,-265.49],[-632.07,-263.12],[-635.39,-261.95],[-638.36,-261.97],
      [-641.52,-262.65],[-644.83,-264.44],[-645.43,-266.62],[-645.04,-268.68],
    ]},
  {id:405596046,cx:-584.194,cz:-268.381,rx:0.42,rz:0.05,scale:0.663,height:3.66,
    vents:false,entries:[9],bays:12,belt:.038,spread:.68,wide:true,
    grille:{bay:0,inset:.036,blades:10,colour:0x53595a,dividers:2},outline:[
      [-585.6,-273.22],[-582.88,-273.3],[-578.37,-271.91],[-576.73,-270.06],[-576.89,-268.19],
      [-577.82,-265.9],[-579.61,-264.41],[-582.16,-263.66],[-585.63,-263.57],[-588.01,-263.95],
      [-590.14,-264.96],[-591.37,-266.35],[-591.44,-268.75],[-590.61,-270.79],[-588.94,-272.34],
    ]},
]

function matches(b:Building,site:Site){
 return b.base===0&&b.kind==='yes'&&!b.zh&&!b.pt&&b.height===null&&b.levels===null&&
   b.heightSource==='unknown'&&b.points.length===site.outline.length&&
   b.points.every(([x,z],i)=>x===site.outline[i][0]&&z===site.outline[i][1])
}

type Batch={wall:Form;metal:Form;roof:Form;details:Form;shadow:Form;colliders:Obstacle[]}
const pale=0xe0ded4,steel=0x50595c,slate=0x383e43,granite=0xb7ac99,screen=0x65635d
const tau=2*Math.PI

/** Find the eave position by angle through the convex survey ring. Panel spacing
 * and the braced shell follow the same local radial section. */
function pavilion(site:Site,{wall,metal,roof,details,shadow,colliders}:Batch){
 const {cx,cz,rx,rz,outline,scale:k,height:h,bays:n,entries}=site
 const station=outline.map(([x,z])=>{
   let t=Math.atan2(z-cz,x-cx)
   if(t<0)t+=tau
   return {t,x:x-cx,z:z-cz}
 }).sort((a,b)=>a.t-b.t)
 station.push({...station[0],t:station[0].t+tau})
 function edge(u:number){
   let t=(u/n%1+1)%1*tau
   if(t<station[0].t)t+=tau
   let i=1
   while(i<station.length-1&&station[i].t<t)i++
   const a=station[i-1],b=station[i]
   const x=Math.cos(t),z=Math.sin(t)
   const d=(a.x*b.z-a.z*b.x)/(x*(b.z-a.z)-z*(b.x-a.x))
   return [x*d,z*d]
 }
 const at=(u:number,s:number,y:number,anchor=1):V=>{
   const [x,z]=edge(u)
   return [cx+x*s+rx*anchor,y,cz+z*s+rz*anchor]
 }
 const eave=(u:number)=>h+.127*Math.cos(u*tau/n*2+.43)+.071*Math.cos(u*tau/n)
 const mesh=(f:Form,a:number,b:number,y:number,v:number,r:number,c:number,shade=1)=>{
   f.quad(at(a,r,y),at(a,r,v),at(b,r,v),at(b,r,y),c,shade)
 }
 const panel=(f:Form,a:number,b:number,y:number,v:number,r:number,c:number,back:number,start=true,end=true)=>{
   mesh(f,a,b,y,v,r,c)
   f.quad(at(a,r,y),at(b,r,y),at(b,back,y),at(a,back,y),c,.66)
   f.quad(at(a,r,v),at(a,back,v),at(b,back,v),at(b,r,v),c,1.04)
   if(start)f.quad(at(a,r,y),at(a,back,y),at(a,back,v),at(a,r,v),c,.69)
   if(end)f.quad(at(b,r,y),at(b,r,v),at(b,back,v),at(b,back,y),c,.86)
 }
 const joint=(a:V,b:V)=>{
   const x=b[0]-a[0],z=b[2]-a[2]
   colliders.push({x:(a[0]+b[0])/2,z:(a[2]+b[2])/2,width:Math.hypot(x,z)+.04,
     height:h-.11,depth:.24,yaw:-Math.atan2(z,x)})
 }
 const aperture=(u:number)=>{
   const a=u+.022,b=u+.978
   mesh(shadow,u,u+1,.008,2.34,k-.088,0x302f2e)
   for(const end of [a,b]){
     wall.quad(at(end,k-.088,.008),at(end,k-.088,2.34),at(end,k+.003,2.34),at(end,k+.003,.008),granite)
     details.pipe(at(end,k+.004,.01),at(end,k+.004,2.33),.037,.037,steel,6,false)
   }
   wall.quad(at(a,k,2.34),at(a,k-.088,2.34),at(b,k-.088,2.34),at(b,k,2.34),granite)
   wall.quad(at(a,k,.012),at(b,k,.012),at(b,k-.088,.012),at(a,k-.088,.012),granite)
   for(const t of [u+.075,u+.5,u+.925])details.pipe(at(t,k-.078,.018),at(t,k-.078,2.29),.034,.034,steel,5,false)
   for(let i=0;i<2;i++)mesh(metal,u+.078+.424*i,u+.496+.424*i,.02,2.29,k-.084,screen)
   panel(details,a,b,2.29,2.344,k+.004,steel,k-.05)
 }
 // The service faces remain solid at distance. The narrow silver leaves and
 // wide dark shutter have folded blades in front of a recessed backing.
 const grille=(g:NonNullable<Site['grille']>)=>{
   const a=g.bay+g.inset,b=g.bay+1-g.inset
   mesh(shadow,a,b,0,2.36,k-.079,0x22292c)
   mesh(metal,a,b,.012,2.334,k-.042,0x384044)
   for(const t of [a,b])panel(metal,t-.014,t+.014,0,2.36,k+.012,pale,k-.082)
   panel(metal,a,b,2.298,2.352,k+.012,pale,k-.082)
   panel(metal,a,b,.005,.072,k+.011,steel,k-.082)
   const pitch=2.22/g.blades
   for(let j=0;j<g.blades;j++){
     const y=.076+pitch*j
     mesh(details,a,b,y,y+pitch*.16,k+.002,g.colour,.85)
     details.quad(at(a,k+.002,y+pitch*.16),at(a,k-.018,y+pitch*.75),
       at(b,k-.018,y+pitch*.75),at(b,k+.002,y+pitch*.16),g.colour)
   }
   for(let j=1;j<=g.dividers;j++){
     const t=a+(b-a)*j/(g.dividers+1)
     panel(metal,t-.009,t+.009,.07,2.3,k+.004,slate,k-.068)
   }
 }
 for(let i=0;i<n;i++){
   const door=entries.includes(i),screen=site.grille?.bay===i?site.grille:null
   if(door)aperture(i)
   if(screen)grille(screen)
   for(let j=0;j<2;j++){
     const a=i+.5*j,b=a+.5
     joint(at(a,k+.025,0),at(b,k+.025,0))
     const top=2.948+site.belt
     // Leave daylight underneath the canopy instead of hiding fins behind
     // an opaque wall. The pool pavilion retains its darker inner screen.
     mesh(shadow,a,b,door||screen?2.33:0,top,k-.014,slate)
     if(site.closed)mesh(shadow,a,b,top,h-.075,k-.076,slate)
     roof.tri(roof.vertex([cx+rx,top,cz+rz],steel),roof.vertex(at(b,k-.021,top),steel),roof.vertex(at(a,k-.021,top),steel))
     const l=screen&&j?i+1-screen.inset:a,r=screen&&!j?i+screen.inset:b
     if(!door){
       if(screen)mesh(shadow,l,r,0,2.33,k-.014,slate)
       // Cap a continuous plinth only where an opening exposes its end.
       panel(wall,l,r,0,.529,k+.015,granite,k-.018,
         l>a||(!j&&entries.includes((i+n-1)%n)),r<b||(j===1&&entries.includes((i+1)%n)))
       panel(details,l+.002,r-.002,.531,.55,k+.016,0xd8cbb2,k-.016)
     }
     // Keep the faceted curve at mid-bay but omit the extra vertical seam
     // on the wider sheets. A grille takes only the lower three courses.
     for(let t=door?3:0;t<4;t++){
       const y=.551+t*.599,cut=screen&&t<3
       const u=cut?l:a,v=cut?r:b
       const left=site.wide&&j&&!cut?u:u+.005,right=site.wide&&!j&&!cut?v:v-.005
       panel(metal,left,right,y+.014,y+.591,k,t===3?0xc3c2bc:0xd9d9d5,k-.011,left!==u,right!==v)
     }
     panel(metal,a,b,2.948,top,k+.003,0xcccdc8,k-.021,false,false)
     if(!j){
       metal.pipe(at(a,.918,eave(a)-.129,.15),at(a,k-.051,h-.185),.046,.046,slate,6,false)
       metal.pipe(at(a,k-.02,top-.025),at(a,k-.02,h-.07),.037,.037,steel,6,false)
     }
   }
   if(!door&&!screen){
     // Paired rods fan out from a single angular stone shoe. The two tips
     // land separately at the soffit, above pedestrian head height.
     const foot=i+.5
     panel(wall,foot-.072,foot+.072,.004,.576,k+.069,0x978d7f,k-.012)
     panel(details,foot-.073,foot+.073,.576,.599,k+.07,0xb1a797,k-.013)
     for(const side of [-1,1]){
       const t=foot+.015*side,v=foot+site.spread*side
       const start=at(t,k+.044,.574),end=at(v,.906,eave(v)-.106,.12)
       metal.pipe(start,end,.045,.038,steel,7,false)
       details.pipe(start,[start[0]+(end[0]-start[0])*.04,start[1]+(end[1]-start[1])*.04,
         start[2]+(end[2]-start[2])*.04],.061,.057,slate,7,true)
     }
   }
 }
 // The lip has a hollow ventilated soffit below and a shallow central rise.
 const rim=station.slice(0,-1).flatMap((a,i)=>{
   const u=n*a.t/tau,w=n*station[i+1].t/tau
   return [u,(u+w)/2]
 })
 for(let j=0;j<rim.length;j++){
   const u=rim[j],w=rim[(j+1)%rim.length]
   const a=at(u,1,eave(u),0),b=at(w,1,eave(w),0)
   const p=at(u,1,eave(u)-.128,0),q=at(w,1,eave(w)-.128,0)
   roof.quad(p,a,b,q,0xbdbdb9)
   roof.tri(roof.vertex([cx,h+.17,cz],0xaeaead),roof.vertex(b,pale),roof.vertex(a,pale))
   roof.tri(roof.vertex([cx,h-.086,cz],0x555655),roof.vertex(p,0x8b8d8b),roof.vertex(q,0x8b8d8b))
   metal.pipe(at(u,.997,eave(u)-.055,0),at(w,.997,eave(w)-.055,0),.092,.092,pale,8,false)
 }
 if(site.vents){
   for(let i=0;i<n;i++){
     // The west pair has a short raised screen. Keep its face above the
     // folded cap, well below the former autogenerated upper storeys.
     panel(metal,i+.007,i+.993,h+.04,h+.793,.32,0xc3c5c4,.312)
     mesh(shadow,i,i+1,h+.018,h+.773,.31,0x505354)
     roof.tri(roof.vertex([cx+rx,h+.8,cz+rz],0x918f84),
       roof.vertex(at(i+1,.32,h+.793),0xaaa9a1),roof.vertex(at(i,.32,h+.793),0xaaa9a1))
   }
 }
}

export function createArtsShelters(buildings:Building[]){
 const root=new Group()
 root.name='藝園 · Jardim das Artes'
 const claimed=new Set<number>()
 const batch:Batch={wall:new Form(),metal:new Form(),roof:new Form(),details:new Form(),shadow:new Form(),colliders:[]}
 for(const item of sites){
   const hits=buildings.filter(b=>b.id===item.id)
   if(hits.length!==1||!matches(hits[0],item))continue
   claimed.add(item.id)
   pavilion(item,batch)
 }
 const parts:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>[]=[]
 const add=(f:Form,name:string,roughness:number,metalness:number)=>{
   if(f.empty)return
   const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,metalness,roughness})
   const mesh=new Mesh(f.geometry(),mat)
   mesh.name='藝園 · '+name
   mesh.receiveShadow=true;mesh.castShadow=f!==batch.details
   parts.push(mesh);root.add(mesh)
   return mesh
 }
 const wall=add(batch.wall,'基座與入口',.68,.08)
 const skin=add(batch.metal,'鋁板、斜撐及圓簷',.36,.39)
 const roof=add(batch.roof,'弧頂及簷底',.51,.23)
 const fine=add(batch.details,'百葉、套筒及隔縫',.4,.3)
 add(batch.shadow,'凹口內牆',.63,.12)
 let disposed=false
 return Object.assign(root,{claimed:claimed as ReadonlySet<number>,colliders:batch.colliders,
   update(camera:Vector3,night:number,wet:number){
     if(disposed||!wall||!skin||!roof||!fine)return
     const d=Math.hypot(camera.x+661,camera.z+265)
     skin.material.roughness=.36-.154*wet
     skin.material.envMapIntensity=1.15-.47*night
     wall.material.roughness=.68-.252*wet
     roof.material.roughness=.51-.16*wet
     fine.visible=d<(fine.visible?235:208)
   },
   dispose(){
     if(disposed)return
     disposed=true
     for(const m of parts){m.geometry.dispose();m.material.dispose()}
     parts.length=0;batch.colliders.length=0;root.removeFromParent();root.clear()
   },
 })
}
