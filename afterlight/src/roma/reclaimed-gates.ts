import {Color,DoubleSide,Group,Matrix4,Mesh,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import {freeGroup} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {zoneB} from './zone-b-data.ts'

// Only the node, access way and direction come from OSM. The equipment is original
// game scenery. Neither a fare nor a public right of entry is inferred here.
const links=[
 [12099151422,1306400401,12099151419],
 [12099281872,1306413146,12099281873],
 [12099448216,1306429013,12099448215],
]
const alloy=0x959f9c,dark=0x223036,yellow=0xe8a034,red=0xc3382b,ivory=0xfff3d8
const layers=['enamel','steel','reflector','fine','light'] as const
const kit=()=>({enamel:new Form(),steel:new Form(),reflector:new Form(),fine:new Form(),light:new Form()})
type Kit=ReturnType<typeof kit>
const white=new Color()
function bake(dst:Form,src:Form,transform:Matrix4){
 if(src.empty)return
 const g=src.geometry()
 dst.place(g,transform,white);g.dispose()
}

/** A rounded enamel plate, with a raised cut letter readable from both directions.
 * In local space the viewer looks along +Z on the way in, so screen right is -X. */
function marker({enamel,steel,reflector,fine}:Kit){
 const x=-2.95,y=2.58
 enamel.casting(x,0,[[-.036,.69,.58,.09],[.109,.68,.57,.076],[.142,.63,.52,.067]],0x8d8a7a)
 steel.column(x,0,[[.143,.142],[.177,.142],[.183,.091],[.35,.077],[.373,.054],[2.82,.044]],alloy,12)
 for(const h of [.53,.764])reflector.pipe([x,h,0],[x,h+.117,0],.055,.055,yellow,10,false)
 for(const side of [-1,1])for(const s of [-1,1])
   fine.pipe([x+s*.098,.144,side*.09],[x+s*.098,.189,side*.09],.02,.02,dark,6)
 const frame=new Form(),paint=new Form(),matrix=new Matrix4().makeRotationX(Math.PI/2).setPosition(x,y,0)
 frame.casting(0,0,[[-.057,.766,.816,.072],[-.052,.793,.843,.081],[.052,.793,.843,.081],[.057,.766,.816,.072]],0xbed2ce)
 paint.casting(0,0,[[-.065,.711,.754,.055],[-.061,.735,.778,.063],[.061,.735,.778,.063],[.065,.711,.754,.055]],0x154881)
 bake(steel,frame,matrix);bake(enamel,paint,matrix)
 const outline:Point[]=[[-.168,-.248],[-.168,.246],[.032,.246],[.103,.234],[.15,.203],[.177,.154],
   [.185,.104],[.177,.048],[.154,.005],[.109,-.03],[.033,-.046],[-.074,-.046],[-.074,-.248]]
 const hole:Point[]=[[-.074,.039],[.025,.039],[.066,.049],[.085,.073],[.088,.11],[.081,.138],[.051,.158],[-.074,.158]]
 const xy=(p:Point)=>new Vector2(...p)
 const triangles=ShapeUtils.triangulateShape(outline.map(xy),[hole.map(xy)])
 for(const side of [-1,1]){
   const at=([u,v]:Point,d:number):V=>[x+u*side,y+v,d*side]
   const row=[...outline,...hole].map(p=>reflector.vertex(at(p,.08),ivory))
   for(const [a,b,c] of triangles)reflector.tri(row[a],row[b],row[c])
   for(const ring of [outline,hole])for(let i=0;i<ring.length;i++){
     const a=ring[i],b=ring[(i+1)%ring.length]
     steel.quad(at(a,.065),at(b,.065),at(b,.08),at(a,.08),alloy)
   }
   for(const h of [-.326,.326])
     fine.pipe([x,y+h,side*.062],[x,y+h,side*.074],.015,.013,alloy,6)
 }
}

/** Boom axis is 87.4 degrees above the closed position. The pivot and the
 * buffer fork lie entirely beside the lane, including the tip of the beam. */
function lever({enamel,steel,reflector,fine}:Kit){
 const x=-2.936,y=1.097,z=-.297
 for(const [near,far,r,col] of [[.17,.231,.133,dark],[.231,.264,.105,alloy],[.265,.354,.075,dark],[.354,.373,.047,alloy]])
   steel.pipe([x,y,-near],[x,y,-far],r,r,col,12)
 fine.pipe([x,y,-.373],[x,y,-.386],.029,.027,0x4a575a,6)
 const beam=new Form(),tape=new Form(),edge=new Form()
 beam.casting(0,0,[[-.18,.164,.1,.024],[-.145,.176,.105,.025],[5.53,.142,.098,.022],[5.56,.123,.089,.014]],ivory)
 edge.block(0,.031,0,.186,.371,.115,0x455154)
 edge.block(.081,2.907,0,.028,5.311,.07,0x414749,.025,.06)
 edge.block(0,5.546,0,.149,.079,.099,dark,.132,.092)
 for(const s of [-1,1]){
   for(let j=0;j<9;j++){
     const t=.291+j*.601
     const p=(u:number,d:number):V=>[u*(.066-.0024*t),t+d+u*.049,s*(.056-.00056*t)]
     tape.quad(p(-1,0),p(1,0),p(1,.291),p(-1,.291),red)
   }
   for(const h of [.102,.179])edge.pipe([0,h,s*.052],[0,h,s*.063],.016,.014,alloy,6)
 }
 const m=new Matrix4().makeRotationZ(-.045).setPosition(x,y,z)
 bake(enamel,beam,m);bake(reflector,tape,m);bake(steel,edge,m)
}

/** A continuous bent guard hoop, separate from the ventilated drive cabinet. */
function guard({enamel,fine,steel}:Kit){
 const x=-2.969,z=-.527
 const elbow:V[]=[]
 for(const s of [-1,1]){
   for(let i=0;i<=4;i++){
     const a=(s<0?i:4-i)*Math.PI/8
     elbow.push([x+s*(.162+.094*Math.cos(a)),.663+.094*Math.sin(a),z])
   }
   const px=x+s*.256
   steel.pipe([px,.118,z],[px,.169,z],.071,.071,0x505e61)
   enamel.pipe([px,.169,z],[px,.665,z],.042,.042,yellow,10,false)
   for(const h of [.249,.485])fine.pipe([px,h,z],[px,h+.102,z],.044,.044,dark,10,false)
 }
 enamel.line(elbow,.042,yellow,10)
 fine.pipe([x-.103,.757,z],[x+.103,.757,z],.045,.045,dark,10,false)
}

function actuator(k:Kit){
 const {enamel,steel,fine,light,reflector}=k,x=-2.97
 enamel.casting(x,0,[[-.036,.827,1.43,.14],[.091,.815,1.415,.139],[.135,.736,1.357,.12]],0xaba38f)
 steel.casting(x,0,[[.135,.535,.48,.06],[.167,.535,.48,.06],[.251,.463,.431,.049]],dark)
 enamel.casting(x,0,[[.234,.452,.401,.064],[.279,.479,.412,.066],[1.205,.434,.404,.06],[1.252,.398,.366,.047]],yellow)
 steel.casting(x,0,[[1.215,.451,.424,.064],[1.257,.451,.424,.064],[1.289,.406,.374,.055]],0x455555)
 // Recessed service door, hooded sensor, gaskets and a stack of ventilation lips.
 steel.block(x,.726,.206,.348,.831,.02,0x434945)
 enamel.block(x,.722,.222,.318,.802,.019,0xd1882a)
 for(let i=0;i<7;i++){
   fine.block(x,.41+i*.044,.234,.23,.021,.013,dark)
   fine.block(x,.42+i*.044,.246,.243,.017,.038,0xde983c,.238,.017)
 }
 for(const h of [.432,.971])fine.pipe([x+.17,h,.229],[x+.17,h+.095,.229],.02,.02,alloy)
 fine.pipe([x-.119,.923,.231],[x-.119,.923,.249],.024,.023,dark,10)
 fine.block(x-.119,.923,.25,.006,.027,.005,alloy)
 enamel.block(x,.818,-.209,.34,.214,.047,dark)
 steel.block(x,.93,-.25,.369,.025,.143,0x475357)
 light.block(x,.812,-.234,.245,.035,.008,0x9bf8bc)
 for(const s of [-1,1]){
   for(const d of [-1,1])fine.pipe([x+s*.191,.167,d*.186],[x+s*.191,.194,d*.186],.019,.019,alloy,6)
   fine.block(x+s*.238,.499,0,.012,.13,.167,0x263137)
   reflector.block(x+s*.243,.503,0,.009,.069,.127,ivory)
 }
 guard(k);lever(k)
 // Padded receiver, separate from the open drive.
 const b=2.549
 enamel.casting(b,0,[[-.034,.533,.763,.095],[.094,.518,.751,.095],[.128,.467,.691,.085]],0xaca48f)
 steel.column(b,-.222,[[.127,.131],[.164,.131],[.191,.077],[.959,.071],[.995,.083]],0x49565a,10)
 for(const h of [.276,.574])reflector.pipe([b,h,-.222],[b,h+.135,-.222],.078,.078,yellow,10,false)
 steel.block(b,.993,-.247,.173,.058,.29,alloy)
 enamel.block(b,1.032,-.253,.15,.038,.243,dark)
 for(const s of [-1,1])enamel.block(b,1.093,-.253+s*.122,.156,.173,.043,dark,.149,.031)
}

function sites(data:Scenery){
 const poses=[]
 for(const [id,way,next] of links){
   const node=[...zoneB.gates,...zoneB.entrances].find(n=>n.id===id)
   const r=data.roads.find(a=>a.id===way)
   if(!node||!r||r.kind!=='service'||r.tunnel||r.bridge||r.layer||r.width>4.2)continue
   // 1306400401 loops back through 12099151419. Use the adjacent occurrence.
   const {x,z}=node,i=r.nodes.indexOf(id),j=r.nodes[i+1]===next?i+1:i-1
   if(i<1||i>=r.points.length-1||r.nodes[j]!==next||Math.hypot(r.points[i][0]-x,r.points[i][1]-z)>.03)continue
   const [a,b]=r.points[j],[c,d]=r.points[2*i-j]
   const u=Math.hypot(a-x,b-z),v=Math.hypot(x-c,z-d)
   if(u<4||v<4||(a-x)*(x-c)+(b-z)*(z-d)<.94*u*v)continue
   const yaw=Math.atan2((a-x)/u+(x-c)/v,(b-z)/u+(z-d)/v)
   poses.push({x,z,yaw,gate:node.kind==='gate'})
 }
 return poses
}

export function createReclaimedGates(data:Scenery){
 const root=new Group(),colliders:Obstacle[]=[],parts=kit(),poses=sites(data)
 root.name='Zona B · access'
 for(const {x,z,yaw,gate} of poses){
   const model=kit(),m=new Matrix4().makeRotationY(yaw).setPosition(x,0,z)
   function box(a:number,b:number,width:number,depth:number,height:number,base=0){
     const u=Math.sin(yaw),v=Math.cos(yaw)
     colliders.push({x:x+a*v+b*u,z:z-a*u+b*v,yaw,width,depth,height,base})
   }
   if(gate){
     actuator(model)
     box(-2.97,0,.81,1.39,1.28)
     box(-2.82,-.297,.411,.144,5.44,1.27)
     box(2.549,-.072,.469,.62,1.18)
   }else{
     marker(model)
     box(-2.95,0,.49,.445,2.15)
     box(-2.95,0,.789,.157,.85,2.15)
   }
   for(const key of layers)bake(parts[key],model[key],m)
 }
 const batches=new Map<typeof layers[number],Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>>()
 for(const [layer,name] of [
  ['enamel','powder coat'],['steel','galvanised hardware'],['fine','cabinet details'],
  ['reflector','reflective enamel'],['light','pilot lights'],
 ] as const){
   const f=parts[layer]
   if(f.empty)continue
   const lamp=layer==='light',metal=layer==='steel'||layer==='fine'
   const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,
     metalness:metal?.51:.056,roughness:metal?.44:.69,emissive:lamp?0x52ffa0:0x000000})
   const mesh=new Mesh(f.geometry(),material)
   mesh.name='Zona B · '+name
   mesh.receiveShadow=!lamp;root.add(mesh);batches.set(layer,mesh)
 }
 let released=false
 return Object.assign(root,{colliders,
   update(camera:Vector3,night:number,wet:number){
     if(released)return
     let d=Infinity,gateDistance=Infinity
     for(const p of poses){
       const r=Math.hypot(p.x-camera.x,p.z-camera.z)
       d=Math.min(d,r)
       if(p.gate)gateDistance=Math.min(gateDistance,r)
     }
     root.visible=d<265
     for(const [layer,m] of batches){
       const steel=layer==='steel'||layer==='fine',lamp=layer==='light',tape=layer==='reflector'
       m.visible=lamp?gateDistance<104:layer==='fine'?d<55:root.visible
       m.castShadow=d<52&&(layer==='steel'||layer==='enamel')
       m.material.roughness=steel?.46-.211*wet:tape?.32-.126*wet:.68-.334*wet
       if(lamp)m.material.emissiveIntensity=.276+night*1.74
     }
   },
   dispose(){
     if(released)return
     released=true;freeGroup(root);batches.clear();colliders.length=0
   },
 })
}
