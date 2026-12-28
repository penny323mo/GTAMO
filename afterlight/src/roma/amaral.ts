/** Praça de Ferreira do Amaral. Surveyed footprints © OpenStreetMap contributors,
 * ODbL. Plan, material references and uncertainties in design/roma/amaral.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {crown,gardenMask,Planting,rosette} from './amaral-foliage.ts'
import {Form,random,reach,tau,type V} from './furnish-form.ts'

const cx=-901.21,cz=-255.04,core=544119836
const plan:Point[]=[[-922.76,-265.06],[-918.29,-271.55],[-911.92,-276.2],[-904.35,-278.49],
  [-896.43,-278.16],[-889.07,-275.26],[-883.06,-270.09],[-879.1,-263.25],
  [-877.62,-255.5],[-878.79,-247.7],[-882.33,-240.94],[-887.85,-235.67],
  [-894.79,-232.44],[-902.41,-231.59],[-909.91,-233.22],[-916.51,-237.15],
  [-921.49,-242.98],[-924.35,-250.08],[-924.8,-257.7]]
const island:Point[]=[[-885.42,-312.49],[-875.86,-308.94],[-867.04,-303.82],[-859.21,-297.3],
  [-852.59,-289.56],[-847.37,-280.82],[-843.72,-271.34],[-841.71,-261.38],
  [-841.43,-251.23],[-842.88,-241.19],[-846,-231.55],[-850.73,-222.58],
  [-856.91,-214.54],[-864.36,-207.65],[-872.89,-202.13],[-882.23,-198.13],
  [-892.13,-195.75],[-902.3,-195.08],[-912.43,-196.13],[-922.25,-198.87],
  [-931.48,-203.22],[-939.83,-209.06],[-947.09,-216.22],[-953.02,-224.49],
  [-957.47,-233.63],[-960.31,-243.39],[-961.46,-253.47],[-960.87,-263.61],
  [-958.58,-273.48],[-954.64,-282.83],[-950.99,-288.52],[-949.17,-291.36],
  [-942.33,-298.85],[-934.31,-305.08],[-925.34,-309.87],[-915.69,-313.06],
  [-905.62,-314.59],[-895.43,-314.39]]
const same=(a:Point[],b:Point[])=>a.length===b.length&&a.every(([x,z],i)=>x===b[i][0]&&z===b[i][1])
function hasSite(data:Scenery){
  const rows=data.buildings.filter(b=>b.id===core)
  const park=data.ground?.parks.filter(p=>p.id===244524327)
  return rows.length&&rows.every(b=>b.kind==='yes'&&b.height===21.6&&b.heightSource==='height'&&b.base===0&&same(b.points,plan))
    &&park?.length&&park.every(p=>same(p.points,island))
}

const polar=(a:number,r:number,y:number):V=>[r*Math.cos(a),y,r*Math.sin(a)]
const steel=0x8bacac,lip=0xd4e4dd,trim=0x53777c
function band(f:Form,r:number,y:number,r2:number,y2:number,col:number,a=0,b=tau,n=72){
  for(let i=0;i<n;i++){
    const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n
    f.quad(polar(u,r,y),polar(v,r,y),polar(v,r2,y2),polar(u,r2,y2),col)
  }
}

function work(){
  const walls=new Form(),glass=new Form(),metal=new Form(),ribs=new Form(),green=new Planting()
  const fine=new Planting(),beds=new Form(),pools=new Form(),lights=new Form(),colliders:Obstacle[]=[]
  const rng=random(8504)
  function solid(a:number,r:number,w:number,d:number,h:number,base=0){
    const [x,,z]=polar(a,r,0)
    colliders.push({x:x+cx,z:z+cz,width:w,depth:d,height:h,base,yaw:-a})
  }
  return {walls,glass,metal,ribs,green,fine,beds,pools,lights,colliders,rng,solid}
}
type Work=ReturnType<typeof work>

// A flight of successively higher sheets sharing a heel at one end.
// The curved fan leans toward the road, exposing its silver soffits and fins.
function fan(w:Work,a:number,outer:boolean){
  const {glass,ribs,metal,lights}=w
  const count=outer?5:6,nv=5,nu=3
  for(let j=0;j<count;j++){
    const k=j/(count-1)
    const pane=(u:number,t:number,lift=0)=>{
      const sweep=outer?.64:1.435,angle=a+sweep*(.18*k+(k-.16)*.76*t+(u-.5)*(.055+.174*t))
      const foot=outer?23.98:15.9
      const r=foot+1.85*(1-k)+t*t*(outer?4.5:3.9)+.27*Math.sin(t*3.14)-u*.14
      const bottom=outer?.41:5.03,top=(outer?8.65:12.31)+(outer?7.39:9.139)*Math.sin(k*1.43+.14)
      return polar(angle,r,bottom+t*(top-bottom-.92*u)+lift)
    }
    for(let i=0;i<nu;i++)for(let l=0;l<nv;l++){
      const u=i/nu,v=(i+1)/nu,t=l/nv,s=(l+1)/nv
      const p=pane(u,t),q=pane(u,s),c=pane(v,s),d=pane(v,t)
      const tone=outer?[0x529797,0x589f99,0x73aea2]:[0x779b9f,0x85aaad,0x91afb1]
      glass.quad(p,q,c,d,tone[(i+j)%3],.53+.62*s+.06*Math.sin(j+i*2))
      if(!i)metal.pipe(p,q,.086,.072,steel,5,false)
      else ribs.pipe(p,q,.034,.034,trim,4,false)
      if(i===nu-1)ribs.pipe(d,c,.06,.06,lip,4,false)
      if(l===nv-1){
        metal.pipe(q,c,.115,.115,lip,5,false)
        lights.pipe(pane(u,1,.099),pane(v,1,.099),.052,.052,0x9ae1ec,4,false)
      }else ribs.pipe(q,c,.034,.034,trim,4,false)
    }
  }
}

function pavilion(w:Work){
  const {walls,glass,metal,lights,ribs,solid}=w
  // Inset hall, deep circular soffits and four openings between the outer fans.
  walls.pipe([0,-.04,0],[0,4.37,0],19.6,19.6,0x414e4e,64)
  walls.pipe([0,4.37,0],[0,5.02,0],23.98,24.09,0xc4c9c4,80)
  walls.pipe([0,5.02,0],[0,9.62,0],16.23,16.12,0x516165,72)
  band(walls,16,9.63,3,10.32,0x94a3a3)
  metal.pipe([0,9.8,0],[0,10.37,0],3.15,3.15,steel,36)
  band(glass,23.78,5.02,23.78,5.98,0x84b8b8)
  band(metal,23.82,5.98,23.61,5.98,lip)
  band(metal,24.12,4.33,24.12,4.53,steel)
  band(lights,22.56,4.346,22.76,4.346,0xffda9c)
  for(let j=0;j<32;j++){
    const a=j*tau/32+.03,[x,,z]=polar(a,22.37,0)
    walls.pipe([x,0,z],[x,4.38,z],.56,.52,0xd6cec0,8)
    solid(a,19.15,1.06,3.87,4.6)
    if(j%8<4)solid(a,24.4,2.94,5.03,6.35)
    else solid(a,22.37,1.04,1.04,4.36)
    ribs.pipe(polar(a,3.07,10.36),polar(a,16.08,9.67),.049,.049,0x708084,4,false)
    for(let h=0;h<3;h++){
      const b=a+h*tau/96
      ribs.pipe(polar(b,23.8,5),polar(b,23.8,6),.04,.04,trim,4,false)
      ribs.pipe(polar(b,19.65,.06),polar(b,19.65,4.36),.065,.065,steel,4,false)
    }
  }
  for(let i=0;i<4;i++){
    fan(w,i*tau/4-.25,false)
    fan(w,i*tau/4+.035,true)
  }
}

// Curved free-standing vents narrow to a raked spine. Light is underneath
// the rim so the distant blue shape stays readable at night.
function sail(w:Work,a:number){
  const {walls,metal,glass,lights,ribs,solid}=w
  const [x,,z]=polar(a,54.44,0)
  solid(a,54.44,6.84,7.76,6.2)
  walls.pipe([x,.018,z],[x,.42,z],4.39,4.2,0xd3cac1,24)
  metal.pipe([x,.41,z],[x,.62,z],3.92,3.85,trim,24)
  const spot=(u:number,t:number)=>{
    const turn=u*tau,r=3.86*(1-.949*Math.pow(t,1.48))
    const p=polar(a,54.44+1.38*Math.sin(t*3.13)-1.32*t*t,.57+t*(10.47+1.7*Math.cos(turn)*t))
    return reach(p,r,a+turn,0)
  }
  grille(w,x,z,a,spot)
  for(let i=0;i<14;i++){
    const u=i/14,v=(i+1)/14
    for(let j=0;j<5;j++){
      const p=spot(u,j/5),q=spot(u,(j+1)/5),c=spot(v,(j+1)/5)
      glass.quad(p,q,c,spot(v,j/5),i%3===1?0x629b99:0x81b6ad,.65+.09*j+.08*Math.sin(4*i))
      const accents=i%3===0?metal:ribs
      accents.pipe(p,q,.061,.058,i%3?trim:steel,4,false)
      if(j===4)metal.pipe(q,c,.097,.097,lip,4,false)
      else ribs.pipe(q,c,.043,.043,trim,4,false)
      if(j===0)lights.pipe(spot(u,.03),spot(v,.03),.088,.088,0x90faff,5,false)
    }
  }
}

// The visible bottom grille consists of inclined individual vanes. Diagonal
// blades sit just in front of the glass, with a separate backing in shadow.
function grille(w:Work,x:number,z:number,a:number,spot:(u:number,t:number)=>V){
  const {ribs,beds}=w
  beds.pipe([x,.28,z],[x,1.21,z],4.12,3.81,0x283333,28,false)
  const lip=(u:number,h:number,r:number)=>reach([x,h,z],r,a+tau*u,0)
  for(let j=0;j<14;j++){
    const u=j/14,v=(j+1)/14
    for(let k=0;k<8;k++){
      const y=.36+k*.105,r=4.34-.037*k
      ribs.quad(lip(u,y,r),lip(v,y,r),lip(v,y+.066,r-.145),lip(u,y+.066,r-.145),
        k%3===2?0xabb1ae:0xc1c8c3)
    }
    ribs.pipe(lip(u,.32,4.33),lip(u,1.21,4.02),.038,.038,0x717d79,4,false)
    for(let k=0;k<4;k++){
      const s=.2*k,t=s+.2
      const pane=(f:number,y:number)=>reach(spot(f,y),.044,a+tau*f,0)
      for(const [from,to] of [[u,v],[v,u]]){
        const d=.00094
        ribs.quad(pane(from-d,s),pane(from+d,s),pane(to+d,t),pane(to-d,t),0xb7cbc6)
      }
    }
  }
}

function palm(w:Work,a:number,r:number){
  const {beds,green,fine,rng,solid}=w
  const [x,,z]=polar(a,r,.1),h=4.11+1.42*rng()
  const head:V=[x+.29*rng(),h,z+.29*rng()]
  solid(a,r,1.68,1.68,.74)
  solid(a,r,.54,.54,h)
  beds.pipe([x,.014,z],[x,.24,z],1.71,1.74,0xb2aea0,14)
  beds.pipe([x,.23,z],[x,.75,z],.94,1.08,0xe3dfd2,14)
  beds.pipe([x,.75,z],[x,.77,z],.87,.87,0x445738,12)
  crown(green,fine,[x,.5,z],head,a,r<47,rng)
}

// Inclined granite fascia with a dark wet reveal and a narrow top bevel.
function basin(w:Work,a:number,b:number){
  const {beds,pools}=w
  const start=a+.092,end=b-.092,n=12
  type Section=[number,number,number][]
  const edge=(s:Section,u:number,v:number,tone:number)=>{
    for(let j=1;j<s.length;j++){
      const [r,y]=s[j-1],[q,h,col]=s[j]
      beds.quad(polar(u,r,y),polar(v,r,y),polar(v,q,h),polar(u,q,h),col,tone)
    }
  }
  const fore:Section=[[58.25,.014,0],[58.25,.075,0x716861],[58.13,.243,0xa5a3a0],
    [58.09,.29,0xe4ded3],[57.78,.292,0xcfc7b9],[57.78,.04,0x7f776b]]
  const rear:Section=[[52.51,.03,0],[52.51,.139,0x71665f],[52.36,.425,0x968f85],
    [52.32,.459,0xdad5cf],[51.94,.459,0xc1b6a9],[51.94,.031,0x695952]]
  for(let j=0;j<n;j++){
    const u=start+(end-start)*j/n,v=start+(end-start)*(j+1)/n
    const seam=j===n-1?0:.00065
    for(const row of [fore,rear]){
      edge(row,u,v-seam,.93+.1*Math.cos(j*5+a)**2)
      if(seam)edge(row,v-seam,v,.39)
    }
    pools.quad(polar(u,52.49,.165),polar(v,52.49,.165),
      polar(v,57.84,.165),polar(u,57.84,.165),0x546465)
  }
  // Close the radial ends at the paving. The inner lip is higher.
  for(const [u,sign] of [[start,1],[end,-1]]){
    const v=u+sign*.006
    beds.quad(polar(u,52.32,.017),polar(u,58.09,.017),polar(u,58.09,.29),polar(u,52.32,.459),0x9b958b)
    beds.quad(polar(u,52.32,.459),polar(u,58.09,.29),polar(v,58.09,.29),polar(v,52.32,.459),0xd2cabe)
    beds.quad(polar(v,52.32,.11),polar(v,58.09,.11),polar(v,58.09,.29),polar(v,52.32,.459),0x746d68)
    for(const row of [fore,rear]){
      const p=row[0]
      for(let i=2;i<row.length;i++){
        const tri=[p,row[i-1],row[i]].map(([r,y])=>beds.vertex(polar(u-sign*.00005,r,y),0xb2aba1))
        beds.tri(tri[0],tri[1],tri[2])
      }
    }
  }
}

function garden(w:Work){
  const {beds,walls,lights,fine,rng}=w
  band(walls,16.72,.017,59.61,.017,0xd1c2ae,0,tau,112)
  band(walls,59.61,.017,59.65,-.12,0xbcb5ac,0,tau,112)
  // Dark stone strings through the two-tone granite field.
  for(let j=0;j<32;j++){
    const d=tau/32,a=d*j+.035,b=a+d
    for(let i=0;i<4;i++){
      const r=24.12+4.51*i
      band(beds,r,.025,r+4.5,.025,(j+i)%2?0xd9cdb9:0xc8a695,a,b,3)
      band(beds,r,.042,r+.097,.042,0x9d9281,a,b,3)
    }
    band(beds,23.8,.045,42.18,.045,0x88786a,a,a+.0041,1)
  }
  for(let j=0;j<10;j++){
    const a=j*tau/10+.129,b=a+tau/10
    sail(w,a)
    band(walls,42,.056,57.44,.056,0x445a34,a+.09,b-.09,8)
    band(beds,42,.072,42.34,.072,0x77766a,a+.09,b-.09,8)
    basin(w,a,b)
    for(let i=0;i<4;i++)palm(w,a+.119+.13*i,i%2?49.3:44.53)
    for(let i=0;i<22;i++){
      const bend=rng(),scale=rng()
      const seed=rng()+rng()*7+rng()*13+rng()*19
      const offset=.095+.0097*(i%11)+.012*Math.sin(seed)
      const c=i<11?a+offset:b-offset
      const r=50.73+.87*bend-.85*Math.cos(i*2.6)**2
      const foot=polar(c,r,.014)
      const h=i%4===2?.77+.44*scale:.36+.37*scale
      rosette(fine,foot,h,i%6===1?0x8a733a:0x587435,seed)
      if(i%3===1){
        const p=polar(a+.114+i*.0186,55.17,.106)
        lights.pipe(p,[p[0],.179,p[2]],.155,.139,0xb8e4eb,6)
      }
    }
  }
}

export function createAmaral(data:Scenery){
  const root=new Group(),near=new Group(),mid=new Group()
  const meshes:Mesh[]=[],materials:MeshStandardMaterial[]=[]
  const w=work(),claimed=new Set<number>()
  let released=false,mask:ReturnType<typeof gardenMask>|undefined
  root.name='亞馬喇前地 · Praça de Ferreira do Amaral'
  root.position.set(cx,0,cz)
  if(hasSite(data)){
    claimed.add(core)
    pavilion(w);garden(w);mask=gardenMask()
    root.add(mid,near)
    function add(target:Group,form:Form,name:string,roughness:number,metalness:number,cast=false){
      const m=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness})
      if(form instanceof Planting&&mask){
        m.map=mask;m.alphaTest=.39;m.alphaToCoverage=true
      }
      const g=new Mesh(form.geometry(),m)
      g.name=name;g.castShadow=cast;g.receiveShadow=true
      g.userData.dry=roughness;meshes.push(g);materials.push(m);target.add(g)
      return m
    }
    add(root,w.walls,'石廊與環形台基',.74,.045,true)
    const panes=add(root,w.glass,'四組內外摺扇與十座葉形風塔',.235,.28,true)
    panes.transparent=true;panes.depthWrite=false;panes.forceSinglePass=true
    panes.opacity=.47
    add(root,w.metal,'主肋與女兒牆',.39,.39)
    add(root,w.green,'棕櫚與樹幹',.9,0,true)
    add(mid,w.beds,'花崗岩拼花與樹池',.71,.02)
    add(mid,w.pools,'環池',.15,.3)
    add(mid,w.ribs,'鋁合金窗格',.37,.37)
    add(near,w.fine,'下垂葉尖與花叢',.85,0,true)
    add(mid,w.lights,'翼緣燈與池燈',.38,.11)
    mid.visible=near.visible=false
  }
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders:w.colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!claimed.size)return
      const r=Math.hypot(camera.x-cx,camera.z-cz)
      mid.visible=r<(mid.visible?461:420)
      near.visible=r<(near.visible?243:218)
      for(const m of meshes)(m.material as MeshStandardMaterial).roughness=m.userData.dry*(1-.47*wet)
      const glass=materials[1],water=materials[5],lights=materials[8]
      glass.emissive.setHex(0x3dcbef);glass.emissiveIntensity=.031+night*.39
      glass.opacity=.47+.13*night+.045*wet
      glass.envMapIntensity=1.28-.51*night
      water.envMapIntensity=1.53
      lights.emissive.setHex(0x89eeff);lights.emissiveIntensity=night*2.2
      meshes[8].visible=night>.01
    },
    dispose(){
      if(released)return
      released=true
      for(const m of meshes)m.geometry.dispose()
      mask?.dispose();mask=undefined
      for(const m of materials)m.dispose()
      meshes.length=materials.length=w.colliders.length=0
      near.clear();mid.clear();root.removeFromParent();root.clear()
    }
  })
}
