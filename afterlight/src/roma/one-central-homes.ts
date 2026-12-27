/** 壹號湖畔住宅. Plans © OpenStreetMap contributors (ODbL). Heights, interpretation and
 * unverified parts are documented in design/roma/one-central-homes.md. Render only. */
import {Color,DataTexture,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,
  Matrix4,Mesh,MeshStandardMaterial,PlaneGeometry,type Vector3} from 'three'
import {normalize} from '../city/footprint.ts'
import type {Building,Point} from '../world/types.ts'
import {Sheet,at,rnd,tone} from './west-kit.ts'
import {edge,edges,locate,type Edge} from './sightline-kit.ts'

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

const plans=new Map<number,Point[]>([[deckId,host],[insideId,inner],...upperPlans])
function fitsSite(buildings:readonly Building[]){
 const seen=new Set<number>()
 for(const b of buildings){
   const plan=plans.get(b.id)
   if(!plan)continue
   const tagged=upperPlans.has(b.id)
   if(b.kind!==(b.id===deckId?'mixed':'residential')||b.base!==0||
      b.height!==(tagged?139.8:null)||b.levels!==(tagged?44:null)||
      b.heightSource!==(tagged?'levels':'unknown')||b.points.length!==plan.length||
      b.points.some(([x,z],i)=>x!==plan[i][0]||z!==plan[i][1]))return false
   if(b.id===deckId&&normalize(b).height!==base)return false
   seen.add(b.id)
 }
 return seen.size===plans.size
}

type House={id:number;tops:number[];terrace:number;floors:number;transfer:number;glass:number;fold:number}
const houses:House[]=[
 // Corner heights follow the survey contour order, not the outward-facing edge direction.
 {id:192180002,tops:[171.3,163.8,165.2,169.6,163.6,160.4,167],terrace:158.5,
   floors:38,transfer:32.8,glass:0x567482,fold:.81},
 {id:192179979,tops:[167,161.8,158.2,157.3],terrace:155.2,
   floors:37,transfer:31.7,glass:0x547882,fold:1.04},
 {id:insideId,tops:[142.8,146.1,148.3,144.2],terrace:140.8,
   floors:32,transfer:30.6,glass:0x58768c,fold:.57},
]
type Layers={pane:GlassPanels;alloy:Sheet;bands:Sheet;detail:Sheet}
const metal=0xc1c8c8,slate=0x273744,base=20.1

// One meter wide, referenced to the common podium and its transfer floors.
// The rectangular glazing repeats on both the lobby and the folded elevations.
// Sloping crown returns and emissive rooms keep their individual vertex data.
class GlassPanels{
 private panels:{matrix:Matrix4;color:Color}[]=[]
 private height=houses[0].terrace-base
 face(f:Edge,left:number,right:number,low:number,high:number,d:number,tint:number){
   const mid=(left+right)*.5,w=right-left,h=(high-low)/this.height
   const [x,,z]=at(f,mid,low,d)
   const matrix=new Matrix4().set(
     f.u*w,0,-f.v,x,
     0,h,0,low-base*h,
     f.v*w,0,f.u,z,
     0,0,0,1)
   this.panels.push({matrix,color:new Color(tint)})
 }
 bake(root:Group,material:MeshStandardMaterial){
   const shape=new PlaneGeometry(1,this.height).translate(0,base+.5*this.height,0)
   const samples=new Float32Array(8)
   for(let i=0;i<4;i++){samples[2*i]=.5/16;samples[2*i+1]=.5}
   shape.setAttribute('uv1',new Float32BufferAttribute(samples,2))
   const batch=new InstancedMesh(shape,material,this.panels.length)
   batch.name='壹號湖畔 · 住宅玻璃'
   this.panels.forEach(({matrix,color},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
   batch.instanceMatrix.needsUpdate=true;batch.instanceColor!.needsUpdate=true
   batch.castShadow=batch.receiveShadow=true
   batch.computeBoundingBox();batch.computeBoundingSphere()
   root.add(batch)
   this.panels.length=0
 }
}

// Fold the outer wings in plan and cut full-height slots into the facade.
// The contour corners and the entirely separate gaps between parcels stay in place.
function profile(f:Edge,fold:number,diagonal:boolean):Point[]{
 const plan:Point[]=f.l>31?
   [[0,0],[.217,-fold],[.226,-fold-1.21],[.274,-fold-1.21],[.285,-fold*.43],
    [.715,-fold*.43],[.726,-fold-1.21],[.774,-fold-1.21],[.783,-fold],[1,0]]:
   [[0,0],[.433,-fold*.47],[.453,-fold-1.06],[.547,-fold-1.06],[.567,-fold*.47],[1,0]]
 // The old numbered master plan places the turn between stacks 3 and 4.
 // Keep the OSM volume continuous, cutting a deeper notch between those wings.
 if(diagonal)plan.splice(5,0,[.445,-fold],[.469,-fold-3.4],[.531,-fold-3.4],[.555,-fold])
 return plan.map(([s,d])=>locate(f,f.l*s,d))
}

function support(p:Layers,f:Edge,h:House){
 const w=f.l,top=h.transfer
 // A shaded podium lobby behind the transfer beams and freestanding piers.
 p.pane.face(f,0,w,base,top,0,h.id===insideId?0x435968:0x30424c)
 if(h.id===192180002){
   // The north transfer storey is a screened band, unlike the open central lobby.
   p.alloy.face(f,0,w,base,top-3.4,.05,0x627078)
   for(let k=0;k<9;k++)p.bands.face(f,0,w,base+.17+k*.97,base+.73+k*.97,.13,0x334654)
 }
 p.alloy.face(f,0,w,top-3.4,top-.22,.025,0x717e84)
 for(const y of [top-3.4,top-1.66,top-.41]){
   p.alloy.face(f,0,w,y,y+.33,.051,metal)
 }
 const count=Math.max(1,Math.round(w/(h.id===192179979?7:5.3)))
 for(let j=0;j<count;j++){
   const x=(j+.5)*w/count
   p.bands.trim(f,x,(base+top-3.4)/2,.53,.85,top-3.4-base,.55,0xb0aea5)
   p.detail.trim(f,x,top-3.62,.59,1.47,.45,.61,0xb4b7b4)
   p.detail.trim(f,x,base+.21,.62,1.12,.42,.65,0x737f83)
 }
 for(let j=0;j<6;j++)p.detail.trim(f,w/2,top-3+j*.41,.11,w,.12,.088,slate)
}

function blade(p:Layers,f:Edge,lo:number,a:number,b:number,recess:boolean){
 const w=f.l
 const strip=(s:Sheet,lowA:number,lowB:number,highA:number,highB:number,d:number,tint:number,light=0)=>
   s.quad(at(f,0,lowA,d),at(f,w,lowB,d),at(f,w,highB,d),at(f,0,highA,d),tint,light)
 strip(p.alloy,lo,lo,a-.33,b-.33,0,recess?slate:0x477480)
 strip(p.alloy,a-.33,b-.33,a,b,0,metal,3)
 if(recess)return
 const count=Math.ceil(w/1.27)
 for(let i=1;i<count;i++){
   const x=w*i/count,top=a+(b-a)*i/count-.34
   p.bands.face(f,x-.05,x+.05,lo,top,.054,0x9ba9aa)
 }
 strip(p.bands,a-.64,b-.64,a-.42,b-.42,.06,slate)
 p.detail.quad(at(f,0,a,0),at(f,w,b,0),at(f,w,b,-.36),at(f,0,a,-.36),metal)
}

function windows(p:Layers,f:Edge,h:House,seed:number,recess:boolean,side:boolean,lake:boolean){
 const w=f.l,top=h.terrace,start=h.transfer,pitch=(top-start)/h.floors
 const cut=lake?0x344854:0x1f303c
 const pane=tone(h.glass,.76+rnd(seed)*.46)
 p.pane.face(f,0,w,start,top,0,recess?(side?0x3c525d:cut):pane)
 if(side&&!lake)return
 const panes=Math.ceil(w/(lake?1.43:1.6)),bay=w/panes
 for(let j=1;j<panes;j++){
   const x=j*bay
   p.detail.trim(f,x,(start+top)/2,.098,.082,top-start,.105,j%3?0x899da6:metal)
 }
 for(let i=0;i<h.floors;i++){
   const y=start+pitch*i,balcony=i>=h.floors-13,number=seed+i*139
   if(recess){
     // A restrained glint at the back of each deep service cut.
     if(lake&&!balcony)p.bands.face(f,0,w,y+.06,y+.39,.026,0x9da7ab)
     else if(!side)p.bands.face(f,0,w,y+.13,y+.28,.035,0x75878d)
     continue
   }
   const bright=i%12===0?.64:.39
   p.alloy.face(f,0,w,y,y+bright,.027,balcony?0xadb9bd:metal)
   const depth=balcony?(lake?.86:.61):.23
   // Horizontal concrete soffit with a folded aluminium edge. The lower
   // continuous spandrel stays when the projected lip falls below a pixel.
   p.bands.quad(at(f,0,y+.08,.027),at(f,w,y+.08,.027),at(f,w,y+.08,depth),at(f,0,y+.08,depth),0x495563)
   p.bands.face(f,0,w,y+.08,y+.25,depth,metal)
   if(balcony){
     p.detail.quad(at(f,0,y+.25,depth),at(f,w,y+.25,depth),at(f,w,y+.25,.027),at(f,0,y+.25,.027),0x8b969e)
     p.detail.face(f,0,w,y+.25,y+1.09,depth-.09,0x465d68)
     p.detail.trim(f,w/2,y+1.11,depth,w,.066,.14,metal)
   }
   // Deterministic groups of adjacent windows rather than a luminous floor.
   const k=Math.floor(rnd(number+9)*panes),a=k*bay+.09,b=Math.min(panes,k+1+Number(rnd(number+12)>.6))*bay-.09
   const occupied=rnd(number)<.26
   const light=occupied?(rnd(number+3)>.6?1:2):0
   const tint=occupied?0x839094:tone(pane,.49+.26*rnd(number+91))
   const rooms=occupied?p.alloy:p.bands
   rooms.face(f,a,b,y+bright+.11,y+pitch-.28,.025,tint,light)
   if(lake&&panes>3){
     const mirror=number%2?2:3
     p.bands.face(f,0,bay*mirror,y+bright+.08,y+pitch-.21,.012,tone(pane,.78+.61*rnd(number+36)))
   }
   p.detail.face(f,0,w,y+pitch-.24,y+pitch-.17,.049,0x9fadb1)
 }
}

function residence(p:Layers,h:House){
 const plan=plans.get(h.id)!,ring:Point[]=[]
 edges(plan).forEach((f,i)=>{
   support(p,f,h)
   const lake=h.id===192180002?i===0||i===6:i===3
   const diagonal=h.id===192180002&&(i===4||i===6)
   const points=profile(f,h.fold*(lake?1.86:1),diagonal)
   // edges() reverses each segment for these three clockwise screen plans.
   ring.push(...points.slice(1).reverse())
   const a=h.tops[(i+1)%plan.length],b=h.tops[i]
   // Facing the lake, the outer bays rise in separate steps behind the cuts.
   const setbacks=lake?[0,2,2.91,2.86,.25,1.15,3.85,4.28,2.97,0]:Array(10).fill(0)
   if(diagonal)setbacks.splice(5,0,3.8,10,10,1.9)
   const roofAt=(j:number)=>{
     const [x,z]=points[j],t=((x-f.x)*f.u+(z-f.z)*f.v)/f.l
     return Math.max(h.terrace+.97,a+(b-a)*t-(setbacks[j]??0))
   }
   for(let j=0;j<points.length-1;j++){
     const q=points[j],r=points[j+1],run=edge(q,r)
     const recess=j%4!==0
     windows(p,run,h,h.id+i*41771+j*113,recess,j%2===1,lake)
     blade(p,run,h.terrace,roofAt(j),roofAt(j+1),recess)
   }
 })
 p.alloy.roof(plan,h.transfer,0x91999c)
 p.alloy.roof(ring,h.terrace,0x707c7e)
}

export function createLakeHomes(buildings:readonly Building[]){
 const root=new Group(),mid=new Group(),near=new Group(),facades=new Set<number>()
 root.name='壹號湖畔 · 住宅';mid.name='one-central-homes:returns';near.name='one-central-homes:rails'
 mid.visible=near.visible=false
 let released=false,lights:DataTexture|undefined
 const finishes:MeshStandardMaterial[]=[]
 if(fitsSite(buildings)){
   const p:Layers={pane:new GlassPanels(),alloy:new Sheet(),bands:new Sheet(),detail:new Sheet()}
   for(const house of houses){residence(p,house);facades.add(house.id)}
   const palette=new Uint8Array(16*4)
   palette.set([0,0,0,255,230,147,68,255,126,81,47,255,186,232,255,255])
   lights=new DataTexture(palette,16,1);lights.channel=1;lights.needsUpdate=true
   const pane=new MeshStandardMaterial({roughness:.21,metalness:.42,side:DoubleSide})
   const alloy=new MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.35,side:DoubleSide})
   pane.name='glazing';alloy.name='aluminium'
   finishes.push(pane,alloy)
   for(const m of finishes){m.emissiveMap=lights;m.emissive.setHex(0xffffff);m.emissiveIntensity=.04}
   p.pane.bake(root,pane);p.alloy.bake(root,alloy,false)
   p.bands.bake(mid,alloy,false);p.detail.bake(near,alloy,false)
   root.add(mid,near)
   root.traverse(m=>{if(m instanceof Mesh)m.geometry.deleteAttribute('uv')})
 }
 return Object.assign(root,{facades:facades as ReadonlySet<number>,
   update(camera:Vector3,night:number,wet:number){
     if(released||!facades.size)return
     const d=Math.hypot(Math.max(0,Math.abs(camera.x+717)-34),Math.max(0,Math.abs(camera.z-183)-109))
     mid.visible=d<(mid.visible?435:390)
     near.visible=d<(near.visible?144:126)
     const [pane,alloy]=finishes
     pane.roughness=.21-.093*wet;pane.envMapIntensity=1.21-.39*night
     alloy.roughness=.42-.11*wet
     pane.emissiveIntensity=alloy.emissiveIntensity=.04+.78*night
   },
   dispose(){
     if(released)return
     released=true
     root.traverse(m=>{
       if(m instanceof InstancedMesh)m.dispose()
       if(m instanceof Mesh)m.geometry.dispose()
     })
     for(const m of finishes)m.dispose()
     lights?.dispose();finishes.length=0;mid.clear();near.clear()
     root.removeFromParent();root.clear()
   },
 })
}
