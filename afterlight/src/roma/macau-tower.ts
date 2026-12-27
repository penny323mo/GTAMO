/** 澳門旅遊塔 · Torre de Macau
 * Centre and bearings © OpenStreetMap contributors (ODbL).
 * Measured elevations and visual estimates in design/roma/macau-tower.md. */
import {Color,DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,tau,type V} from './furnish-form.ts'

const x=-1900.23,z=366.24
const feet=[[-50.92,16.9],[128.66,16.9],[39.28,17.04],[-141.25,16.96],
  [173.19,17.04],[-6.35,17.02],[-94.70,17.04],[85.01,17.09]]
const auxiliaries=[[848977875,-1879.06,352.35],[848977878,-1883.86,392.15],
  [848977879,-1923.4,356.23],[848977880,-1921.25,385.78]]
const chalk=0xdedbd1,silver=0xb5bfbd,shadow=0x626d71,bronze=0x99836a
const p=(a:number,r:number,h:number):V=>[Math.cos(a)*r,h,Math.sin(a)*r]
const radius=(y:number)=>8-y/124
const deg=tau/360

// The four faces of each folded lip have distinct normals. Keep the
// aperture open so the steel work and the podium can be seen from below.
function ring(f:Form,y:number,h:number,ri:number,ro:number,color:number,n=48){
  for(let i=0;i<n;i++){
    const a=tau*i/n,b=tau*(i+1)/n
    const l=p(a,ro,y),r=p(b,ro,y),u=p(a,ro,y+h),v=p(b,ro,y+h)
    const j=p(a,ri,y),k=p(b,ri,y),s=p(a,ri,y+h),t=p(b,ri,y+h)
    f.quad(l,u,v,r,color);f.quad(u,s,t,v,color,1.05)
    f.quad(j,k,t,s,color,.65);f.quad(l,r,k,j,color,.61)
  }
}

function supports(f:Form,detail:Form,colliders:Obstacle[]){
  f.column(0,0,[[-.17,8],[248,6]],chalk,48)
  // Union of inscribed slabs around a solid core.
  colliders.push({x,z,yaw:0,width:11.2,depth:11.2,height:74})
  for(let i=0;i<8;i++){
    colliders.push({x,z,yaw:tau*i/32,width:15.92,depth:1.57,height:74},
      {x,z,yaw:tau*i/32,width:1.57,depth:15.92,height:74})
  }
  for(const [bearing,outer] of feet){
    const a=bearing*deg
    // Blade-like cast concrete outriggers, wider at the base than at the top.
    const edge=(h:number,t:number,side:number):V=>{
      const v=1-h/74,r=7.13+(outer-7.13)*v-(t<0?1.31+.35*v:0),w=side*(.57+.23*v)
      return [Math.cos(a)*r-Math.sin(a)*w,h,Math.sin(a)*r+Math.cos(a)*w]
    }
    const section=(y:number)=>[edge(y,1,-1),edge(y,-1,-1),edge(y,-1,1),edge(y,1,1)]
    const bottom=section(-.12),top=section(74)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      f.quad(bottom[i],bottom[j],top[j],top[i],i===1?0x9c9d98:0xc8c8bf)
      detail.pipe(bottom[i],top[i],.079,.047,chalk,6,false)
    }
    const [u,,v]=p(a,outer-.94,0)
    colliders.push({x:x+u,z:z+v,yaw:-a,width:2.12,depth:1.65,height:7.2})
    const [s,,t]=p(a,outer-.86,.24)
    detail.column(s,t,[[-.07,1.34],[.22,1.34],[.38,1.14]],0x928a80,12)
  }
  for(const bearing of [-23,157]){
    const a=bearing*deg
    // The exterior lift guides stand beyond the shaft's concrete profile.
    const [gx,,gz]=p(a,8,0)
    colliders.push({x:x+gx,z:z+gz,yaw:-a,width:.46,depth:2.19,base:.15,height:8})
    f.quad(p(a-.125,8.1,.15),p(a-.125,6.45,205),p(a+.125,6.45,205),p(a+.125,8.1,.15),0x40565b)
    for(let j=-1;j<=1;j++){
      const u=a+j*.125
      f.pipe(p(u,8.13,0),p(u,6.48,205),.105,.079,silver,6,false)
    }
    for(let y=4;y<=187;y+=4.1){
      const r=radius(y)+.145
      detail.pipe(p(a-.125,r,y),p(a+.125,r,y),.065,.065,shadow,5,false)
    }
  }
  for(let j=0;j<16;j++){
    const a=(j+.52)*tau/16
    detail.pipe(p(a,8,0),p(a,6.52,184),.075,.051,0xbdbeb7,5,false)
  }
}

function observation(f:Form,glass:Form,lit:Form,mid:Form,near:Form){
  // Continuous, outward-leaning observation glazing. The window rhythms
  // continue across views while small clips fall away at distance.
  f.column(0,0,[[200,6.55],[204.9,9.15],[205.1,10],[214.5,13.9],
    [218.52,16.01],[219.13,16.41]],shadow,48)
  for(let i=0;i<16;i++){
    const a=i*tau/16
    f.pipe(p(a,6.35,185),p(a,14.97,217.5),.34,.56,0xb4b8b0,6,false)
    mid.pipe(p(a,10.7,207.2),p(a+tau/16,14.2,216),.14,.18,0x929a98,6,false)
  }
  for(const [y,r] of [[205,10.45],[209,12.05],[213,13.74],[216.8,15.58]]){
    ring(f,y,.54,r-1,r,silver,40)
    for(let j=1;j<=3;j++)ring(mid,y+.58*j+.45,.12,r-.46,r+j*.26,0xa9afa9,48)
  }
  ring(f,218.74,.53,15.56,16.74,chalk)
  const pane=(y:number)=>16.4+(y-219)*.165
  const rows=[219,223,227.65,232.56]
  for(let i=0;i<72;i++){
    const a=i*tau/72,b=(i+1)*tau/72
    const v=(t:number,y:number)=>p(t,pane(y),y)
    for(let j=0;j<rows.length-1;j++){
      const l=rows[j],u=rows[j+1]
      const color=[0x204c50,0x245157,0x32585d][j]
      glass.quad(v(a,l),v(a,u),v(b,u),v(b,l),color,.91+.145*Math.cos(i*.88+j*.27))
    }
    mid.pipe(v(a,219),v(a,232.4),.064,.076,0x6c8381,5,false)
    if(i%9===2)f.pipe(v(a,219),v(a,232.4),.206,.284,silver,6,false)
    if(i%3===1)mid.pipe(v(a,219.47),v(a,220.18),.08,.08,bronze,6,false)
  }
  for(const y of [223,227.65]){
    const r=pane(y)
    ring(f,y-.21,.38,r-.41,r+.22,0xa2b1b0)
    ring(lit,y-.31,.118,r-.22,r+.19,y===223?0xf9b574:0x97d1db)
  }
  f.column(0,0,[[232.37,18.63],[233.07,18.48],[237.9,12.41],[238.34,11.42],[240.49,8.9]],silver,48)
  ring(f,232.64,.36,18.1,22.55,0x9da7a6,64)
  ring(mid,234.28,.106,22.27,22.43,silver,64)
  ring(mid,233.57,.08,22.29,22.41,0x80918f,64)
  for(let i=0;i<48;i++){
    const a=i*tau/48+10*deg
    mid.pipe(p(a,22.34,232.76),p(a,22.34,234.34),.065,.055,silver,5,false)
    if(!(i%2)){
      f.pipe(p(a,18,228.58),p(a,22.25,232.7),.17,.139,chalk,5,false)
      mid.pipe(p(a,18,228.58),p(a+tau/24,21.6,232.7),.082,.086,shadow,5,false)
      mid.pipe(p(a,18.39,233.07),p(a,11.27,238.7),.161,.103,chalk,6,false)
    }
  }
  // East-facing cantilever (way 848284268), with an open guard on two sides.
  const board=[p(23.89*deg,17.06,233.12),p(23.89*deg,23.03,233.12),
    p(28.85*deg,23.11,233.12),p(30.56*deg,17.19,233.12)]
  near.quad(board[3],board[2],board[1],board[0],0xb89672)
  for(const [a,b] of [[0,1],[2,3]]){
    const lift=(v:V):V=>[v[0],v[1]+1.07,v[2]]
    near.line([board[a],lift(board[a]),lift(board[b]),board[b]],.07,silver)
  }
  ring(f,237.68,.58,11.56,13.11,chalk,40)
  ring(f,240.4,.53,7.3,9.7,shadow,40)
  ring(mid,244.1,.32,5.8,7.56,silver,40)
  ring(lit,237.37,.3,12.49,13.19,0x9ed9e7,40)
}

function spire(f:Form,mid:Form,lit:Form){
  const r=(y:number)=>5.33-(y-248)*.074
  // Open steel bays. Alternating diagonal directions preserve the diamond
  // pattern on both the bright and shaded sides as the camera goes past.
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8,b=a+tau/8
    f.pipe(p(a,r(247),247),p(a,r(300),300),.288,.142,chalk,6,false)
    for(let k=0;k<9;k++){
      const y=248+k*52/9,v=y+52/9
      const l=p(a,r(y),y),u=p(a,r(v),v),j=p(b,r(y),y),q=p(b,r(v),v)
      f.pipe(k%2?j:l,k%2?u:q,.121,.117,silver,4,false)
      f.pipe(l,j,.132,.132,chalk,4,false)
      mid.pipe(k%2?l:j,k%2?q:u,.086,.084,0x95a4a2,4,false)
    }
  }
  f.column(0,0,[[247.84,1.19],[295.82,.86],[300,1.47],[317.96,.92],[318.2,.63],[337.81,.46]],0xd5d6d1,12)
  for(const [y,d] of [[256,5.35],[278,3.69],[299.7,2.12],[317.69,1.49]]){
    ring(f,y,.53,d*.28,d,0x737f7f,16)
    ring(mid,y+1.43,.108,d-.2,d-.08,silver,16)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      mid.pipe(p(a,d-.14,y+.42),p(a,d-.14,y+1.45),.069,.063,silver,4,false)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8
    mid.pipe(p(a,1.33,300.09),p(a,.96,318),.145,.089,silver,6,false)
  }
  for(const [y,d] of [[301,1.46],[310,1.24],[321,.69],[329,.62]]){
    f.pipe([0,y,0],[0,y+2.59,0],d,d-.06,0xb54b39,12)
  }
  // The beacon cap defines the real top, even during daylight.
  f.pipe([0,337.6,0],[0,338,0],.471,.38,0xc13e2a,12)
  ring(lit,337.56,.352,.36,.56,0xff3518,12)
  ring(lit,300.28,.236,1.29,1.76,0xff4429,16)
}

export function createMacauTower(data:Scenery){
  const root=new Group(),colliders:Obstacle[]=[]
  root.name='澳門旅遊塔 · Torre de Macau'
  root.position.set(x,0,z)
  const ready=auxiliaries.every(([id,u,v])=>{
    const b=data.buildings.find(b=>b.id===id)
    return b?.height===8&&b.points.length===10&&b.points[0][0]===u&&b.points[0][1]===v
  })
  const batches:Mesh[]=[]
  const base=new Form(),glazing=new Form(),lights=new Form(),trim=new Form(),foot=new Form()
  let closed=false
  if(ready){
    supports(base,foot,colliders)
    observation(base,glazing,lights,trim,foot)
    spire(base,trim,lights)
  }
  const gray=new Color(0xb7c8da),storm=new Color(0x93a2ab),blue=new Color(0x19283d)
  const body=new MeshStandardMaterial({vertexColors:true,fog:false,side:DoubleSide,roughness:.56,metalness:.22})
  const glass=new MeshStandardMaterial({vertexColors:true,fog:false,roughness:.19,metalness:.44})
  const lamp=new MeshStandardMaterial({vertexColors:true,fog:false,roughness:.38})
  const batch=(f:Form,m:MeshStandardMaterial,name:string)=>{
    const mesh=new Mesh(f.geometry(),m)
    mesh.name=name;mesh.receiveShadow=m!==lamp
    root.add(mesh);batches.push(mesh)
    return mesh
  }
  if(ready){
    batch(base,body,'混凝土塔身及天線').castShadow=true
    batch(glazing,glass,'觀景玻璃')
    batch(lights,lamp,'環燈及障礙燈')
    batch(trim,body,'鋼架和圍欄')
    batch(foot,body,'塔腳及升降槽').castShadow=true
  }
  return Object.assign(root,{
    colliders,
    update(camera:Vector3,night:number,wet:number){
      if(!ready||closed)return
      const d=Math.hypot(x-camera.x,z-camera.z)
      const [,,lit,mid,near]=batches
      lit.visible=night>.02
      mid.visible=d<(mid.visible?836:769)
      near.visible=d<(near.visible?193:169)
      const air=Math.min(.91,Math.max(0,d-90)/3200*(.86+wet*.71))
      for(const m of [glass,body]){
        m.color.setScalar((1-.87*air)*(1-.13*night))
        m.emissive.copy(gray).lerp(storm,wet).lerp(blue,night)
        m.emissiveIntensity=air*.76+.022*night
      }
      glass.roughness=.215-.112*wet;body.roughness=.58-.22*wet
      glass.envMapIntensity=1.53-.52*night
      lamp.color.setScalar((1+4.4*night)*(1-.73*air))
      lamp.emissive.setRGB(.52,.27,.12).multiplyScalar(night*(1-air)*.48)
    },
    dispose(){
      if(closed)return
      closed=true
      for(const m of batches)m.geometry.dispose()
      body.dispose();glass.dispose();lamp.dispose()
      batches.length=0;root.removeFromParent();root.clear()
    },
  })
}
