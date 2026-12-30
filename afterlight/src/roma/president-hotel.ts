/** Avenida da Amizade 355. Footprint © OpenStreetMap contributors, ODbL 1.0.
 * The survey covers a through drive, not a solid ground-floor rectangle.
 * See design/roma/president-hotel.md for sightlines and estimated dimensions. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Point,Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

const id=205784478
const plan:Point[]=[[-517.18,-301.5],[-517.29,-336.14],[-471.98,-336.52],[-471.54,-301.64]]
function matches(b:Building){
  return b.kind==='yes'&&b.zh==='總統酒店'&&b.pt==='Hotel Presidente'&&b.levels===25&&
    b.base===0&&b.height===76.9&&b.heightSource==='height'&&b.points.length===4&&
    plan.every(([x,z],i)=>b.points[i]?.[0]===x&&b.points[i]?.[1]===z)
}

const W=45.64,D=34.76,H=76.9,deck=19.15,ceiling=6.95
const champagne=0xd9ac62,gold=0xeac67c,bronze=0x795439,dark=0x342f30,granite=0x383e42
const honed=0xc7ab8f,edge=0x927553,warm=0xf2c981,nightGlass=0x2e3740
const grid=[2.42,9.22,16.02,22.82,29.62,36.42,43.22]
type Work={body:Form,glass:Form,glow:Form,ribs:Form,lobby:Form,fine:Form,colliders:Obstacle[]}

// The avenue edge runs W to E. Interpolate the two different side returns
// so neither the lower arcade nor the back wall cuts the neighbouring road.
function p(x:number,h:number,d:number):V{
  const u=x/W,v=d/D
  const axis=(i:number)=>(plan[0][i]*(1-u)+plan[3][i]*u)*(1-v)+(plan[1][i]*(1-u)+plan[2][i]*u)*v
  return [axis(0),h,axis(1)]
}
function face(f:Form,x:number,r:number,b:number,h:number,d:number,c:number,gain=1){
  f.quad(p(x,b,d),p(r,b,d),p(r,h,d),p(x,h,d),c,gain)
}
function box(f:Form,x:number,r:number,b:number,h:number,d:number,w:number,c:number){
  const a=p(x,b,d),q=p(r,b,d),t=p(r,h,d),s=p(x,h,d)
  const l=p(x,b,w),m=p(r,b,w),n=p(r,h,w),o=p(x,h,w)
  f.quad(a,q,t,s,c);f.quad(m,l,o,n,c,.92)
  f.quad(l,a,s,o,c,.86);f.quad(q,m,n,t,c,.94)
  f.quad(s,t,n,o,c,1.04);f.quad(l,m,q,a,c,.72)
}
function obstacle(k:Work,x:number,r:number,b:number,h:number,d:number,w:number){
  const a=p(x,0,(w+d)/2),q=p(r,0,(w+d)/2),mid=p((x+r)/2,0,(w+d)/2)
  const back=p((x+r)/2,0,w),front=p((x+r)/2,0,d)
  k.colliders.push({x:mid[0],z:mid[2],base:b,height:h-b,yaw:Math.atan2(a[2]-q[2],q[0]-a[0]),
    width:Math.hypot(a[0]-q[0],a[2]-q[2]),depth:Math.hypot(back[0]-front[0],back[2]-front[2])})
}
function pane(f:Form,x:number,r:number,b:number,h:number,d:number,tint:number,gain:number){
  const i=f.vertex(p(x,b,d),tint,gain*.61)
  f.vertex(p(r,b,d),tint,gain*.69);f.vertex(p(r,h,d),tint,gain*1.29);f.vertex(p(x,h,d),tint,gain*1.19)
  f.tri(i,i+1,i+2);f.tri(i,i+2,i+3)
}

// Each stone shaft has a chamfered plinth, horizontal polish breaks,
// splayed capital, dentils and a distinct contact shadow under the beam.
function pier(k:Work,x:number){
  const [a,,z]=p(x,0,6.3)
  k.body.casting(a,z,[[-.03,1.49,1.45,.091],[.14,1.49,1.45,.091],[.21,1.35,1.32,.063],
    [.72,1.35,1.32,.063],[.81,1.18,1.17,.04]],honed)
  box(k.body,x-.556,x+.556,.81,6.19,5.76,6.84,granite)
  for(let j=0;j<7;j++){
    const y=.84+j*.756
    box(k.fine,x-.566,x+.566,y,y+.048,5.745,6.85,0x242627)
    face(k.fine,x-.535,x+.53,y+.084,y+.115,5.748,0x605853)
  }
  k.body.casting(a,z,[[6.13,1.19,1.16,.04],[6.24,1.27,1.27,.052],[6.59,1.27,1.27,.052],
    [6.76,1.51,1.48,.063],[6.95,1.61,1.59,.072]],0xc1a58b)
  for(let j=-2;j<=2;j++){
    const u=x+j*.22
    box(k.ribs,u-.054,u+.054,6.276,6.529,5.64,5.68,0x43392e)
  }
  obstacle(k,x-.72,x+.72,0,.81,5.59,7.01)
  obstacle(k,x-.561,x+.561,.81,ceiling,5.751,6.849)
}

// The rectangular overhang is part of the gold podium. Nothing touches
// the service lane below it, including the bends beyond the mapped corners.
function portico(k:Work){
  const {body,ribs,fine,glow}=k
  box(body,.035,W-.035,7.25,17.4,.034,D-.034,champagne)
  obstacle(k,.056,W-.056,ceiling,deck,.059,D-.059)
  for(const [a,b,tint,d] of [[6.95,7.26,0xe0c8a3,.012],[17.39,17.66,bronze,.016],
    [17.66,18.18,gold,-.093],[18.18,18.38,0x4c3729,.012],[18.38,18.93,0xd6ac65,-.161],
    [18.93,deck,0xe1c993,-.21]]){
    box(body,d,W-d,a,b,d,D-d,tint)
  }
  // The present gold cladding is intentionally quiet. Retain its joint
  // grid and stepped returns, leaving the historic casino wrap out.
  for(let j=1;j<34;j++){
    const x=j*W/34
    face(ribs,x-.011,x+.011,7.27,17.38,.016,0xb48f54)
  }
  for(let j=1;j<14;j++){
    const y=7.26+j*.724
    face(ribs,.036,W-.036,y,y+.018,.014,0xb9955a)
    for(const x of [.018,W-.018])ribs.quad(p(x,y,.04),p(x,y,D-.04),p(x,y+.018,D-.04),p(x,y+.018,.04),0xb28a51)
  }
  for(const x of grid){
    pier(k,x)
    box(ribs,x-.151,x+.151,6.703,6.949,.13,10.8,edge)
    box(ribs,x-.083,x+.083,6.631,6.708,.26,10.7,0xd8bb8e)
  }
  for(const d of [.54,5.3,7.22,10.11])box(ribs,.16,W-.16,6.738,6.948,d,d+.16,bronze)
  for(let j=1;j<=16;j++){
    const x=.87+j*2.57
    for(const d of [2.11,8.07]){
      box(fine,x-.173,x+.173,6.882,6.946,d-.163,d+.163,0x3f3932)
      box(glow,x-.118,x+.118,6.862,6.883,d-.117,d+.117,warm)
    }
  }
  // The actual road and kerbs stay owned by Avenue. Only the narrow
  // concourse under the columns is surfaced, behind the entire lane.
  box(body,.21,W-.21,-.023,.025,5.14,16.14,0xa99481)
  for(let i=0;i<22;i++){
    const x=1.82+i*1.92
    fine.quad(p(x,.031,5.16),p(x+.036,.031,5.16),p(x+.036,.031,10.4),p(x,.031,10.4),0x61564d)
  }
  for(const d of [5.24,7.25,9.93])
    fine.quad(p(.25,.03,d),p(W-.25,.03,d),p(W-.25,.03,d+.082),p(.25,.03,d+.082),bronze)
}

function lobby(k:Work){
  const {body,ribs,lobby,fine,glow}=k
  const front=10.56
  // A transparent, separately batched outer leaf, with a shadowed reveal,
  // back screen and real internal hardware rather than a painted storefront.
  box(body,.24,W-.24,-.02,ceiling,16.4,D-.24,0x5f5147)
  // Turn the end frames back under the soffit, to the same depth as
  // the low rails. These stone jambs stop well before the carriageway.
  for(const x of [.24,W-1.18]){
    box(body,x,x+.94,-.02,ceiling,8.31,16.4,granite)
    obstacle(k,x,x+.94,0,ceiling,8.31,front)
    for(const [b,h] of [[.05,.54],[.6,.74],[5.9,6.15],[6.27,6.66]])
      box(ribs,x-.041,x+.981,b,h,8.252,10.42,b<1?honed:edge)
  }
  obstacle(k,.26,W-.26,0,ceiling,front,D-.32)
  for(let j=0;j<6;j++){
    const left=grid[j],right=grid[j+1],a=left+.37,b=right-.37
    const entry=j===2||j===3,sill=entry?.055:.81
    box(body,a,b,.015,sill,front-.035,front+.58,0x64544b)
    box(body,a,b,5.76,ceiling,front-.04,front+.41,0x322c2b)
    box(body,a,b,5.47,5.76,front-.09,front+.17,edge)
    for(let q=0;q<4;q++){
      const x=a+(b-a)*q/4,r=a+(b-a)*(q+1)/4
      pane(lobby,x,r,sill,5.47,front,entry?0x72939c:0x647b81,.87+.05*((q+j)%5))
      if(q>0)box(ribs,x-.04,x+.04,sill,5.47,front-.10,front+.056,0xc29a59)
      if(entry){
        for(const t of [x+.09,r-.09])box(fine,t-.023,t+.023,.15,3.28,front-.127,front-.081,0xe0bb72)
        const u=q%2?x+.17:r-.17
        fine.pipe(p(u,1.04,front-.168),p(u,1.83,front-.168),.029,.029,gold,7)
        for(const y of [1.04,1.83])fine.pipe(p(u,y,front-.168),p(u,y,front-.079),.024,.024,edge,6,false)
      }
    }
    box(ribs,a,b,3.29,3.43,front-.094,front+.073,0xccac74)
    if(j===0||j===5){
      box(ribs,a+.07,b-.07,3.44,5.43,front-.136,front-.039,0xa38149)
      box(ribs,a+.154,b-.154,3.51,5.36,front-.149,front-.131,0x2d241f)
      box(fine,a+.226,b-.226,3.601,5.287,front-.156,front-.148,0x181615)
    }
    // Suspended glass pendants and polished interior columns are visible
    // through the glazing, not pasted on the outside of the door.
    const x=(a+b)/2
    box(body,a,b,1.43,4.71,16.22,16.39,0x393235)
    for(let j=0;j<6;j++){
      const u=a+.31+j*.984
      box(fine,u,u+.056,1.45,4.68,16.13,16.21,bronze)
    }
    ribs.pipe(p(x,6.93,13.56),p(x,4.59,13.56),.052,.052,gold,6,false)
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9,u=x+.77*Math.cos(a),v=13.56+.77*Math.sin(a)
      fine.pipe(p(x,4.59,13.56),p(u,4.41,v),.036,.036,edge,5,false)
      glow.pipe(p(u,4.14,v),p(u,4.45,v),.081,.132,0xffd89e,6,false)
    }
    if(!entry){
      box(ribs,left+.58,right-.58,.09,.16,8.31,8.48,bronze)
      box(ribs,left+.58,right-.58,1.06,1.137,8.31,8.48,0xcfab6f)
      for(let i=0;i<11;i++){
        const u=a+.31+i*.539
        box(fine,u-.021,u+.021,.14,1.07,8.371,8.43,granite)
      }
      obstacle(k,left+.58,right-.58,.08,1.14,8.31,8.48)
    }
  }
  for(const x of grid){
    box(body,x-.37,x+.37,.02,ceiling,10.29,11.11,granite)
    const [u,,z]=p(x,0,14.13)
    ribs.column(u,z,[[.03,.36],[.41,.34],[.5,.25],[5.8,.25],[6.1,.39],[6.9,.39]],0x524540,8)
    for(const y of [.45,3.82,5.72])box(ribs,x-.374,x+.374,y,y+.114,10.262,10.334,edge)
    box(fine,x-.125,x+.125,2.18,3.42,10.177,10.292,0x373232)
    box(glow,x-.072,x+.072,2.31,3.33,10.147,10.18,0xfcd493)
  }
  for(const x of [1.16,43.58])box(body,x,x+.9,.024,ceiling,10.48,11.12,0x463934)
}


// The two returns to the side streets. No photograph of them has been found,
// so they repeat the avenue's own materials and carry no name or advert.
function returns(k:Work){
  const {body,ribs,glass,glow,fine}=k
  const bays=[8.6,12.5,16.5,20.9,25.3,29.7,34.2]
  for(const east of [false,true]){
    const at=(out:number)=>east?W-.24+out:.24-out
    const slab=(f:Form,o:number,b:number,h:number,d:number,w:number,c:number)=>
      box(f,Math.min(at(0),at(o)),Math.max(at(0),at(o)),b,h,d,w,c)
    const sheet=(f:Form,o:number,b:number,h:number,d:number,w:number,c:number,gain=1)=>
      f.quad(p(at(o),b,d),p(at(o),b,w),p(at(o),h,w),p(at(o),h,d),c,gain)
    slab(body,.1,.02,.62,8.33,34.5,granite)
    slab(ribs,.13,.62,.7,8.33,34.5,honed)
    slab(body,.09,5.6,6.5,8.33,34.5,bronze)
    slab(ribs,.13,6.5,6.62,8.33,34.5,gold)
    slab(ribs,.13,5.52,5.6,8.33,34.5,gold)
    for(const [i,d] of bays.entries()){
      slab(body,.15,.02,6.9,d-.28,d+.28,honed)
      slab(ribs,.17,6.02,6.3,d-.32,d+.32,gold)
      const next=bays[i+1]
      if(next===undefined)break
      const a=d+.42,b=next-.42
      // A shallow lit display behind each window, dimmer towards the floor.
      sheet(body,.012,.72,5.5,a,b,0x3a3029)
      for(let j=0;j<5;j++)sheet(glass,.03,.86+j*.9,.86+(j+1)*.9,a+.1,b-.1,0x7a6a55,.7+.14*j)
      slab(ribs,.075,.72,.86,a,b,edge);slab(ribs,.075,5.36,5.5,a,b,edge);slab(ribs,.075,3.42,3.52,a,b,edge)
      for(let j=0;j<=3;j++){const u=a+(b-a-.1)*j/3;slab(ribs,.08,.86,5.36,u,u+.1,edge)}
      sheet(glow,.05,5.2,5.3,a+.12,b-.12,warm)
      slab(fine,.2,5.75,5.95,(a+b)/2-.6,(a+b)/2+.6,0x3f3932)
    }
  }
}

// Letter strokes are local geometry. A continuous band of daylight blue
// lettering stays legible against the pale gold as the finer louvres fade.
const strokes:Record<string,string[]>={
  P:['00 09 69 88 85 64 04'],R:['00 09 69 88 85 64 04','44 90'],
  E:['99 09 00 90','05 75'],S:['88 69 29 08 06 25 74 93 91 70 20 01'],
  I:['50 59'],D:['00 09 59 87 92 60 00'],N:['00 09 90 99'],T:['09 99','59 50'],
}
function crown(k:Work){
  const {body,ribs,glow}=k
  box(body,4.97,40.67,68.45,73.34,8,26.93,gold)
  box(body,4.96,40.68,73.34,76.14,8.44,26.88,0x514438)
  for(const [i,glyph] of [...'PRESIDENT'].entries()){
    const centre=W/2+(i-4)*3.31
    for(const s of strokes[glyph]){
      const path=s.split(' ').map(pt=>p(centre+(Number(pt[0])-4.5)*.219,69.45+Number(pt[1])*.317,7.799))
      glow.line(path,.142,0x193458,6)
    }
  }
  for(let i=0;i<=12;i++){
    const x=5.3+i*2.92
    face(ribs,x-.017,x+.017,68.48,73.35,7.985,0xc0995f)
    const heights=[73.34,74.99,75.36,75.6,75.8,76.13],depths=[8,8,7.96,7.78,7.49,7.34]
    for(let j=1;j<heights.length;j++){
      const a=heights[j-1],b=heights[j],d=depths[j-1],t=depths[j]
      const l=x-.262,r=x+.262
      body.quad(p(l,a,d),p(r,a,d),p(r,b,t),p(l,b,t),gold)
      for(const u of [l,r])body.quad(p(u,a,d),p(u,b,t),p(u,b,8.45),p(u,a,8.45),champagne)
    }
  }
  for(let i=1;i<=5;i++)face(ribs,5,40.6,68.42+i*.825,68.444+i*.825,7.979,0xcaa362)
  for(let i=0;i<9;i++){
    const h=73.41+i*.288
    box(ribs,5.01,40.61,h,h+.089,8.17,8.44,0x977447)
  }
  box(body,4.77,40.87,76.11,76.34,7.26,27.36,bronze)
  box(body,4.9,40.74,76.34,76.51,7.45,27.22,dark)
  box(body,4.55,41.09,76.51,H,7.11,27.66,gold)
}
function tower(k:Work){
  const {body,glass,ribs,fine}=k
  box(body,4.97,40.67,deck,68.45,8.77,26.85,0x5b4035)
  obstacle(k,4.97,40.67,deck,H,8.02,26.85)
  for(let j=0;j<=12;j++){
    const x=5.3+j*2.92
    box(body,x-.277,x+.277,deck,68.45,8.02,8.787,gold)
    face(ribs,x-.211,x-.164,deck,68.45,8.004,0xffdf91)
    face(ribs,x+.169,x+.238,deck,68.45,8.003,0xc5a15f)
  }
  // Narrow side cheeks carry the thin edge windows. Only the avenue
  // has a photographed full-height regular grid.
  for(const east of [false,true]){
    const x=east?40.65:3.32
    box(body,x,x+1.67,deck,68.47,12.17,24.61,0xbe985c)
    box(body,x-.19,x+1.86,68.47,68.8,11.93,24.85,bronze)
    box(body,x-.28,x+1.95,68.8,69.11,11.84,24.94,gold)
    box(ribs,x+.29,x+1.38,deck,68.39,12.05,12.19,0x543c32)
    const u=east?x+1.685:x-.015
    for(let i=0;i<17;i++){
      const y=deck+i*2.9+.72
      pane(glass,x+.32,x+1.35,y,y+1.53,12.03,nightGlass,.78)
      ribs.quad(p(u,y,17.26),p(u,y,18.28),p(u,y+1.22,18.28),p(u,y+1.22,17.26),0x443732)
    }
  }
  for(let row=0;row<17;row++){
    const y=deck+row*2.9,group=row===0||row===2||row===5||row===8||row===11||row===14||row===16
    const tint=group?0xe1ba73:0x775342
    box(body,5.041,40.6,y,y+.51,group?8.075:8.19,8.763,tint)
    box(ribs,5.025,40.59,y+.49,y+.56,8.135,8.74,0x332524)
    box(ribs,5.026,40.58,y+2.397,y+2.526,8.215,8.744,0x8b6748)
    for(let j=0;j<12;j++){
      const x=5.3+j*2.92,a=x+.265,b=x+2.655,mid=(a+b)*.5
      const colour=[0x554842,0x453f40,0x534848,0x65564f,0x40383b][(j*7+row*3+(row*j)%4)%5]
      pane(glass,a,b,y+.55,y+2.414,8.61,colour,.87+((j+row*9)%9)*.04)
      face(ribs,mid-.033,mid+.033,y+.56,y+2.411,8.546,dark)
      face(ribs,a,b,y+2.54,y+2.78,8.58,0x795640)
      for(const t of [a+.23,b-.23])face(fine,t-.016,t+.016,y+.55,y+2.41,8.561,0x96826f)
      face(fine,a,b,y+1.951,y+1.987,8.53,0x221e20)
      pane(ribs,a,b,y+.58,y+2.41,26.87,nightGlass,.69)
    }
  }
  crown(k)
}

export function createPresidentHotel(buildings:readonly Building[]){
  const root=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  root.name='友誼大馬路 · 總統酒店'
  const records=buildings.filter(b=>b.id===id)
  let glazing:MeshStandardMaterial|undefined,lighting:MeshStandardMaterial|undefined,cladding:MeshStandardMaterial|undefined
  let ribs:Mesh|undefined,doors:Mesh|undefined,fine:Mesh|undefined,disposed=false
  if(records.length&&records.every(matches)){
    claimed.add(id)
    const k={body:new Form(),glass:new Form(),glow:new Form(),ribs:new Form(),lobby:new Form(),fine:new Form(),colliders}
    portico(k);lobby(k);returns(k);tower(k)
    const add=(f:Form,name:string,roughness:number,metalness:number,cast=true)=>{
      const m=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name='總統酒店 · '+name;m.castShadow=cast;m.receiveShadow=true
      root.add(m)
      return m
    }
    cladding=add(k.body,'金色簷廊與深石方柱',.55,.29).material
    glazing=add(k.glass,'客房深銅窗',.28,.48).material
    glazing.emissive.setHex(0xffd29d);glazing.emissiveIntensity=.002
    lighting=add(k.glow,'PRESIDENT 與簷下燈具',.31,.37,false).material
    lighting.emissive.setHex(0xffd99b);lighting.emissiveIntensity=.003
    ribs=add(k.ribs,'窗框橫楣、冠頂百葉與方柱細部',.48,.34,false)
    doors=add(k.lobby,'大堂玻璃',.16,.41,false)
    Object.assign(doors.material,{transparent:true,depthWrite:false,opacity:.48})
    fine=add(k.fine,'門把、飾帶與燈架',.44,.48,false)
    ribs.visible=doors.visible=fine.visible=false
  }
  return Object.assign(root,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(disposed||!glazing||!cladding||!lighting||!ribs||!doors||!fine)return
      const d=Math.hypot(camera.x+494.47,camera.z+318.93)
      ribs.visible=doors.visible=d<(ribs.visible?445:402)
      fine.visible=d<(fine.visible?141:125)
      cladding.roughness=.55-.17*wet
      glazing.roughness=.28-.107*wet
      glazing.envMapIntensity=1.28-.46*night
      glazing.emissiveIntensity=.002+.061*night
      lighting.emissiveIntensity=.003+.73*night
    },
    dispose(){
      if(disposed)return
      disposed=true
      for(const m of root.children)if(m instanceof Mesh){m.geometry.dispose();m.material.dispose()}
      root.removeFromParent();root.clear();colliders.length=0
    },
  })
}
