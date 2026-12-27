/** 科學館前地。Road and park anchor data © OpenStreetMap contributors, ODbL.
 * Compare design/roma/science-square.md for photo observations and estimated detail. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three'
import type {District,Point,Road} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random,tau,type V} from './furnish-form.ts'

const x=300.42,z=446.42,granite=0xb9b5ac
const anchor:Point[]=[[289.95,436.7],[293.28,439.88],[307.07,439.76],[309.71,436.08]]
const orbit=(r:number,a:number,y:number):V=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r]
function arc(f:Form,ri:number,ro:number,h:number,a:number,b:number,c:number){
  f.quad(orbit(ro,a,h),orbit(ri,a,h),orbit(ri,b,h),orbit(ro,b,h),c)
}
function edge(f:Form,start:number,span:number,r:number,side:number,steps:number){
  // No clipping at segment joins. Keep the lane stripe on the asphalt and
  // the granite shoulder beyond the tire tracks, including at the two seams.
  for(let i=0;i<steps;i++){
    const a=start+span*i/steps,b=start+span*(i+1)/steps
    const inside=r-side*.206,top=r-side*.037
    arc(f,inside,top,.093,a,b,i%3===0?0xafa79a:0xc6c0b3)
    f.quad(orbit(r,a,.041),orbit(top,a,.093),orbit(top,b,.093),orbit(r,b,.041),granite)
    f.quad(orbit(r,a,-.038),orbit(r,a,.041),orbit(r,b,.041),orbit(r,b,-.038),0x908c84)
    f.quad(orbit(inside,a,-.028),orbit(inside,a,.093),orbit(inside,b,.093),orbit(inside,b,-.028),0x8e8b83)
    arc(f,r+side*.183,r+side*.293,.004,a,b,0xf6c344)
  }
}
function splay(f:Form,data:Float32Array,start:number,end:number){
  // Follow the outer edge of the actual WASM strip. An independent segment
  // cut on the inner side would carry a kerb diagonally across moving traffic.
  const at=(i:number,w:number,h:number):V=>{
    const j=i*7,dx=data[j]-data[j+3],dz=data[j+2]-data[j+5],d=Math.hypot(dx,dz)
    return [data[j]+w*dx/d,h,data[j+2]+w*dz/d]
  }
  for(let i=start;i<end;i++){
    const strip=(l:number,r:number,h:number,k:number,c:number)=>
      f.quad(at(i,l,h),at(i,r,k),at(i+1,r,k),at(i+1,l,h),c)
    strip(.032,.218,.093,.093,i%2?granite:0xc6c2b7)
    strip(0,.032,.046,.093,granite)
    strip(0,0,-.021,.046,0x888581)
    strip(.218,.218,.093,-.021,0x8e897f)
    strip(-.23,-.12,.004,.004,0xf6c344)
  }
}
function marking(f:Form){
  edge(f,0,tau,15.265,1,156)
  // The eastern and western splays merge into the two approach legs.
  edge(f,-.953,Math.PI+1.878,22.296,-1,169)
  const dash=tau/22
  for(let i=0;i<22;i++){
    for(let j=0;j<4;j++){
      const a=(i+.105+j*.116)*dash
      arc(f,18.693,18.846,.004,a,a+.116*dash,0xe9e8df)
    }
  }
}
// The inset at the north of the surveyed garden is a stone forecourt.
// Each short course meets the actual arc without widening the pavement
// beyond the inner kerb. A recessed row of ground washers faces the wall.
function apron(f:Form){
  for(let j=1;j<anchor.length;j++){
    const [a,b]=anchor[j-1],[c,d]=anchor[j]
    const count=Math.ceil((c-a)/.91)
    const p=(i:number,v:number,h:number):V=>{
      const t=i/count,u=a+(c-a)*t
      const rim=z-Math.sqrt(15.071**2-(u-x)**2)
      return [u,h,rim+(b+(d-b)*t-rim)*v]
    }
    for(let i=0;i<count;i++){
      f.quad(p(i,0,.051),p(i+1,0,.051),p(i+1,1,.051),p(i,1,.051),0x564943)
      for(let k=0;k<8;k++){
        const u=(k+.018)/8,v=(k+.985)/8
        f.quad(p(i+.009,u,.063),p(i+.991,u,.063),p(i+.991,v,.063),p(i+.009,v,.063),
          [0xbfb298,0xb6a990,0xc2b8a4,0xb7aa93][(31*i+7*k)%4])
      }
    }
  }
  for(const dx of [-3.45,-1.15,1.15,3.45]){
    f.column(300.375+dx,438.23,[[.059,.139],[.074,.135],[.082,.1]],0x504841,10)
    f.column(300.375+dx,438.23,[[.083,.09],[.087,.09]],0xffdc9a,10)
  }
}

function wallLights(edge:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>){
  // Store a light level per vertex. The same opaque batch covers unlit kerbs
  // and lane paint. Only the four fixed fittings wash the north-facing stone.
  const m=edge.material,p=edge.geometry.getAttribute('position')
  const uv=new Float32BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)-300.375,v=p.getZ(i)-438.23,h=p.getY(i)
    let e=0
    if(Math.abs(u)<9&&Math.abs(v)<6.3){
      for(const x of [-3.45,-1.15,1.15,3.45]){
        const a=(u-x)**2
        if(a+v*v<.012&&h>.08)e=1
        else if(h>.15&&v>.4&&v<1.7)e+=.49/(1+a+.19*h*h)
        else if(h<.1)e+=.25/(1+.44*a+.24*v*v)
      }
    }
    uv.setXY(i,(Math.round(63*Math.min(1,e))+.5)/64,.5)
  }
  edge.geometry.setAttribute('uv',uv)
  const levels=new Uint8Array(64*4)
  for(let i=0;i<64;i++){
    const n=Math.round(i*255/63)
    levels.set([n,n,n,255],i*4)
  }
  m.emissiveMap=new DataTexture(levels,64,1)
  m.emissiveMap.needsUpdate=true
  m.emissive.setHex(0xffbd78);m.emissiveIntensity=0
  return (night:number,wet:number)=>{
    m.roughness=.68-.31*wet
    m.emissiveIntensity=night*(.83-.18*wet)
  }
}

function sign(f:Form,solids:Obstacle[]){
  const cx=300.375,cz=439.22
  f.block(cx,.093,cz,9.73,.228,1.09,0x928776)
  f.block(cx,.719,cz,9.5,1.116,.9,0x8b8074)
  for(let i=0;i<7;i++){
    const u=cx+(i-3)*1.363
    f.block(u,.736,cz,1.352,1.103,.961,i%2?0xbab1a4:0xb5ae9e)
    f.block(u,1.292,cz,1.36,.052,1.014,0xc9c2b3)
  }
  // Original stone name wall. Only the raised name is inset into the face.
  solids.push({x:cx,z:cz,width:9.73,depth:1.09,height:1.32,yaw:0})
  const m=new MeshStandardMaterial({color:0x302d29,metalness:.62,roughness:.39,alphaTest:.41})
  const group=new Mesh(new PlaneGeometry(7.96,.944),m)
  group.name='澳門科學館 · Centro de Ciência de Macau'
  group.position.set(cx,.752,cz-.491);group.rotation.y=Math.PI
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=128
    const g=canvas.getContext('2d')!
    g.textAlign='center';g.fillStyle='#fff'
    g.font='650 58px system-ui,sans-serif';g.fillText('澳  門  科  學  館',512,53,896)
    g.font='bold 28px system-ui,sans-serif';g.fillText('CENTRO DE CIÊNCIA DE MACAU',512,88)
    g.font='600 22px system-ui,sans-serif';g.fillText('M A C A O   S C I E N C E   C E N T E R',512,117)
    m.map=new CanvasTexture(canvas)
    m.map.colorSpace=SRGBColorSpace;m.map.anisotropy=4
  }
  group.receiveShadow=true
  return group
}

function beds(f:Form){
  const roll=random(289064412)
  const strips:[Point,Point,number,number,number[]][]=[
    [[292.3,441.49],[308.32,441.41],.86,1.14,[0x394421,0x677334,0x475b27]],
    [[293.5,440.28],[307.36,440.19],.59,.76,[0x633530,0x923f39,0x714128]],
    [[289.89,437.4],[293.15,440.49],.82,.57,[0x778841,0xa19638,0x81943e]],
    [[310.03,437.09],[307.75,440.27],.97,.7,[0x672d26,0x944536,0x9e4b35]],
    [[287.51,443.97],[292.13,441.68],.74,1.08,[0x334528,0x697333,0x4c5f29]],
    [[308.69,441.68],[313.14,443.71],.74,1.08,[0x364720,0x667635,0x475629]],
  ]
  for(const [[a,b],[c,d],width,height,palette] of strips){
    const length=Math.hypot(c-a,d-b),nx=(b-d)/length,nz=(c-a)/length
    const q=(t:number,l:number,y:number):V=>[a+(c-a)*t+l*nx,y,b+(d-b)*t+l*nz]
    const count=Math.round(length*3.97)
    for(let i=0;i<count;i++){
      const u=i/count,v=(i+1)/count
      const lo=width*-.51,hi=width*.51,top=height*(.87+.1*roll())
      const leaf=palette[Math.floor(roll()*3)]
      for(const l of [lo,hi]){
        f.quad(q(u,l,-.022),q(u,l,top),q(v,l,top),q(v,l,-.022),leaf,.55+.24*roll())
        const foot=l+Math.sign(l)*.083
        f.quad(q(u,l,.177),q(u,foot,.177),q(v,foot,.177),q(v,l,.177),granite)
        f.quad(q(u,foot,-.021),q(u,foot,.177),q(v,foot,.177),q(v,foot,-.021),0xa19985)
      }
      f.quad(q(u,lo,top-.07),q(u,hi,top-.07),q(v,hi,top-.07),q(v,lo,top-.07),leaf)
      for(let j=0;j<19;j++){
        const t=u+(v-u)*roll(),l=(roll()-.5)*width*1.31,h=top*(.86+roll()*.21)
        const spread=(roll()-.5)*.28
        const p=q(t,l,h-.19),end=q(t+.046/length,l+spread,h+.066)
        const t0=q(t-.052/length,l+spread*.4,h-.048),t1=q(t+.078/length,l+spread*.5,h-.059)
        f.quad(p,t0,end,t1,palette[Math.floor(roll()*3)],.7+.61*roll())
      }
    }
  }
}

export function scienceSquare(d:District,flat:Map<Road,Float32Array>,replaced?:number){
  const road=(id:number,n:number)=>d.roads.find(r=>r.id===id&&r.id!==replaced&&r.junction==='roundabout'&&
    r.width===6.95&&r.layer===0&&r.oneway&&r.points.length===n&&r.points.every(([u,v])=>Math.abs(Math.hypot(u-x,v-z)-18.77)<.072))
  const a=road(183322989,63),b=road(819061620,16)
  const shape=d.parks.find(p=>p.id===289064412)?.points
  if(!a||!b||a.nodes[0]!==b.nodes.at(-1)||b.nodes[0]!==a.nodes.at(-1)||shape?.length!==18||
    !anchor.every(([x,z],i)=>shape[i][0]===x&&shape[i][1]===z))return
  const root=new Group(),obstacles:Obstacle[]=[],f=new Form()
  root.name='科學館前地 · 迴旋處'
  marking(f);apron(f)
  const arms=new Set<Road>()
  for(const [r,strip] of flat){
    const out=r.id===1212555300&&r.nodes[0]===a.nodes.at(-1)&&r.points.length===12
    const into=r.id===1212555302&&r.nodes.at(-1)===a.nodes[0]&&r.points.length===13
    if((out||into)&&r.width===6.95&&r.oneway&&r.id!==replaced){
      splay(f,strip,out?0:5,out?7:12)
      arms.add(r)
    }
  }
  root.add(sign(f,obstacles))
  const edge=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.68}))
  edge.name='花崗岩路緣及標線'
  const plants=new Form()
  beds(plants)
  const hedge=new Mesh(plants.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.91}))
  hedge.name='科學館前地 · 花帶'
  for(const m of [edge,hedge]){m.receiveShadow=true;m.castShadow=true;root.add(m)}
  const weather=wallLights(edge)
  const lamps=[295.3,306.47].map(x=>({x,y:4.37,z:473.81}))
  return {root,obstacles,weather,lamps,owns:(r:Road)=>r===a||r===b,arm:(r:Road)=>arms.has(r)}
}
