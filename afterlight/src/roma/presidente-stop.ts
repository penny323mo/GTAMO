/** M159. Projected source data © OpenStreetMap contributors, ODbL.
 * The marker lies inside the estimated carriageway. See presidente-stop.md. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
 SRGBColorSpace,type Texture} from 'three'
import type {District,Point,Position} from '../world/types.ts'
import {projectToSegment} from '../world/types.ts'
import {contains} from '../world/index.ts'
import type {Obstacle} from '../sim/physics.ts'
import {artsCrossing} from './arts-crossings.ts'
import {Form,tau,type V} from './furnish-form.ts'

const x=-489.89,z=-306.25
const red=0xa13733,maroon=0x69282a,lip=0x9e5342,iron=0x433535,alloy=0xaca294,cream=0xe4d3b2
const footprint:Point[]=[[-517.18,-301.5],[-517.29,-336.14],[-471.98,-336.52],[-471.54,-301.64]]
function fits(d:District,a:ReadonlyMap<number,number>,occupied:readonly Obstacle[]){
 const markers=d.stops.filter(m=>m.id===2165428218)
 if(markers.length!==1)return false
 const [m]=markers
 if(m.zh!=='總統酒店'||m.pt!=='Hotel Presidente'||m.p[0]!==x||m.p[1]!==-300.25)return false
 const hotel=d.buildings.filter(b=>b.id===205784478)
 if(hotel.length!==1)return false
 const [h]=hotel
 if(h.zh!=='總統酒店'||h.pt!=='Hotel Presidente'||h.kind!=='yes'||h.base!==0||
    h.levels!==25||h.height!==76.9||h.heightSource!=='height'||h.points.length!==4||
    !h.points.every(([u,v],i)=>u===footprint[i][0]&&v===footprint[i][1]))return false
 const lane=d.roads.filter(r=>r.id===754941113),primary=d.roads.filter(r=>r.id===819061603)
 if(primary.length!==1||!artsCrossing(primary[0],a)||lane.length!==1)return false
 const [l]=lane
 if(l.kind!=='service'||l.layer!==0||l.tunnel||l.bridge||!l.oneway||l.lanes!==1||l.width!==3.8||
    l.widthSource!=='estimated'||l.nodes.length!==2||l.points.length!==2||l.nodes[0]!==7052358778||
    l.nodes[1]!==7052358777||l.nodes.some(id=>a.get(id)!==0)||l.points[0][0]!==-513.79||
    l.points[0][1]!==-303.46||l.points[1][0]!==-467.38||l.points[1][1]!==-303.91)return false
 // Guard the broadest plate, not only the base. No room for a shelter.
 for(const roads of [d.roads,d.paths])for(const r of roads){
   if(r.layer||r.tunnel||r.bridge)continue
   for(let i=1;i<r.points.length;i++){
     const p=r.points[i-1],q=r.points[i],pad=r.width*.5+.58
     if(Math.min(p[0],q[0])>x+pad||Math.max(p[0],q[0])<x-pad||
        Math.min(p[1],q[1])>z+pad||Math.max(p[1],q[1])<z-pad)continue
     if(projectToSegment(x,z,p,q).distance<pad)return false
   }
 }
 for(const b of d.buildings)if(b!==h&&b.base<3.25&&contains(x,z,b.points))return false
 for(const o of occupied){
   const c=Math.cos(o.yaw),s=Math.sin(o.yaw),u=x-o.x,v=z-o.z
   if((o.base??0)<3.25&&Math.abs(u*c-v*s)<o.width/2+.69&&Math.abs(u*s+v*c)<o.depth/2+.69)return false
 }
 return true
}

// Photographic snapshot of the lines on the 2026-03-20 plate. No live times or fares.
const routes=[['3A','8','12','23'],['65','102','MT1','MT2'],['MT5','N1B']]
function print():Texture{
 if(typeof document==='undefined'){
   const tex=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
   tex.needsUpdate=true;return tex
 }
 const paper=document.createElement('canvas')
 paper.width=512;paper.height=512
 const c=paper.getContext('2d')!
 c.textBaseline='middle';c.textAlign='center'
 const text=(s:string,x:number,y:number,size:number,width:number,tint='#363843')=>{
   c.fillStyle=tint;c.font='bold '+size+'px sans-serif';c.fillText(s,x,y,width)
 }
 c.fillStyle='#aa3b33';c.fillRect(0,0,512,512)
 c.fillStyle='#fff6e9';c.fillRect(123,8,381,102)
 text('總 統 酒 店',313,44,48,346)
 text('HOTEL PRESIDENTE',313,87,25,355)
 c.fillStyle='#fff6e9';c.beginPath();c.roundRect(21,21,83,42,8);c.fill()
 c.fillStyle='#ad4339'
 for(let i=0;i<4;i++)c.fillRect(28+i*19,27,15,17)
 for(const u of [39,85]){
   c.beginPath();c.arc(u,61,9,0,tau);c.fill();c.fillStyle='#fff6e9'
   c.beginPath();c.arc(u,61,5,0,tau);c.fill();c.fillStyle='#ad4339'
 }
 text('巴士站',62,90,22,108,'#fff6e9')
 for(let j=0;j<3;j++)for(let i=0;i<4;i++){
   c.fillStyle='#f9f3e8';c.fillRect(9+i*124,118+j*88,122,86)
   text(routes[j][i]??'',70+i*124,163+j*88,54,112)
 }
 text('M159',256,451,120,431,'#fffbef')
 const texture=new CanvasTexture(paper)
 texture.colorSpace=SRGBColorSpace;texture.anisotropy=4
 return texture
}

function hardware(body:Form,fine:Form){
 body.column(x,z,[[-.029,.162],[.066,.162],[.095,.145],[.127,.105],[.154,.083],
   [.193,.083],[.213,.066],[2.53,.066]],maroon,16)
 for(const y of [.197,.753,1.68,2.173])fine.pipe([x,y,z],[x,y+.031,z],.072,.072,alloy,12)
 // Polygonal timetable drum with separate rails and recessed paper under the lip.
 body.column(x,z,[[.811,.091],[.826,.174],[.846,.19],[1.492,.19],[1.524,.206],[1.552,.206],
   [1.568,.194],[1.61,.101],[1.615,.08]],maroon,12)
 const at=(u:number,h:number,r:number):V=>[x+r*Math.cos(u),h,z+r*Math.sin(u)]
 for(let i=0;i<6;i++){
   const u=i*tau/6
   const band=(a:number,b:number,l:number,r:number,c:number)=>{
     const p=(k:number,y:number)=>at(u+k,y,.198/Math.cos(k))
     fine.quad(p(l,a),p(l,b),p(r,b),p(r,a),c)
   }
   band(.879,1.47,-.435,.435,0xede1d2)
   band(1.398,1.456,-.429,.429,i%2?0x9c3732:0x264559)
   for(let j=0;j<7;j++)band(.922+j*.065,.939+j*.065,-.34,j%3?.32:.09,0x726c65)
   fine.pipe(at(u+.49,.887,.211),at(u+.49,1.469,.211),.009,.009,lip,6)
 }
 // Weather hood, bracket, speaker grille and the junction box underneath the sign.
 body.block(x,2.242,z,.158,.137,.256,iron)
 fine.block(x-.089,2.245,z+.062,.046,.142,.117,alloy)
 fine.pipe([x-.03,2.19,z+.035],[x-.062,2.062,z+.065],.034,.034,iron)
 body.column(x-.062,z+.065,[[1.951,.115],[2.044,.095],[2.104,.044]],cream,12)
 fine.pipe([x-.063,1.979,z+.065],[x-.093,1.908,z+.082],.066,.082,0xd7caa9,10)
 fine.pipe([x-.093,1.908,z+.082],[x-.097,1.898,z+.084],.073,.073,0x514841,10)
 for(const side of [-1,1])for(const u of [-.091,.091])
   fine.pipe([x+.078*side,2.245,z+u],[x+.093*side,2.245,z+u],.011,.011,0xc5bbaa,6)
 // Bevelled rims join real front and back panels at the corners.
 body.casting(x,z,[[2.453,.094,.874,.011],[2.478,.104,.931,.016],[2.50,.104,.948,.018],
   [3.182,.104,.948,.018],[3.205,.104,.927,.016],[3.228,.092,.873,.011]],red)
 body.casting(x,z,[[2.309,.111,.398,.009],[2.32,.126,.424,.012],
   [2.472,.126,.424,.012],[2.479,.11,.411,.009]],red)
}

export function presidenteStop(d:District,a:ReadonlyMap<number,number>,occupied:readonly Obstacle[]){
 if(!fits(d,a,occupied))return
 const root=new Group(),body=new Form(),fine=new Form(),sign=new Form(),uv:number[]=[]
 root.name='M159 · 總統酒店'
 hardware(body,fine)
 for(const side of [-1,1]){
   function plate(half:number,y1:number,y2:number,depth:number,top:number,bottom:number){
     const pos=(u:number,y:number):V=>[x+side*depth,y,z-u*side]
     sign.quad(pos(-half,y1),pos(half,y1),pos(half,y2),pos(-half,y2),0xffffff)
     const a=1-top/512,b=1-bottom/512
     uv.push(.005,b,.995,b,.995,a,.005,a)
   }
   plate(.449,2.479,3.201,.053,0,387)
   plate(.203,2.32,2.468,.064,389,511)
 }
 const batch=(f:Form,name:string,roughness:number,metalness:number)=>{
   const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness})
   const m=new Mesh(f.geometry(),material)
   m.name='M159 · '+name;m.receiveShadow=true;m.castShadow=f!==sign
   root.add(m);return m
 }
 const post=batch(body,'mast',.57,.29),small=batch(fine,'details',.62,.22),face=batch(sign,'signs',.45,.08)
 face.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
 face.material.map=print()
 const obstacles:Obstacle[]=[
   {x,z,yaw:0,width:.41,depth:.41,height:1.62},
   {x,z,yaw:0,width:.18,depth:.18,base:1.62,height:.67},
   {x,z,yaw:0,width:.13,depth:.95,base:2.29,height:.94},
 ]
 return {root,obstacles,update(camera:Position,night:number,wet:number){
   const d=Math.hypot(camera.x-x,camera.z-z)
   small.visible=d<(small.visible?54:45)
   post.material.roughness=.57-.24*wet
   small.material.roughness=.62-.25*wet
   face.material.roughness=.45-.18*wet
   face.material.color.setScalar(1-.068*night)
 }}
}
