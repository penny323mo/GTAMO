/** 壹號湖畔 · 文華東方主塔. Projected ways © OpenStreetMap contributors, ODbL 1.0.
 * Height references and estimates are separated in design/roma/zone-b/one-central.md. */
import {DataTexture,Group,Mesh,MeshStandardMaterial,Uint8BufferAttribute,type Vector3} from 'three'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {normalize} from '../city/footprint.ts'
import {edges,locate} from './sightline-kit.ts'
import {Sheet,rnd,tone} from './west-kit.ts'

const towerId=192179922,podiumId=192179923,top=165.3,occupied=139.6

// These anchors only validate the ordered survey. Neither an absent host nor
// a clipped way can cause an invented landmark or hide an ordinary building.
const plan:Point[]=[
 [-736.43,278.66],[-751.15,283.29],[-747.27,325.6],[-743.28,329.94],
 [-738.9,329.69],[-735.4,326.31],[-728.13,287.2],
]
const host:Point[]=[
 [-681.03,62.12],[-676.7,151.73],[-678.73,151.8],[-675.14,300.65],
 [-694.33,304.11],[-717.93,308.38],[-719.88,312.81],[-726.34,327.44],
 [-741.61,332.77],[-748.82,328.31],[-751.55,326.68],[-752.68,326.07],
 [-754.39,285.39],[-752.93,283.8],[-751.21,282.06],[-749.92,280.63],
 [-744.26,273.52],[-745.39,257.41],[-738.55,249.49],[-737.84,165.92],
 [-756.74,133.64],[-756.83,99.6],[-756.93,63.95],[-742.63,63.71],
]
function verified(source:readonly Building[],id:number,points:Point[]){
 const copies=source.filter(b=>b.id===id)
 if(copies.every(b=>b.kind===(id===towerId?'yes':'mixed')&&b.heightSource==='unknown'&&
   b.base===0&&b.levels===null&&b.height===null&&b.points.length===points.length&&
   b.points.every(([x,z],i)=>x===points[i][0]&&z===points[i][1])))return copies[0]
}

const seaEnd=(z:number)=>Math.max(0,Math.min(1,(z-278.66)/51.28))
function section(x:number,z:number,rise:number):Point{
 return [x-(x+740.3)*.056*rise,z+2.32*rise*seaEnd(z)]
}
function walls(out:Obstacle[],points:Point[],base:number){
 // A stepped collision proxy for an inclined curtain. Ground access and
 // the podium's own solids stay with the original building generator.
 const bands=[base,50,85,119,top]
 for(let j=0;j<bands.length-1;j++){
   const from=bands[j],to=bands[j+1],rise=j?((from+to)*.5-base)/(top-base):0
   const cut=points.map(([x,z])=>section(x,z,rise))
   edges(cut).forEach((f,i)=>{
     const [x,z]=locate(f,f.l/2,-.18)
     const minZ=Math.min(points[i][1],points[(i+1)%points.length][1])
     const ceiling=Math.min(to,top-12.6*(1-seaEnd(minZ)))
     out.push({x,z,width:f.l+.04,depth:.36,yaw:f.yaw,base:from,height:ceiling-from})
   })
 }
}

// Shape all sheets together so the parapet, corner returns and cap share
// vertices at the seam. Only the crown slopes. Balcony lines stay level.
function shape(root:Group,base:number){
 root.traverse(mesh=>{
   if(!(mesh instanceof Mesh))return
   const g=mesh.geometry,p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const rise=(y-base)/(top-base),crown=Math.max(0,y-occupied)/(top-occupied)
     const [u,v]=section(x,z,rise)
     p.setXYZ(i,u,y-12.6*(1-seaEnd(z))*crown,v)
   }
   // No colour map. Only UV1 is sampled and its 16 texel centres use
   // nearest filtering, so two normalized bytes retain every light slot.
   g.deleteAttribute('uv')
   const slots=g.attributes.uv1,packed=new Uint8Array(slots.count*2)
   for(let i=0;i<slots.count;i++){
     packed[2*i]=Math.round(255*slots.getX(i))
     packed[2*i+1]=128
   }
   g.setAttribute('uv1',new Uint8BufferAttribute(packed,2,true))
   g.computeVertexNormals();g.computeBoundingSphere()
 })
}

// Each pair of facets is a shallow bay. Segment endpoints stay on the
// survey ring and the middle fold is recessed into the mapped wall.
function folds(points:Point[]){
 const ring:Point[]=[],panels:{side:number;bay:number;wing:number}[]=[]
 edges(points).forEach((f,side)=>{
   const count=[2,10,1,1,1,10,2][side]
   for(let j=0;j<count;j++){
     ring.push(locate(f,f.l*j/count,0))
     panels.push({side,bay:j,wing:0})
     if(count>1){
       ring.push(locate(f,f.l*(j+.5)/count,-(.32+.056*Math.cos(j*1.61))))
       panels.push({side,bay:j,wing:1})
     }
   }
 })
 return {ring,panels}
}

function envelope(root:Group,mid:Group,near:Group,points:Point[],base:number,glass:MeshStandardMaterial,metal:MeshStandardMaterial){
 const fins=new Sheet(),joints=new Sheet()
 const panes=new Sheet(),frame=new Sheet(),{ring,panels}=folds(points)
 // These courses are an elevation study, not a reconstruction of the
 // interior floor counts. The sloped mechanical crown has no lit rooms.
 const levels=Array.from({length:35},(_,i)=>base+(occupied-base)*i/34)
 levels.push(144.6,149.6,154.6,159.6,top)
 edges(ring).forEach((f,i)=>{
   const {side,bay,wing}=panels[i],broad=side===1||side===5
   const reveal=side>=2&&side<=4
   const tint=reveal?0x335364:broad?(wing?0x86acbb:0x7499b0):0x496d82
   const span=occupied-base
   // The intermediate and close tiers only add projecting aluminium and
   // seal returns. No second skin is drawn over the skyline glass.
   fins.trim(f,.036,base+span/2,.096,.072,span,.12,reveal?0x738e9b:0xb9c8cb)
   if(broad)joints.trim(f,f.l*.5,base+span/2,.041,.043,span,.05,0x4e6874)
   for(let j=0;j<levels.length-1;j++){
     const lo=levels[j],hi=levels[j+1],crown=j>=34
     const belt=j===10||j===25,seed=side*1999+bay*67+j
     const rim=hi-(j===38?.56:belt?.82:crown?.24:.25)
     const light=broad&&!crown&&rnd(seed)<.21?1:0
     const shade=(.83+.26*j/38)*(.93+.13*rnd(seed+391))
     panes.face(f,0,f.l,lo,rim,0,tone(tint,shade),light)
     const rail=belt?0x253d4c:reveal?0x2e4655:crown?0x93b4c3:0x486677
     frame.face(f,0,f.l,rim,hi,0,rail,j===38?3:0)
     if(!crown){
       // A continuous lip at the head of the insulated glazing. Recess it
       // behind the sill of the projecting transfer belt.
       joints.trim(f,f.l*.5,rim-.04,.054,f.l-.03,.074,.072,0xa5b8bd)
     }
     // Intermittent horizontal light catches. Each segment has matching
     // ends across a fold, rather than a checkerboard of glowing windows.
     if(belt||j===38){
       const warm=belt&&broad&&bay>0&&bay<9
       frame.trim(f,f.l/2,rim+.085,.083,f.l,.12,.1,belt?0xa59e82:0xdce6e6,warm?2:0)
     }
   }
 })
 frame.roof(ring,top,0x738792)
 panes.bake(root,glass,false)
 frame.bake(root,metal,false)
 fins.bake(mid,metal,false);joints.bake(near,metal,false)
 root.add(mid,near)
 shape(root,base)
}

export function createOneCentral(buildings:readonly Building[]){
 const root=new Group(),claimed:number[]=[],colliders:Obstacle[]=[]
 root.name='壹號湖畔 · 文華東方主塔'
 const tower=verified(buildings,towerId,plan),deck=verified(buildings,podiumId,host)
 const finishes:MeshStandardMaterial[]=[]
 const bindings:{mesh:Mesh;detail:MeshStandardMaterial;skyline:MeshStandardMaterial}[]=[]
 const mid=new Group(),near=new Group()
 mid.name='one-central:mullions';near.name='one-central:sills'
 mid.visible=near.visible=false
 let disposed=false,palette:DataTexture|undefined,last=-1
 const pixels=new Uint8Array(16*4)
 if(tower&&deck){
   const base=normalize(deck).height
   claimed.push(tower.id)
   walls(colliders,tower.points,base)
   const glass=new MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.19,fog:false})
   const metal=new MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.39,fog:false})
   glass.name='curtain';metal.name='aluminium'
   finishes.push(glass,metal)
   palette=new DataTexture(pixels,16,1)
   palette.channel=1;palette.name='one-central:lamps'
   for(const m of finishes){
     m.emissiveMap=palette;m.emissive.setHex(0xffffff)
   }
   envelope(root,mid,near,tower.points,base,glass,metal)
   // Keep the local finish through the seal-return tier. At street distance
   // the glass must share the podium's atmosphere, including its sunset tint.
   // Preallocate both variants so changing LOD never changes shader defines.
   const distantGlass=glass.clone(),distantMetal=metal.clone()
   distantGlass.fog=distantMetal.fog=true
   finishes.push(distantGlass,distantMetal)
   root.traverse(mesh=>{
     if(!(mesh instanceof Mesh))return
     const detail=mesh.material,skyline=detail===glass?distantGlass:distantMetal
     bindings.push({mesh,detail,skyline})
   })
 }
 return Object.assign(root,{claimed,colliders,
   update(camera:Vector3,night:number,wet:number){
     if(disposed||!claimed.length)return
     const distance=Math.hypot(camera.x+740.3,camera.z-302.3)
     // The ordinary skyline excludes this tower. Let camera frustum and
     // depth decide visibility, retaining the two-mesh shell across bridges.
     mid.visible=distance<(mid.visible?209:188)
     near.visible=distance<(near.visible?99:89)
     const d=near.visible?Math.round(distance/12)+1:0,n=Math.round(night*127),w=Math.round(wet*127)
     const key=d*16384+n*128+w
     if(key===last)return
     last=key
     const haze=d?(d-1)*(.0045+.004*wet):0
     for(const b of bindings)b.mesh.material=near.visible?b.detail:b.skyline
     const strength=.16+.85*night
     for(const m of finishes){
       const pane=m.name==='curtain'
       m.roughness=pane?.19-.091*wet:.39-.127*wet
       if(pane)m.envMapIntensity=1.47-.61*night
       m.color.setScalar(m.fog?1:1-haze)
       m.emissiveIntensity=strength
     }
     // First four slots of Sheet's UV1 range. Atmospheric light is shared,
     // while the occupied rooms, transfer floors and edge have separate tints.
     const mist=haze*(.60-.51*night)/strength,glow=(.004+.76*night)*(1-haze)/strength
     for(let i=0;i<4;i++){
       const r=[0,.81,.91,.54][i],g=[0,.48,.59,.72][i],b=[0,.23,.30,.89][i]
       pixels[4*i]=Math.min(255,255*(.42*mist+r*glow))
       pixels[4*i+1]=Math.min(255,255*(.54*mist+g*glow))
       pixels[4*i+2]=Math.min(255,255*(.73*mist+b*glow))
       pixels[4*i+3]=255
     }
     palette!.needsUpdate=true
   },
   dispose(){
     if(disposed)return
     disposed=true
     root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
     for(const m of finishes)m.dispose()
     palette?.dispose();palette=undefined;finishes.length=0;bindings.length=0
     mid.clear();near.clear();root.removeFromParent();root.clear()
   },
 })
}
