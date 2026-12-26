import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three'
import type {Building} from '../world/types.ts'
import {edge,layer,locate} from './sightline-kit.ts'
import type {Batch,Edge,Library} from './sightline-kit.ts'

const limestone=[0x968c81,0x958b82,0x90877e,0x9e9389,0x9b9187,0x948c82]
const steel=0x9ba2a0,granite=0x746e68,glass=0x314347

/** Only the public name is typeset. The source photograph, official seal and art are excluded. */
function engravedName(group:Group){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=640
  const c=canvas.getContext('2d')
  if(!c)return
  c.font='bold 48px "PingFang TC","Noto Sans CJK TC",sans-serif'
  c.fillStyle='#321414'
  for(const [i,ch] of [...'澳門回歸賀禮陳列館'].entries()){
    c.fillStyle='#28171b';c.fillText(ch,41,70+i*63)
    c.fillStyle='#c72c49';c.fillText(ch,38,67+i*63)
  }
  c.fillStyle='#b2ada0';c.fillRect(138,258,551,114)
  c.fillStyle='#272521';c.font='23px sans-serif'
  c.fillText('Museu das Ofertas sobre a',153,290)
  c.fillText('Transferência de Soberania de Macau',153,320)
  c.font='bold 23px sans-serif';c.fillText('Handover Gifts Museum of Macao',153,356)
  const tex=new CanvasTexture(canvas)
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=2
  const mat=new MeshStandardMaterial({map:tex,alphaTest:.45,roughness:.66})
  const sign=new Mesh(new PlaneGeometry(5.2,4.16),mat)
  sign.name='museum:engraving'
  sign.rotation.y=-Math.PI/2;sign.position.set(161.694,2.155,-6.66)
  group.add(sign)
}

// The incised wave bands seen at the entrance belong to the apron, not the roadway.
function mosaic(b:Batch){
  const x0=158.81,x1=165.12,z0=-26.1,z1=8.33
  b.box((x0+x1)/2,.004,(z0+z1)/2,x1-x0,.049,z1-z0,0xc2b9a3)
  const positions:number[]=[]
  for(let j=0;j<3;j++)for(let k=0;k<150;k++){
    const z=z0+k*(z1-z0)/150,next=z0+(k+1)*(z1-z0)/150
    const start=x0+.79+j*1.99,a=start+Math.cos(z*1.46)*.485,c=start+Math.cos(next*1.46)*.485
    const y=.037
    positions.push(a,y,z,c,y,next,c+.245,y,next,a,y,z,c+.245,y,next,a+.245,y,z)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));geo.computeVertexNormals()
  const waves=new Mesh(geo,b.lib.material('museum','masonry',0x444443))
  waves.name='museum:calçada';waves.receiveShadow=true;b.group.add(waves)
}

function bridge(b:Batch,d:Batch){
  // Two fountain basins leave the mapped 5.67 m bridge clear on the route to the plaza.
  for(const [z0,z1,x] of [[-75.06,-3.8,155.11],[1.88,77.15,155.5]]){
    const axis=edge([x,z0],[x+.32,z1]),mid=axis.l/2
    b.panel(axis,mid,.021,0,axis.l,.022,6.16,0x3c6669,'window')
    for(const offset of [-3.14,3.14])b.panel(axis,mid,.05,offset,axis.l,.18,.19,0xa69e8c)
    const z=z0>0?z0:z1
    b.box(155.42,.074,z,6.45,.16,.2,0x958f7f)
    for(const h of [.43,.82])b.box(155.39,h,z,6.38,.048,.052,steel,'alloy')
    for(let j=0;j<6;j++)b.box(152.3+j*1.24,.45,z,.062,.81,.062,steel,'alloy')
    b.lib.colliders.push({x:155.4,z,yaw:0,width:6.45,depth:.18,height:.85})
    for(let j=0;j<5;j++){
      const fz=z+(z0>0?1:-1)*(j*13.7+5.4)
      // Low hardware only. Water jets are not static building elements.
      for(let k=0;k<12;k++)d.box(155.5+Math.cos(k*Math.PI/6)*.78,.068,fz+Math.sin(k*Math.PI/6)*.78,.093,.085,.11,0x6c7973,'alloy')
    }
  }
  b.box(155.46,.015,-.96,6.48,.044,5.52,0xc9c1aa)
}

function doorway(b:Batch,d:Batch){
  const e=edge([165.46,-23.4],[165.55,-4.0])
  b.panel(e,e.l/2,2.68,-.1,e.l,3.88,.22,glass,'window')
  b.panel(e,e.l/2,.58,-.62,e.l,1.16,1.32,0x746e62)
  for(let i=0;i<=10;i++){
    const t=e.l*i/10
    b.panel(e,t,2.79,.07,.13,3.8,.21,0x555d5d,'alloy')
    if(i<10)d.panel(e,t+.96,2.67,.04,1.79,.041,.038,0xc5b894,'alloy')
  }
  b.panel(e,e.l/2,4.48,.11,e.l,.25,.28,steel,'alloy')
  for(let i=0;i<8;i++){
    const h=(i+1)*.145
    const x=162.13+i*.455
    b.box(x,h/2,-14.04,.465,h,9.67,0x736c61)
    b.lib.colliders.push({x,z:-14.04,width:.455,depth:9.67,height:h,yaw:0})
    d.box(161.917+i*.455,h+.002,-14.04,.055,.018,9.65,0xb8aa79,'alloy')
  }
  for(const z of [-18.87,-12.85,-9.27]){
    d.beam([161.86,.955,z],[165.51,2.12,z],.062,steel)
    for(let i=0;i<=3;i++)d.box(161.96+i*1.14,.55+i*.36,z,.054,.91,.052,steel,'alloy')
  }
  // Name wall stands to the right of the steps, leaving the mapped passage clear.
  b.box(162.97,2.12,-6.66,2.51,4.24,5.23,0x5e5651)
  for(let i=0;i<7;i++)d.box(161.72,i*.6+.31,-6.66,.042,.576,5.23,limestone[(i+1)%6])
  b.lib.colliders.push({x:162.97,z:-6.66,width:2.54,depth:5.23,yaw:0,height:4.24})
  b.wall(e,e.l/2,-.08,e.l,.28,4.6)
  engravedName(d.group)
}

function skin(b:Batch,d:Batch,front:Edge){
  const at=(z:number)=>(z-front.z)/front.v
  const south=front.z+front.l*front.v
  for(const [start,end] of [[front.z,-24],[1.56,south]]){
    const a=at(start),length=at(end)-a
    // Real stone returns and a projecting edge over the ground-floor glazing.
    b.panel(front,a+length/2,10.49,.71,length,11.84,1.22,0x665f59)
    const columns=Math.ceil(length/1.72),pitch=length/columns
    for(let i=0;i<columns;i++){
      const s=a+pitch*(i+.5)
      b.panel(front,s,10.48,1.335,pitch-.023,11.77,.082,limestone[(i*7+Math.floor(s/9))%6])
    }
    for(let j=1;j<14;j++)d.panel(front,a+length/2,4.6+j*.84,1.383,length,.021,.014,0x635e57)
    const count=Math.max(2,Math.round(length/9.2))
    for(let j=0;j<=count;j++){
      const s=a+(j===0?.28:j===count?length-.28:length*j/count)
      b.panel(front,s,17.8,.7,.61,3.16,1.67,0xa29989)
      if(j>0&&j<count)d.panel(front,s,10.56,1.39,.047,11.6,.019,0x57514f)
    }
  }
  // Two stacked rows of sun-breakers. The hallway and the overhanging ceiling are behind them.
  const mid=at(-11.22),wide=25.56
  b.panel(front,mid,10.54,-.05,wide,12.02,.26,0x28383d,'window')
  for(let j=0;j<=13;j++){
    const s=mid-wide/2+j*wide/13
    b.panel(front,s,10.49,.23,.159,11.98,.42,0xabaea5,'alloy')
    d.panel(front,s,10.49,1.445,.108,12.04,.16,0x696b62,'alloy')
  }
  for(const y of [4.66,10.52,16.39]){
    b.panel(front,mid,y,.78,wide,.18,1.69,0x5c5e58,'alloy')
    b.panel(front,mid,y+.12,1.624,wide,.076,.09,0xb4bbb9,'alloy')
  }
  for(const y0 of [4.9,10.77])for(let i=0;i<25;i++){
    const y=y0+i*.223
    b.panel(front,mid,y,1.55,wide,.093,.281,(i%6===0?0x8c8f83:0x79776d),'alloy')
    if(i%2===0)d.panel(front,mid,y+.043,1.698,wide,.024,.019,0xb5b7ad,'alloy')
  }
  for(const end of [mid-wide/2,mid+wide/2])b.panel(front,end,10.51,.74,.16,11.89,1.69,0x767b73,'alloy')
  for(let i=0;i<=56;i++){
    const a=front.l*i/56
    b.panel(front,a,18.04,.14,.157,3.09,.32,0xb7b8ad,'alloy')
  }
  b.panel(front,front.l/2,16.72,.11,front.l,.108,.44,steel,'alloy')
  b.panel(front,front.l/2,19.49,.7,front.l+.61,.35,3.9,0x696f70,'alloy')
  b.panel(front,front.l/2,20.01,2.78,front.l+.97,.74,.225,0xbfc2bc,'alloy')
  for(let i=0;i<35;i++)d.panel(front,front.l*(i+.5)/35,19.29,1.8,.19,.064,.18,0xffe3b2,'lit')
}

export function museum(parent:Group,lib:Library,building:Building){
  const group=layer(parent,'museum'),b=lib.batch(group,'museum'),detail=lib.batch(group,'museum',[165,-5,118])
  const points=building.points,h=building.height??20.8
  const front=edge(points[0],points.at(-1)!),rear=edge(points[1],points[3])
  const limits=[points[0][1],points.at(-1)![1]]
  b.polygon(points,4.49,4.76,0x776e63)
  b.polygon(points,4.76,16.53,0x8b827a)
  b.polygon(points,16.53,h-.75,glass,'window')
  b.polygon(points,h-.75,h,0xb9bcb6,'alloy')
  b.wall(front,front.l/2,-12.9,front.l,27.9,h-4.49,4.49)
  for(const [start,end] of [[limits[0],-4],[1.55,limits[1]]]){
    const len=end-start,mid=(start+end)/2-front.z
    const x=locate(front,mid,-.61)[0]
    const rearX=locate(rear,mid,2.62)[0]
    b.panel(front,mid,2.25,-(.61+(rearX-x)/2),len,4.5,rearX-x,0x333333,'reveal')
    b.wall(front,mid,-(.61+(rearX-x)/2),len,rearX-x,4.52)
    const n=Math.ceil(len/6.67)
    for(let i=0;i<n;i++){
      const a=start-front.z+(i+.5)*len/n
      if(a+front.z< -24||a+front.z>1){
        b.panel(front,a,2.29,-.56,len/n-.1,4.42,.126,glass,'window')
        b.panel(front,a,2.29,-.432,.139,4.42,.19,0x515859,'alloy')
      }
      b.panel(rear,a,2.29,2.48,len/n-.06,4.43,.285,0x303e3e,'window')
      if(i%2===0){
        b.panel(rear,a,2.26,1.58,2.41,4.52,2.28,0x8c837a)
        b.wall(rear,a,1.58,2.41,2.28,4.52)
      }
    }
  }
  for(let i=0;i<14;i++){
    const a=(i+.5)*front.l/14
    if(a+front.z> -25 && a+front.z<3)continue
    b.panel(front,a,2.25,-.15,1.21,4.5,1.1,0x8d857a)
    b.wall(front,a,-.15,1.21,1.1,4.5)
  }
  for(let i=0;i<15;i++){
    const a=(i+.5)*rear.l/15
    b.panel(rear,a,17.86,-.13,.62,2.9,1.12,0xa39c91)
    b.panel(rear,a,10.61,-.092,.055,12.1,.29,0x625c57)
  }
  for(let i=1;i<14;i++)detail.panel(rear,rear.l/2,4.66+i*.84,-.155,rear.l,.024,.031,granite)
  b.panel(rear,rear.l/2,19.98,-.64,rear.l+.48,.55,1.59,0xc0c1b9,'alloy')
  for(const z of limits){
    b.box(178.46,2.26,z+(z<0?3:-3),17.41,4.45,5.94,granite)
    b.box(178.36,19.99,z,28.71,.58,.31,0xc1c2b9,'alloy')
  }
  skin(b,detail,front)
  doorway(b,detail)
  bridge(b,detail)
  mosaic(b)
}
