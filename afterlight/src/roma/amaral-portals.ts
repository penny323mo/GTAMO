/** Surface entrances around Ferreira do Amaral. Plan survey © OSM contributors.
 * Stair axes come from the underground ways, never from an arbitrary long side. */
import {BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  SRGBColorSpace,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {p4} from './p4.ts'
import {Form,random,reach,tau,type V} from './furnish-form.ts'

const plan:Record<number,Point[]>={
  406141284:[[-793.91,-198.8],[-795.7,-201.94],[-797.28,-204.69],[-789.25,-209.23],
    [-787.67,-206.48],[-785.87,-203.34]],
  406141285:[[-821.72,-201.99],[-819.28,-196.24],[-822.91,-194.66],[-825.98,-193.32],
    [-825.75,-192.36],[-825.94,-191.21],[-826.26,-190.25],[-826.89,-189.24],
    [-831.06,-187.35],[-835.26,-195.46]],
  406141286:[[-906.96,-141.54],[-908.28,-139.49],[-909.57,-137.41],[-905.63,-136.59],
    [-900.98,-135.61],[-900.05,-140.09],[-902.46,-140.6]],
  406141287:[[-938.09,-148.34],[-929.59,-146.42],[-929.56,-143.95],[-929.48,-141.65],
    [-939.1,-143.82]],
  826813152:[[-964.81,-307.17],[-963.63,-306.39],[-962.78,-305.53],[-962.07,-304.14],
    [-961.82,-302.17],[-962.84,-299.32],[-963.79,-297.7],[-964.72,-296.52],
    [-966.15,-295.92],[-967.89,-295.89],[-969.74,-296.64],[-970.69,-297.98],
    [-971.21,-299.83],[-971.11,-301.71],[-970.46,-303.52],[-969.59,-305.11],
    [-968.35,-306.53],[-966.53,-307.34]],
}
const stair:Record<number,[Point,Point,number]>={
  406141284:[[-795.7,-201.94],[-787.67,-206.48],2.89],
  406141286:[[-900.24,-137.78],[-908.28,-139.49],2.08],
  406141287:[[-939.29,-146],[-929.56,-143.95],2.04]
}
type Plaque={points:V[];row:number}
const inox=0xa8b7b9,rail=0xc8d6d6,sill=0x8a8480,shadow=0x263438
function work(){
  return {body:new Form(),panes:new Form(),trim:new Form(),light:new Form(),plant:new Form(),
    post:[] as Plaque[],boxes:[] as Obstacle[]}
}
type Work=ReturnType<typeof work>

function frame(w:Work,[x,z]:Point,[x2,z2]:Point){
  const len=Math.hypot(x2-x,z2-z),u=(x2-x)/len,v=(z2-z)/len
  const point=(a:number,b:number,h:number):V=>[x+a*u-b*v,h,z+a*v+b*u]
  function solid(a:number,b:number,width:number,depth:number,height:number,base=0){
    const [x,,z]=point(a,b,0)
    w.boxes.push({x,z,width,depth,height,base,yaw:-Math.atan2(v,u)})
  }
  function box(f:Form,a:number,b:number,h:number,width:number,depth:number,height:number,color:number){
    const corners=(y:number)=>[point(a-width/2,b-depth/2,y),point(a-width/2,b+depth/2,y),
      point(a+width/2,b+depth/2,y),point(a+width/2,b-depth/2,y)]
    const p=corners(h-height/2),q=corners(h+height/2)
    for(let i=0;i<4;i++)f.quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],color)
    f.quad(q[0],q[1],q[2],q[3],color)
    f.quad(p[3],p[2],p[1],p[0],color,.64)
  }
  function sign(a:number,b:number,h:number,width:number,height:number,row:number){
    box(w.body,a,b,h,.099,width,height,0xa99e8e)
    const edge=(i:number,j:number)=>point(a-.055,b+i*width/2,h+j*height/2)
    w.post.push({points:[edge(-1,-1),edge(1,-1),edge(1,1),edge(-1,1)],row})
  }
  return {point,solid,box,sign,len}
}

function cover(w:Work,id:number){
  const {body,panes,trim,light}=w,[a,b,r]=stair[id]
  const {point:p,solid,box,sign,len}=frame(w,a,b)
  const crown=(d:number,v:number)=>p(d,r*v,3.37-1.96*(d/len)**1.5-.42*v*v)
  const n=7
  for(let j=0;j<n;j++){
    const d=len*j/n,e=len*(j+1)/n
    for(let k=-3;k<3;k++){
      const lo=k/3,hi=(k+1)/3,s=crown(d,lo),t=crown(d,hi),q=crown(e,lo)
      panes.quad(s,t,crown(e,hi),q,k%2?0x82b0ad:0xa2c2bf)
      trim.pipe(s,q,.049,.049,rail,5,false)
      body.pipe(s,t,.069,.069,inox,6,false)
      if(j===n-1)body.pipe(q,crown(e,hi),.076,.076,inox,6,false)
    }
    for(const s of [-1,1]){
      const edge=(d:number)=>p(d,s*r,.42)
      const head=crown(d,s)
      body.pipe(edge(d),head,.058,.058,inox,5,false)
      panes.quad(edge(d),edge(e),crown(e,s),head,0x8bb3b5)
      body.pipe(head,crown(e,s),.089,.089,rail,5,false)
    }
  }
  for(const s of [-1,1]){
    const z=s*(r-.09)
    box(body,len/2,z,.21,len,.24,.45,sill)
    solid(len/2,z,len,.23,2.64)
    trim.pipe(p(.135,z,.47),crown(len*.26,s),.102,.102,inox,7)
    light.pipe(p(.36,z*.98,2.76),p(len*.33,z*.98,2.42),.06,.06,0xfff2c0,5)
  }
  box(body,len*.56,0,.027,len*.87,2*r-.31,.053,shadow)
  solid(len*.56,0,len*.86,r*2-.33,1.09)
  for(let i=0;i<5;i++)box(trim,len*.11+.243*i,0,.076-i*.009,.21,2*r-.45,.065,i%2?0x918c7f:0x7e796d)
  for(const z of [0,r-.34,-r+.34]){
    trim.pipe(p(.36,z,.18),p(.36,z,1.05),.052,.052,rail,8)
    body.line([p(.24,z,1.01),p(.56,z,1.15),p(1.12,z,1.11),p(3.43,z,.09)],.073,shadow,7)
    trim.pipe(p(.77,z,.27),p(1.14,z,.93),.071,.071,rail)
  }
  box(body,len-.04,0,.74,.13,2*r,1.49,0x5f7978)
  sign(.12,0,2.58,r*1.49,.45,id===406141284?0:1)
}

// P2 is the recessed doorway in the planted bank east of the bridge.
function passage(w:Work){
  const {body,light,trim,plant}=w,rng=random(217)
  const {point:p,box,solid,sign,len}=frame(w,[-822.91,-194.66],[-825.5,-200.37])
  const hi=3.19,left=-9.48,right=3.33
  const rim=(t:number)=>[len*t,left,right]
  for(let j=0;j<10;j++){
    const [x,lo,up]=rim(j/10),[xx,low,top]=rim((j+1)/10)
    for(const [v,u] of [[lo,low],[up,top]]){
      body.quad(p(x,v,-.03),p(xx,u,-.03),p(xx,u,hi),p(x,v,hi),0x85827c)
      trim.pipe(p(x,v,.06),p(x,v,hi),.022,.022,shadow,4,false)
      body.pipe(p(x,v,hi),p(xx,u,hi),.084,.084,rail,5,false)
    }
    body.quad(p(x,lo,hi),p(x,up,hi),p(xx,top,hi),p(xx,low,hi),0x3e542a)
    if(j===9)body.quad(p(xx,low,0),p(xx,top,0),p(xx,top,hi),p(xx,low,hi),0x858b84)
    for(let i=0;i<24;i++){
      const v=lo+.32+rng()*(up-lo-.64),q=p(x+.31,v,hi)
      for(let k=0;k<5;k++){
        const az=(i+k)*2.39996,h=.19+rng()*.44
        plant.quad(q,reach(q,.28,az-.29,h*.49),reach(q,.43,az,h),reach(q,.21,az+.46,h*.61),
          k%3?0x708337:0x9eac4e,.78+rng()*.45)
      }
    }
  }
  solid(len/2,(left+right)/2,len,right-left,hi)
  const [,from,to]=rim(0)
  box(body,.69,0,1.22,.11,2.86,2.52,shadow)
  for(const s of [-1,1]){
    const edge=s>0?to:from
    const n=Math.ceil((Math.abs(edge)-1.28)/.88),pitch=(edge-1.28*s)/n
    for(let j=0;j<n;j++)box(trim,.023,1.28*s+pitch*(j+.5),hi/2,.12,Math.abs(pitch)-.009,hi,0xb8bab4)
    box(body,.32,s*1.28,1.2,.67,.06,2.4,0x6f7b7c)
    trim.pipe(p(.025,edge,.05),p(.025,edge,hi),.038,.038,rail)
    trim.pipe(p(-1.09,s*1.94,hi-.1),p(.01,s*1.94,hi-.1),.051,.051,rail)
  }
  box(body,.36,0,(hi+2.4)*.5,.79,2.63,hi-2.4,0xbdbbb3)
  box(w.panes,-.51,0,hi-.112,1.38,4.69,.072,0x789794)
  box(light,.29,0,2.39,.42,2.12,.03,0xffebc9)
  sign(-.072,0,2.64,3.19,.421,2)
  box(body,-.09,-6.19,1.56,.28,1.12,3.14,0x554d43)
  box(trim,-.262,-6.19,1.8,.086,1.086,2.61,0xe5e6d8)
  sign(-.351,-6.19,2.5,1.03,.201,2)
  box(trim,-.316,-6.19,1.64,.12,.86,.91,0x5e9171)
}

function boards(post:Plaque[]){
  if(typeof document==='undefined'||!post.length)return
  const c=document.createElement('canvas')
  c.width=1024;c.height=512
  const ctx=c.getContext('2d')
  if(!ctx)return
  const names=['行人隧道   PASSAGEM SUBTERRÂNEA','行人隧道   PASSAGEM SUBTERRÂNEA',
    'P2   亞馬喇前地    FERREIRA DO AMARAL']
  for(let i=0;i<3;i++){
    ctx.fillStyle=i<2?'#f6faf0':'#aa2c28';ctx.fillRect(0,i*128,1024,128)
    ctx.fillStyle=i<2?'#11344d':'#fffbeb'
    ctx.textAlign='center';ctx.font='bold 60px system-ui, sans-serif'
    ctx.fillText(names[i],512,i*128+86,983)
  }
  // The P4 plaque has two distinct green strips behind the glass. The
  // parking identifier points down the passage, not toward an on-road bay.
  ctx.fillStyle='#306755';ctx.fillRect(0,384,1024,128)
  ctx.fillStyle='#22463e';ctx.fillRect(222,448,802,64)
  ctx.fillStyle='#f2f7ed';ctx.font='55px system-ui, sans-serif'
  ctx.fillText('P4 ↘',111,470,197)
  const rows=['行人隧道入口','ENTRADA DO TÚNEL PEDONAL','亞馬喇前地停車場','Auto-Silo Praça de Ferreira do Amaral']
  for(let i=0;i<4;i++){
    ctx.font=(i%2?21:35)+'px system-ui, sans-serif'
    ctx.fillText(rows[i],623,[418,442,481,505][i],767)
  }
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[]
  for(const {points,row} of post){
    const k=xyz.length/3
    for(const p of points)xyz.push(...p)
    const low=1-(row+1)*.25,high=low+.25
    uv.push(0,low,1,low,1,high,0,high)
    idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  const g=new BufferGeometry(),map=new CanvasTexture(c)
  map.colorSpace=SRGBColorSpace
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return new Mesh(g,new MeshStandardMaterial({map,roughness:.55}))
}

export function createAmaralPortals(data:Scenery){
  const root=new Group(),mid=new Group(),near=new Group(),w=work()
  const claimed=new Set<number>(),meshes:Mesh<BufferGeometry,MeshStandardMaterial>[]=[]
  root.name='橋頭行人隧道 · Passagens inferiores'
  for(const [key,p] of Object.entries(plan)){
    const id=+key,rows=data.buildings.filter(b=>b.id===id)
    if(!rows.length||!rows.every(b=>b.height===null&&b.kind===(stair[id]?'roof':'yes')&&b.base===0&&
      b.points.length===p.length&&b.points.every(([x,z],j)=>x===p[j][0]&&z===p[j][1])))continue
    claimed.add(id)
    if(stair[id])cover(w,id)
    else if(id===826813152)p4(w,frame(w,p[4],[-963.67,-303.04]),p)
    else passage(w)
  }
  function add(parent:Group,f:Form,name:string,roughness:number,metalness:number,alpha=1){
    if(f.empty)return
    const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness,
      transparent:alpha<1,opacity:alpha,depthWrite:alpha===1})
    const m=new Mesh(f.geometry(),mat)
    m.name=name;m.castShadow=alpha===1;m.receiveShadow=true
    m.userData.dry=roughness
    parent.add(m);meshes.push(m)
    return m
  }
  add(root,w.body,'石壆與鉸接鋼架',.56,.33)
  add(mid,w.panes,'鋼化玻璃',.146,.22,.49)
  add(mid,w.trim,'入口與扶手',.33,.48)
  add(near,w.plant,'綠化上蓋',.85,0)
  const lights=add(mid,w.light,'通道燈',.32,.076)
  const signs=boards(w.post)
  if(signs){near.add(signs);meshes.push(signs)}
  if(claimed.size)root.add(mid,near)
  let released=false
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders:w.boxes,
    update(camera:Vector3,night:number,wet:number){
      if(released)return
      const r=Math.hypot(camera.x+890,camera.z+227)
      near.visible=r<(near.visible?302:285);mid.visible=r<(mid.visible?503:462)
      for(const m of meshes)if(m.userData.dry)m.material.roughness=m.userData.dry*(1-.47*wet)
      if(lights){
        lights.material.emissive.setHex(0xffd5a9)
        lights.material.emissiveIntensity=.13+night*2.33
      }
    },
    dispose(){
      if(released)return
      released=true
      for(const m of meshes){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}
      w.boxes.length=meshes.length=0
      root.removeFromParent();near.clear();mid.clear();root.clear()
    }
  })
}
