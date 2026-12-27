/** 澳門壹號湖畔. Public OSM contours © OpenStreetMap contributors, ODbL 1.0.
 * The podium's height follows the ordinary block. See design/roma/zone-b/one-central-deck.md. */
import {DataTexture,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {normalize,type Envelope} from '../city/footprint.ts'
import type {Building,Point} from '../world/types.ts'
import {Sheet,at,rnd,tone} from './west-kit.ts'
import {edges,type Edge} from './sightline-kit.ts'

const deckId=192179923,insideId=192179966
const host:Point[]=[
 [-681.03,62.12],[-676.7,151.73],[-678.73,151.8],[-675.14,300.65],
 [-694.33,304.11],[-717.93,308.38],[-719.88,312.81],[-726.34,327.44],
 [-741.61,332.77],[-748.82,328.31],[-751.55,326.68],[-752.68,326.07],
 [-754.39,285.39],[-752.93,283.8],[-751.21,282.06],[-749.92,280.63],
 [-744.26,273.52],[-745.39,257.41],[-738.55,249.49],[-737.84,165.92],
 [-756.74,133.64],[-756.83,99.6],[-756.93,63.95],[-742.63,63.71],
]
const inner:Point[]=[[-704.67,245.76],[-684.38,262.94],[-710.36,291.51],[-726.44,280.32]]
const upperPlans=new Map<number,Point[]>([
 [192179979,[[-707.79,182.93],[-687.07,183.72],[-688.72,231.78],[-709.44,230.99]]],
 [192180002,[[-748.44,126.61],[-750.58,76.84],[-713.74,75.42],[-711.58,125.56],
   [-725.01,126.08],[-694.71,158.79],[-708.03,171.03]]],
])
function same(b:Building,points:Point[]){
 return b.points.length===points.length&&b.points.every(([x,z],i)=>x===points[i][0]&&z===points[i][1])
}
function original(buildings:readonly Building[],id:number,ring:Point[]){
 const rows=buildings.filter(b=>b.id===id)
 if(rows.every(b=>b.kind===(id===deckId?'mixed':'residential')&&b.base===0&&b.height===null&&
     b.levels===null&&b.heightSource==='unknown'&&same(b,ring)))return rows[0]
}

type Layers={core:Sheet;outer:Sheet;frames:Sheet;detail:Sheet}
const sandstone=0xd8bc98,aluminium=0x989f9f,shadow=0x364553,brass=0xb39568

// Four turned returns meet an opaque inner leaf. The outer pane occupies
// a separate plane in the recess, so the cavity survives at every LOD.
function bay(p:Layers,f:Edge,a:number,b:number,lo:number,hi:number,back:number,front:number,
  stone:number,tint:number,glass:number,lamp:number){
 const pt=(x:number,y:number,d:number)=>at(f,x,y,-d)
 const A=pt(a,lo,0),B=pt(b,lo,0),C=pt(b,hi,0),D=pt(a,hi,0)
 const e=pt(a,lo,back),g=pt(b,lo,back),h=pt(b,hi,back),k=pt(a,hi,back)
 const s=p.core
 s.quad(A,e,k,D,tone(stone,.75));s.quad(g,B,C,h,tone(stone,.61))
 s.quad(A,B,g,e,tone(stone,.94));s.quad(k,h,C,D,tone(stone,.46))
 s.face(f,a,b,lo,hi,-back,tint,lamp)
 p.outer.face(f,a,b,lo,hi,-front,glass)
}

// All fittings sit on a reveal, a wall or a soffit. Put the storefront
// behind glass so the closed perimeter still coincides with the frontage.
function fittings(p:Layers,f:Edge,a:number,b:number,head:number,hotel:boolean,retail:boolean,seed:number){
 const {frames:m,detail:n}=p,span=b-a,centre=(a+b)/2
 const parts=Math.max(2,Math.round(span/(hotel?1.44:2.18)))
 for(let j=1;j<parts;j++){
   const x=a+j*span/parts
   m.trim(f,x,(head+.24)*.5,-.025,.087,head-.24,.102,hotel?brass:shadow)
   n.trim(f,x,(head+.24)*.5,-.013,.023,head-.26,.023,aluminium)
 }
 const level=hotel?4.09:3.61
 m.trim(f,centre,level,-.029,span,.099,.12,shadow)
 if(!hotel&&!retail)return
 // Backlit slits and downlights along the sheltered glass edge.
 for(const x of [a+.13,b-.13]){
   m.trim(f,x,(head+.24)/2,-.22,.083,head-.24,.18,brass,3)
   n.trim(f,x,head-.038,-.33,.11,.076,.11,0xf3dcc4,3)
 }
 if(retail){
   const w=span*.53,offset=span*(rnd(seed+28)-.5)*.18
   n.trim(f,centre+offset,.54,-.31,w,.60,.66,0xab9682)
   n.trim(f,centre+offset,.86,-.29,w+.065,.056,.67,0xe4cdaf,1)
   n.trim(f,centre+offset,2.12,-.82,w+.08,2.41,.14,0x625b54)
   for(let j=-1;j<2;j++){
     const height=.52+.81*rnd(seed+j+80)
     n.trim(f,centre+offset+w*.27*j,.888+height/2,-.405,w*.16,height,.43,0xcbab88)
   }
 }else{
   // Horizontal cuts in the limestone continue on the two jamb returns.
   const t=Math.min(.54,(f.l-span)*.22)
   for(let j=1;j<=6;j++)for(const side of [-1,1]){
     const x=side<0?a:b,l=Math.min(x,x+side*t),r=Math.max(x,x+side*t),y=.24+j*.85
     n.trim(f,(l+r)/2,y,.007,r-l,.017,.014,0x85735f)
   }
 }
}

function elevation(p:Layers,f:Edge,side:number,roof:number){
 const {core:s}=p,w=f.l,hotel=side>=5&&side<=11,retail=side>=15&&side<=21
 const wall=hotel?sandstone:retail?0xc5bca9:0xacb1af
 const count=Math.max(1,Math.round(w/(hotel?5.4:retail?11.5:13)))
 const step=w/count,head=hotel?6.18:retail?5.27:4.75
 s.face(f,0,w,0,.24,0,0x675f58)
 // Service entrance 11057261378 joins faces 3 and 4. Keep the original
 // closed boundary, with no invented shop or traversable door here.
 const gate=side===3||side===4
 for(let i=0;i<count;i++){
   const seed=side*151+i,left=i*step,right=left+step
   const reveal=Math.min(.21*step,hotel?.63:retail?.47:.68)
   const a=left+reveal,b=right-reveal
   if(w<3||gate){
     s.face(f,left,right,.24,head,0,wall)
     if(gate){
       const start=side===3?0:w-2.05
       if(i===(side===3?0:count-1))s.trim(f,start+1.025,1.98,.018,2.05,3.48,.041,shadow)
     }
     continue
   }
   s.face(f,left,a,.24,head,0,wall);s.face(f,b,right,.24,head,0,wall)
   fittings(p,f,a,b,head,hotel,retail,seed)
   const back=hotel?1.13:retail?.96:.51
   const color=hotel?0x38525b:retail?[0xb99671,0x675c58,0x897964,0x4b686d][seed%4]:0x4a6068
   bay(p,f,a,b,.24,head,back,.012,wall,tone(color,.88+.21*rnd(seed)),0x99c7cd,retail?1:hotel?2:0)
 }
 s.face(f,0,w,head,head+.51,0,hotel?0x9c9083:0x5c6060)
 s.trim(f,w/2,head+.125,.011,w,.07,.024,0xd9c69d,hotel||retail?3:0)
 const lo=head+.51,hi=roof-.39
 if(hotel||retail){
   // A solid lip, a warm underside and a thin continuous fascia. The
   // projection is above foot and vehicle clearance, never a new post.
   const out=hotel?.68:.41
   p.frames.trim(f,w/2,head+.32,out,w-.042,.27,out+.045,hotel?0xb2ad9f:aluminium)
   p.frames.trim(f,w/2,head+.165,out-.077,w-.12,.047,.08,0xf3dbb8,3)
 }
 if(gate){
   const a=side===3?0:w-2.05
   for(let i=0;i<11;i++)p.detail.trim(f,a+1.025,.48+i*.282,.048,2.01,.063,.045,0x798381)
   p.frames.trim(f,a+1.025,3.825,.078,2.05,.18,.093,brass)
 }
 if(w<3)s.face(f,0,w,lo,hi,0,0x617b85)
 else{
   // The glazed service wing and hotel turn read differently from the
   // luminous double wall along the lake, away from the driving camera.
   const edge=hotel?.115:.19
   s.face(f,0,edge,lo,hi,0,aluminium);s.face(f,w-edge,w,lo,hi,0,aluminium)
   bay(p,f,edge,w-edge,lo,hi,.49,.012,shadow,hotel?0x6f93a2:retail?0x789198:0x677981,
     hotel?0x9ac3d5:0x95afb7,0)
   const slots=Math.max(1,Math.round(w/(hotel?1.46:retail?2.05:3.3)))
   for(let j=1;j<slots;j++){
     const x=edge+(w-2*edge)*j/slots
     p.frames.trim(f,x,(lo+hi)*.5,.021,.07,hi-lo,.128,hotel?0x5b737e:aluminium)
     if(hotel||retail)p.detail.trim(f,x,(lo+hi)*.5,.037,.021,hi-lo-.01,.021,0xc8d0d2)
   }
   if(retail){
     for(let j=0;j<count;j++){
       const a=Math.max(edge+.06,step*j+.21),b=Math.min(w-edge-.06,step*(j+1)-.21)
       const tint=[0xb7c8c9,0xe0d5bf,0x6097ab,0x9f917f][(side+j)%4]
       s.trim(f,(a+b)/2,(lo+.15+12.38)/2,-.405,b-a,12.38-lo-.15,.113,tint,j%3===0?4:2)
       const strips=Math.ceil((b-a)/.85)
       for(let k=0;k<strips;k++){
         const u=a+k*(b-a)/strips
         p.detail.trim(f,u+.014,(lo+.17+12.36)/2,-.389,.028,12.36-lo-.17,.052,tone(tint,.65))
       }
     }
   }
   for(const level of hotel?[10.61,15.04]:retail?[12.49,15.81,18.16]:[9.4,13.5,17.58]){
     s.face(f,edge,w-edge,level,level+(hotel?.119:.35),-.19,shadow)
     p.frames.trim(f,w/2,level+.012,.067,w-edge*2,.078,.148,aluminium)
     if(hotel||retail)p.detail.trim(f,w/2,level+.064,.089,w-edge*2,.027,.033,0xe4e0dc)
   }
 }
 s.face(f,0,w,hi,roof,0,0xaab8b9)
}

// Beyond half a kilometre, individual fins cover a fraction of a pixel.
// Keep the exact roof, plinth and shop-head lines in the city shell batch.
export function distantDeck(shell:Envelope,points:Point[],height:number){
 for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length]
   const hotel=i>=5&&i<=11,retail=i>=15&&i<=21,head=hotel?6.18:retail?5.27:4.75
   shell.wall(a,b,0,.24,0x675f58)
   shell.wall(a,b,.24,head,hotel?0x57717b:retail?0x847b6d:0x596b71)
   shell.wall(a,b,head,head+.51,hotel?0x9c9083:0x5c6060)
   shell.wall(a,b,head+.51,height-.39,hotel?0x7398a7:retail?0x819da4:0x70868d)
   shell.wall(a,b,height-.39,height,0xaab8b9)
 }
 shell.cap(points,height,true,0x938f88)
}

export function createOneCentralDeck(buildings:readonly Building[]){
 const root=new Group(),facades=new Set<number>()
 root.name='壹號湖畔 · 臨湖裙樓'
 const deck=original(buildings,deckId,host),enclosed=original(buildings,insideId,inner)
 const finishes:MeshStandardMaterial[]=[]
 const mid=new Group(),near=new Group()
 mid.name='one-central-deck:frames';near.name='one-central-deck:fittings'
 mid.visible=near.visible=false
 let released=false,lights:DataTexture|undefined
 // This render-only override must never take ownership of a neighbour,
 // its supports or a collider. Refuse it on contradictory local geometry.
 const valid=buildings.every(b=>{
   const ring=upperPlans.get(b.id)
   return !ring||b.height===139.8&&b.heightSource==='levels'&&b.kind==='residential'&&
     b.base===0&&b.levels===44&&same(b,ring)
 })
 if(deck&&valid&&(enclosed||!buildings.some(b=>b.id===insideId))){
   const solid=normalize(deck)
   facades.add(deck.id)
   const p:Layers={core:new Sheet(),outer:new Sheet(),frames:new Sheet(),detail:new Sheet()}
   edges(deck.points).forEach((f,i)=>elevation(p,f,i,solid.height))
   p.core.roof(deck.points,solid.height,0x938f88)
   const finish=new MeshStandardMaterial({vertexColors:true,fog:true,roughness:.58})
   const outer=new MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.18,
     transparent:true,opacity:.32,depthTest:true,depthWrite:true,fog:true})
   finish.name='inner';outer.name='outer-glass'
   const palette=new Uint8Array(16*4)
   palette.set([0,0,0,255,169,88,31,255,56,33,17,255,255,172,81,255,93,171,219,255])
   lights=new DataTexture(palette,16,1);lights.channel=1;lights.needsUpdate=true
   const alloy=new MeshStandardMaterial({vertexColors:true,metalness:.47,roughness:.39,fog:true})
   alloy.name='fittings'
   for(const m of [finish,alloy]){
     m.emissiveMap=lights;m.emissive.setHex(0xffffff);m.emissiveIntensity=.05
   }
   finishes.push(finish,outer,alloy)
   p.core.bake(root,finish,false);p.outer.bake(root,outer,false)
   p.frames.bake(mid,alloy,true);p.detail.bake(near,alloy,true)
   root.add(mid,near)
   root.traverse(o=>{
     if(!(o instanceof Mesh))return
     o.geometry.deleteAttribute('uv')
     if(o.material===outer)o.geometry.deleteAttribute('uv1')
   })
 }
 return Object.assign(root,{facades:facades as ReadonlySet<number>,
   update(camera:Vector3,night:number,wet:number,canHandOff=false){
     if(released||!facades.size)return
     const d=Math.hypot(Math.max(0,Math.abs(camera.x+716)-41),Math.max(0,Math.abs(camera.z-197)-136))
     root.visible=!canHandOff||d<(root.visible?520:480)
     if(!root.visible)return
     mid.visible=d<(mid.visible?212:185)
     near.visible=d<(near.visible?55:47)
     const [finish,outer,alloy]=finishes
     // The distant shell has no shop lights. Meet it before either visibility
     // threshold, leaving distance and weather attenuation to scene fog.
     const t=Math.max(0,Math.min(1,(d-300)/180))
     finish.emissiveIntensity=alloy.emissiveIntensity=(.059+night*.84)*(1-t*t*(3-2*t))
     outer.roughness=.18-.085*wet;outer.envMapIntensity=1.26-.43*night
     finish.roughness=.61-.21*wet;alloy.roughness=.43-.14*wet
   },
   dispose(){
     if(released)return
     released=true
     root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
     for(const m of finishes)m.dispose()
     lights?.dispose();finishes.length=0;mid.clear();near.clear()
     root.removeFromParent();root.clear()
   },
 })
}
