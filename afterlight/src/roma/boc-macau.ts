/** 中國銀行大廈 · Praça de Ferreira do Amaral. Projected ways © OpenStreetMap
 * contributors (ODbL). Height conflicts and sightlines in design/roma/boc-macau.md. */
import {DataTexture,DoubleSide,Float32BufferAttribute,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,
  MeshBasicMaterial,MeshStandardMaterial,RepeatWrapping,ShapeUtils,Vector2,type BufferGeometry,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random,tau,type V} from './furnish-form.ts'

const tower=356056416,podium=699456294
const survey:Record<number,Point[]>={
  356056416:[[-935.47,-442.69],[-881.34,-463.89],[-876.52,-453.52],[-888.42,-426.53],[-884.63,-418.13],
    [-898.38,-412.01],[-902.41,-420.94],[-930.57,-430.16],[-931.54,-433.16]],
  699456294:[[-881.34,-463.89],[-876.52,-453.52],[-873.41,-445.67],[-865.85,-426.55],[-884.63,-418.13],
    [-898.38,-412.01],[-919.01,-403.99],[-920.69,-408.13],[-930.57,-430.16],[-931.54,-433.16],[-935.47,-442.69]],
}
function verified(rows:Building[],id:number){
  const source=rows.filter(b=>b.id===id),plan=survey[id],spire=id===tower
  return !!source.length&&source.every(b=>b.heightSource==='height'&&b.base===0&&b.height===(spire?166:116.3)&&
    b.levels===(spire?38:null)&&b.kind===(spire?'commercial':'office')&&b.points.length===plan.length&&
    b.points.every(([u,v],j)=>u===plan[j][0]&&v===plan[j][1]))
}

// Front axis is the edge shared by the two surveyed rings.
const [[ax,az],[bx,bz]]=survey[tower].slice(4,6)
const x=(ax+bx)/2,z=(az+bz)/2,yaw=Math.atan2(az-bz,ax-bx),c=Math.cos(yaw),s=Math.sin(yaw)
const granite=0xb2897c,edge=0xe1c3ab,metal=0x84959c,shade=0x463a3c,aluminium=0xcfdbdd
const white=0xc2eeff,rose=0xce9e8a
type Work={stone:Form;glass:Form;lights:Form;trim:Form;detail:Form;colliders:Obstacle[]}

function wall([u,v]:Point,[k,l]:Point){
  const n=Math.hypot(k-u,l-v),dx=(k-u)/n,dz=(l-v)/n
  const point=(t:number,y:number,d=0):V=>[u+dx*t-dz*d,y,v+dz*t+dx*d]
  const face=(f:Form,a:number,b:number,low:number,high:number,d:number,tint:number,gain=1)=>
    f.quad(point(a,low,d),point(b,low,d),point(b,high,d),point(a,high,d),tint,gain)
  const solid=(boxes:Obstacle[],base:number,h:number)=>{
    const [p,,q]=point(n/2,0,-.19)
    boxes.push({x:x+c*p-s*q,z:z+s*p+c*q,width:n+.035,depth:.38,base,height:h,yaw:-yaw-Math.atan2(dz,dx)})
  }
  return {point,face,n,solid}
}

function cap(form:Form,points:Point[],y:number,tint:number){
  const plan=points.map(([u,v])=>new Vector2(u,v))
  const ids=points.map(([u,v])=>form.vertex([u,y,v],tint))
  for(const [a,b,c] of ShapeUtils.triangulateShape(plan,[]))form.tri(ids[a],ids[c],ids[b])
}

// In plan the projecting lantern continues up through the two setback wings.
// At each ledge we stop the returning corners before drawing the new profile.
function outline(tier:number):Point[]{
  const right:Point[]=[[6.5,-2.3],[15.7,-11.5]]
  if(tier===2)right.push([15.7,-24.5],[6.5,-33.7])
  else{
    right.push([15.7,-15.8],[16.65,-14.95],[22.2,-20.5])
    if(tier===0)right.push([22.2,-25.6],[23,-24.8],[28.63,-30.43],[28.63,-40.12])
    else right.push([22.2,-40.12])
  }
  return [...right.slice().reverse().map(([u,v]):Point=>[-u,v]),...right]
}

const floor=(i:number)=>21.8+i*3.75
function shaft({stone,glass,lights,trim}:Work){
  for(let tier=0;tier<3;tier++){
    const lower=[0,25,29][tier],upper=[25,29,34][tier]
    const profile=outline(tier),half=profile.length/2
    for(let j=0;j<profile.length;j++){
      const k=(j+1)%profile.length
      const {n,face,point}=wall(profile[j],profile[k])
      const band=Math.abs(j-(half-1)),front=band<2
      const exposed=k!==0
      const flat=front||tier===2
      const pairs=Math.max(2,Math.round(n/1.84))
      const stoneEdge=.193
      // Quoins alternate at the polished three front faces, while the
      // shoulders have continuous band windows and projecting granite sills.
      for(let row=lower;row<upper;row++){
        const y=floor(row),top=floor(row+1)
        const sill=flat?(row%5===4||row===33?1.72:.093):1.31
        const inset=flat?(row%2?1.48:.64):Math.min(.48,n*.14)
        const glazing=flat?((row===32||row===16)&&band>0?0x495766:0xb7c7cb):row<14?0x445661:0x9aadb6
        const tint=.72+.32*row/34+.039*Math.cos(row*17+j)
        if(n<2){
          face(stone,0,n,y,top,0,granite,.81)
          continue
        }
        face(glass,inset,n-inset,y,top-sill,0,glazing,tint)
        face(stone,0,inset,y,top-sill,0,row%2?granite:rose)
        face(stone,n-inset,n,y,top-sill,0,row%2?granite:rose)
        face(stone,0,n,top-sill,top,0,sill>.5?granite:metal)
        if(!exposed)continue
        const reveal=(at:number,d:number)=>point(at,top-sill,d)
        if(sill>.5){
          trim.quad(reveal(0,0),reveal(n,0),reveal(n,stoneEdge),reveal(0,stoneEdge),shade)
          face(trim,0,n,top-sill,top-sill+.082,stoneEdge,edge)
        }
        if(front&&sill<.5)face(trim,inset,n-inset,y+1.83,y+1.897,.078,metal)
        if((j*19+row*3)%17===1){
          const u=inset+.12,v=u+(n-2*inset)*.42
          face(lights,u,v,y+.87,y+1.22,.033,row%3?0xffe0aa:0xdaedfa)
        }
      }
      if(!exposed)continue
      const low=floor(lower),high=floor(upper)
      for(let m=1;m<pairs;m++){
        const u=n*m/pairs
        face(trim,u-.028,u+.028,low,high,.054,flat?metal:shade)
      }
      if(front||tier===2||band===4||band===7){
        face(lights,.004,.147,low,high,.088,white)
        face(lights,n-.147,n-.004,low,high,.088,white)
      }
      const ledge=band>1||tier===2
      if(ledge)face(lights,0,n,high-.11,high,.112,white)
    }
    cap(stone,profile,floor(upper),0x8e8584)
  }
}

function lantern({stone,trim,lights}:Work){
  const plan=outline(2)
  const pt=([u,v]:Point,y:number,f:number):V=>[f*u,y,-18+f*(v+18)]
  for(let i=0;i<plan.length;i++){
    const a=plan[i],b=plan[(i+1)%plan.length]
    const base=floor(34)
    stone.quad(pt(a,base,.96),pt(b,base,.96),pt(b,150.3,.96),pt(a,150.3,.96),metal)
    stone.quad(pt(a,150.3,.96),pt(b,150.3,.96),pt(b,156.4,.255),pt(a,156.4,.255),i%2?0xc1ced0:0x94a8b2)
    trim.pipe(pt(a,150.3,.963),pt(a,156.4,.258),.102,.089,aluminium,6,false)
    for(let k=1;k<7;k++){
      const y=150.3+6.1*k/7,f=.965-.705*k/7
      trim.quad(pt(a,y,f),pt(b,y,f),pt(b,y+.078,f-.008),pt(a,y+.078,f-.008),metal)
    }
  }
  cap(stone,plan.map(([u,v])=>[u*.255,-18+(v+18)*.255]),156.4,metal)
  // A plain hollow metal oculus, independent of the operator's emblem.
  const point=(i:number,r:number,d:number):V=>[r*Math.cos(i*tau/32),159.84+r*Math.sin(i*tau/32),-18+d]
  stone.block(0,156.85,-18,3.5,.91,1.81,shade,2.73,1.27)
  for(let i=0;i<32;i++){
    const j=i+1
    for(const d of [-.48,.48]){
      stone.quad(point(i,3.16,d),point(j,3.16,d),point(j,2.38,d),point(i,2.38,d),0x873137)
      lights.quad(point(i,3.03,d*1.1),point(j,3.03,d*1.1),point(j,2.57,d*1.1),point(i,2.57,d*1.1),0xff4535)
    }
    for(const r of [3.16,2.38])stone.quad(point(i,r,-.48),point(j,r,-.48),point(j,r,.48),point(i,r,.48),shade)
  }
}

// The short driveway ends at a shared wall node. Recess the entire loading
// bay, including its two returns. The upper banking hall bridges the opening.
const plan:Point[]=[[-7.46,.15],[7.46,.15],[7.46,-1.39],[18.42,-1.39],[20.35,-2.42],
  [23.49,-1.39],[26.81,-2.16],[27.5,-4.73],[28.34,-28.9],[28.36,-40.12],
  [-28.7,-42.48],[-29,-36.28],[-24.7,-36.28],[-24.7,-29.46],[-29.16,-29.46],
  [-29.3,-7.3],[-28.3,-3.11],[-25,-1.56],[-21,-1.77],[-19.75,-2.55],[-18,-1.39],[-7.46,-1.39]]

function hall({stone,glass,lights,trim,detail,colliders}:Work){
  cap(stone,plan,21.8,metal)
  for(let i=1;i<plan.length;i++){
    const {point,face,n,solid}=wall(plan[i],plan[(i+1)%plan.length])
    const panel=i===2||i===20,loading=i>=11&&i<=13
    solid(colliders,0,21.8)
    face(stone,0,n,-.14,4.86,0,loading?shade:0xc4c0b6)
    if(loading){
      for(let j=0;j<17;j++)face(detail,0,n,.08+.32*j,.12+.32*j,.048,metal)
      face(stone,0,n,4.86,21.8,0,shade)
      if(i===12){
        const a=plan[11],b=plan[14]
        const opening=wall(a,b)
        opening.solid(colliders,5.6,16.2)
        opening.face(stone,0,opening.n,5.6,21.8,0,granite)
        for(const y of [7.5,11.9,16.3])opening.face(glass,0,opening.n,y,y+2.7,.044,0x475e68)
        for(const y of [5.6,21.8])stone.quad([a[0],y,a[1]],[b[0],y,b[1]],point(n,y),point(0,y),shade)
      }
      continue
    }
    const rows=panel?6:4
    for(let j=0;j<rows;j++){
      const y=4.86+16.94*j/rows,top=4.86+16.94*(j+1)/rows
      const sill=panel?(j===5?1.07:.086):1.73
      const inset=panel?(j%2?.94:1.81):.12
      const tint=panel?(j<3?0x4c6971:0x8ea9b3):0x526472
      const depth=panel?.234:.115
      face(glass,inset,n-inset,y,top-sill,-depth,tint,.85+.04*j)
      // Solid jambs, sill and head connect the recessed plane to the granite.
      for(const u of [inset,n-inset])stone.quad(point(u,y),point(u,y,-depth),point(u,top-sill,-depth),point(u,top-sill),shade)
      for(const h of [y,top-sill])stone.quad(point(inset,h),point(n-inset,h),point(n-inset,h,-depth),point(inset,h,-depth),granite)
      face(stone,0,inset,y,top-sill,0,granite)
      face(stone,n-inset,n,y,top-sill,0,granite)
      face(stone,0,n,top-sill,top,0,sill<.1?metal:granite)
      const count=Math.max(1,Math.round(n/1.77))
      for(let k=1;k<count;k++){
        const u=k*n/count
        if(u>inset&&u<n-inset)face(trim,u-.035,u+.035,y,top-sill,.034-depth,aluminium)
      }
      if(sill>1)face(trim,0,n,top-.63,top-.49,.04,edge)
      if(j===0&&n>5)face(lights,inset,n-inset,y+.15,y+.28,.043-depth,0xffd193)
    }
    face(lights,0,n,21.57,21.74,.055,white)
    face(lights,.016,.124,4.79,21.67,.074,white)
    if(n>3){
      for(let y=.97;y<4.85;y+=.973)face(detail,0,n,y,y+.021,.019,metal)
      for(let k=1;k<n/1.84;k++)face(detail,k*1.84-.023,k*1.84,.08,4.79,.025,metal)
    }
  }
}

function portal({stone,glass,lights,trim,detail,colliders}:Work){
  const {face,solid}=wall(plan[0],plan[1])
  face(stone,0,14.92,14,24.16,0,granite)
  solid(colliders,14,10.16)
  stone.block(0,22.98,-1.12,14.92,2.36,2.48,granite)
  for(const y of [15.26,19.95,23.24]){
    face(trim,0,14.92,y,y+.19,.026,edge)
  }
  stone.quad([-4.68,14,.15],[4.68,14,.15],[3.81,12.51,-2.09],[-3.81,12.51,-2.09],0x835e52)
  const door=wall([-3.81,-2.09],[3.81,-2.09])
  door.face(glass,0,7.62,-.04,12.51,0,0x2d414c)
  door.solid(colliders,0,12.51)
  for(let i=0;i<7;i++){
    const h=.171*(i+1),z=1.92-i*.51
    stone.block(0,h/2,z,8.5,h,.51,i%2?0xab907c:0xc5a795)
    detail.block(0,h-.024,z+.2551,8.5,.035,.046,edge)
  }
  stone.block(0,.5985,-1.745,7.66,1.197,.7,granite)
  colliders.push({x:x-s*.04,z:z+c*.04,yaw:-yaw,width:8.5,depth:4.27,height:1.197})
  for(const sign of [-1,1]){
    const side=(u:number,v:number):Point=>[u*sign,v]
    const pier=wall(side(4.68,.15),side(7.46,.15))
    pier.face(stone,0,2.78,-.12,14,0,granite)
    const w=sign>0?pier:wall(side(7.46,.15),side(4.68,.15))
    w.solid(colliders,0,14)
    const jamb=wall(side(3.81,-2.09),side(4.68,.15))
    stone.quad(jamb.point(0,0),jamb.point(jamb.n,0),jamb.point(jamb.n,14),jamb.point(0,12.51),0x946b5c)
    const inner=sign>0?jamb:wall(side(4.68,.15),side(3.81,-2.09))
    inner.solid(colliders,0,12.51)
    for(const y of [1.6,5.42,9.25,13.09])w.face(trim,0,2.78,y,y+.132,.025,edge)
    for(let y=1;y<14;y+=1.33)w.face(detail,0,2.78,y,y+.018,.02,shade)
    // Chamfered external sconces and the handrails down the seven risers.
    const u=sign*5.78
    trim.casting(u,.39,[[5.29,.23,.13,.04],[5.58,.74,.47,.09],[7.56,.74,.47,.09],[7.88,.23,.13,.04]],metal)
    lights.block(u,6.58,.64,.45,1.92,.053,0xffdea4)
    detail.pipe([sign*3.79,1.13,1.77],[sign*3.79,2.23,-1.51],.052,.052,edge,8)
    for(const y of [0,1])detail.pipe([sign*3.79,.14+y*1.01,1.77-y*3.28],[sign*3.79,1.13+y*1.1,1.77-y*3.28],.043,.043,aluminium,6,false)
    // Stone plinths flank the stairs. Keep both out of the curb approach.
    const px=sign*9.57
    stone.block(px,.47,.85,2.21,.94,2.39,0xd0ccc2)
    trim.block(px,1.02,.85,2.45,.18,2.53,edge)
    colliders.push({x:x+c*px-s*.85,z:z+s*px+c*.85,yaw:-yaw,width:2.45,depth:2.53,height:3.17})
    // Small seated bronzes with paired front paws, curled ears and a mane.
    const dark=0x312a27
    trim.casting(px,.75,[[1.11,1.78,1.85,.27],[1.41,1.65,1.63,.54],[1.94,1.39,1.45,.55],
      [2.45,1.43,1.27,.54],[2.91,1.13,1.03,.44]],dark)
    for(const dir of [-1,1]){
      const foot=px+dir*.41
      detail.column(foot,1.34,[[1.11,.27],[1.23,.29],[1.39,.17],[2.24,.23]],0x443631,8)
      detail.column(foot,1.05,[[2.6,.17],[3.19,.21],[3.29,.12]],0x292322,8)
    }
    detail.casting(px,1.13,[[2.28,.88,.81,.29],[2.56,1.41,1.29,.49],[3.1,1.23,1.06,.42],[3.26,.64,.52,.24]],dark)
    detail.casting(px,1.65,[[2.41,.59,.4,.15],[2.56,.74,.63,.19],[2.79,.56,.43,.13]],0x52403a)
    for(let k=0;k<10;k++){
      const t=k*Math.PI/9
      detail.column(px+.61*Math.cos(t),1.36,[[2.7+.58*Math.sin(t),.067],
        [2.89+.58*Math.sin(t),.18],[3.05+.58*Math.sin(t),.063]],0x403531,7)
    }
  }
  for(let j=0;j<6;j++){
    const u=j*7.62/5
    door.face(trim,u-.044,u+.044,1.197,12.51,.058,aluminium)
  }
  for(let j=0;j<55;j++)door.face(detail,0,7.62,1.36+j*.201,1.42+j*.201,.068,metal)
  for(const y of [4.39,8.26,12.39]){
    door.face(trim,0,7.62,y,y+.14,.124,aluminium)
    door.face(lights,0,7.62,y,y+.053,.142,0xffe3b2)
  }
}

// Plain location lettering in rectilinear strokes. No logo or copied type.
function nameplate({trim,lights}:Work){
  const words=[
    ['18 98 92 12 18','50 5a'],
    ['00 90 9a 0a 00','23 83','25 45 47 27 25','28 48','61 65 79 88','86 59','72 82'],
    ['30 03','13 43','15 45','23 29','07 18','48 38','09 49',
      '51 91 95 55 51','53 93','55 5a 79','65 89 99','96 77'],
    ['30 02','34 06','25 2a','51 91','45 95','85 8a 6a']
  ]
  words.forEach((glyph,j)=>{
    const point=(p:string):V=>[(j-1.5)*2.22+(parseInt(p[0],16)-4.5)*.178,
      17.41+(5-parseInt(p[1],16))*.184,.267]
    for(const line of glyph){
      const path=line.split(' ').map(point)
      trim.line(path,.098,0xeee6d6,5)
      for(let k=1;k<path.length;k++){
        const [ax,ay]=path[k-1],[bx,by]=path[k]
        const d=Math.hypot(bx-ax,by-ay),u=-(by-ay)*.066/d,v=(bx-ax)*.066/d
        lights.quad([ax-u,ay-v,.375],[bx-u,by-v,.375],[bx+u,by+v,.375],[ax+u,ay+v,.375],0xf0f6ff)
      }
    }
  })
}

// One small mineral grain field on the dressed stone, projected in metres.
function flecks(){
  const size=96,values=new Uint8Array(size*size*4),rand=random(356056416)
  for(let k=0;k<values.length;k+=4){
    const scale=rand()<.061?.66:1
    const v=(218+32*rand())*scale
    values.set([v+rand()*4,v,v-rand()*6,255],k)
  }
  const t=new DataTexture(values,size,size)
  t.wrapS=t.wrapT=RepeatWrapping;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
function project(g:BufferGeometry){
  const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++){
    const horizontal=Math.abs(n.getY(i))>.6
    uv[2*i]=(horizontal||Math.abs(n.getZ(i))>Math.abs(n.getX(i))?p.getX(i):p.getZ(i))*.92
    uv[2*i+1]=(horizontal?p.getZ(i):p.getY(i))*.92
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
}

function forecourt({stone,trim,detail,colliders}:Work){
  // Pale setts crossed by dark stone diamonds, continuous under the plinths.
  stone.quad([-21,0,-1.46],[-21,0,7.62],[21,0,7.62],[21,0,-1.46],0xd2c0ab)
  const stripe=(f:Form,a:Point,b:Point,w:number,col:number)=>{
    const {n,point}=wall(a,b)
    f.quad(point(0,.008,-w),point(0,.008,w),point(n,.008,w),point(n,.008,-w),col)
  }
  for(const v of [3.01,7.25])stripe(trim,[-21,v],[21,v],.106,0x52494a)
  for(let i=-5;i<5;i++){
    const u=i*4.2
    for(const d of [-1,1])stripe(trim,[u,5.13],[u+2.1,5.13+1.96*d],.093,0x655952)
    for(const d of [-1,1])stripe(trim,[u+2.1,5.13+1.96*d],[u+4.2,5.13],.093,0x655952)
  }
  for(const sign of [-1,1]){
    const u=15.18*sign,v=1.38
    stone.casting(u,v,[[0,5.53,2.84,.72],[.12,5.68,2.92,.69],[.61,5.41,2.66,.61],[.75,5.72,2.91,.74]],0x997f69)
    trim.casting(u,v,[[.75,5.3,2.47,.6],[.97,5.1,2.31,.63]],0x465336)
    trim.pipe([u,.84,v],[u+.1,4.48,v+.1],.19,.081,0x503b2e,8)
    const rand=random(sign+60)
    for(let i=0;i<4;i++){
      const base=2.04+i*.76,r=1.09-i*.148,x=u+(i%2?.14:-.11)
      trim.pipe([x,base-.3,v],[x,base+.07,v],.61*r,r,0x28422e,11,true,.27)
      trim.pipe([x,base+.07,v],[x,base+.49,v],r,.34*r,0x476040,11,true,.27)
      for(let j=0;j<12;j++){
        const a=tau*j/12+.32*rand(),k=r*(.71+.25*rand())
        const xx=x+Math.cos(a)*k,zz=v+Math.sin(a)*k,b=base+.23*(rand()-.5)
        const t=.22+rand()*.13
        detail.pipe([xx,b-t*.56,zz],[xx,b+.09,zz],.19*r,t,0x263c2b,7,false,.24)
        detail.pipe([xx,b+.09,zz],[xx,b+t*1.11,zz],t,.088,rand()>.45?0x456739:0x3a5035,7,true,.24)
        for(let h=0;h<3;h++){
          const angle=a+(rand()-.5)*1.8
          const dx=Math.cos(angle),dz=Math.sin(angle),r=t*(.86+.34*rand())
          const p:V=[xx+r*dx,b+.074,zz+r*dz]
          const q:V=[xx+(r+.11)*dx,b+.12,zz+(r+.11)*dz]
          detail.quad([p[0]-.036*dz,p[1],p[2]+.036*dx],q,[p[0]+.036*dz,p[1],p[2]-.036*dx],
            [p[0]-.09*dx,p[1]-.072,p[2]-.09*dz],rand()>.55?0x526c47:0x3e6032)
        }
      }
    }
    for(let k=0;k<22;k++){
      const xx=u-2.2+4.4*rand(),zz=v+.32+.63*rand()
      detail.pipe([xx,.98,zz],[xx,1.09+.14*rand(),zz],.12,.06,rand()>.31?0xac5549:0xe7a358,5,true)
    }
    colliders.push({x:x+c*u-s*v,z:z+s*u+c*v,yaw:-yaw,width:5.6,depth:2.84,height:1})
    colliders.push({x:x+c*u-s*v,z:z+s*u+c*v,yaw:-yaw,width:.41,depth:.41,height:4.4})
  }
}

export function createBocMacau(data:Scenery){
  const root=new Group(),mid=new Group(),near=new Group()
  const claimed=new Set<number>(),colliders:Obstacle[]=[]
  const meshes:Mesh[]=[],materials:(MeshBasicMaterial|MeshStandardMaterial)[]=[]
  let glass:MeshStandardMaterial|undefined,stone:MeshStandardMaterial|undefined,lights:Mesh|undefined
  let released=false,grain:DataTexture|undefined
  root.name='中國銀行大廈 · Banco da China'
  root.position.set(x,0,z);root.rotation.y=-yaw
  if(verified(data.buildings,tower)&&verified(data.buildings,podium)){
    claimed.add(tower);claimed.add(podium)
    const work:Work={stone:new Form(),glass:new Form(),lights:new Form(),trim:new Form(),detail:new Form(),colliders}
    shaft(work);lantern(work);hall(work);portal(work);nameplate(work);forecourt(work)
    const common={vertexColors:true,side:DoubleSide}
    glass=new MeshStandardMaterial({...common,metalness:.53,roughness:.22})
    grain=flecks()
    stone=new MeshStandardMaterial({...common,metalness:.12,roughness:.58,map:grain,bumpMap:grain,bumpScale:.009})
    const light=new MeshBasicMaterial(common)
    materials.push(stone,glass,light)
    function add(group:Group,form:Form,material:MeshStandardMaterial|MeshBasicMaterial,label:string){
      const mesh=new Mesh(form.geometry(),material)
      if(material===stone)project(mesh.geometry)
      mesh.name=label;mesh.castShadow=material!==light&&group!==mid
      mesh.receiveShadow=material!==light
      meshes.push(mesh);group.add(mesh)
      return mesh
    }
    add(root,work.stone,stone,'粉紅花崗石與八角冠')
    add(root,work.glass,glass,'銀行大堂與銀色反光玻璃')
    lights=add(root,work.lights,light,'轉角燈帶')
    add(mid,work.trim,stone,'石楣、銀框及字銘')
    add(near,work.detail,stone,'門廊、銅獅與石階')
    root.add(mid,near)
    mid.visible=near.visible=false
  }
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!glass||!stone||!lights)return
      const distance=Math.hypot(camera.x-x,camera.z-z)
      mid.visible=distance<(mid.visible?477:440)
      near.visible=distance<(near.visible?181:160)
      lights.visible=night>.016
      glass.roughness=.224-.109*wet
      glass.envMapIntensity=1.3-.57*night
      glass.emissive.setHex(0x8eadc0);glass.emissiveIntensity=.024+.039*night
      stone.roughness=.58-.22*wet
      stone.emissive.setHex(0xffc7a6);stone.emissiveIntensity=.032*night
      ;(lights.material as MeshBasicMaterial).color.setScalar(.32+night*2.36)
    },
    dispose(){
      if(released)return
      released=true
      for(const m of meshes)m.geometry.dispose()
      for(const m of materials)m.dispose()
      grain?.dispose()
      meshes.length=0;materials.length=0;colliders.length=0
      mid.clear();near.clear();root.removeFromParent();root.clear()
    },
  })
}
