import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three'
import {Form,add,mul,random,reach,sub,tau} from './furnish-form.ts'
import type {V} from './furnish-form.ts'

const leaves=[0x254b30,0x315732,0x36542c,0x395524,0x31562f,0x496a34,0x2f5135]
const tips=[0x5d7935,0x4a662a,0x587337,0x688640,0x597439,0x506e35]
const bark=[0x5b4c3d,0x65594a,0x625747,0x534739,0x716554,0x5a5548]
// Primary and secondary shoots carry tiny leaflet gaps. Every terminal blade has its own raised rib and bent tip.
function blade(f:Form,o:V,az:number,length:number,width:number,lift:number,roll:number,tint:number,shade:number){
  const c=Math.cos(az),s=Math.sin(az),x=o[0],y=o[1],z=o[2]
  const p=(t:number,d:number,h:number):V=>[x+c*t*length-s*d,y+t*lift+h,z+s*t*length+c*d]
  const a=f.vertex(o,tint,shade*.61)
  const l=f.vertex(p(.406,width,.035*length+roll*width),tint,shade*.83)
  const b=f.vertex(p(1,.024*length,-.19*length),tint,shade*1.23)
  const r=f.vertex(p(.445,-width,.024*length-roll*width),tint,shade*.92)
  const m=f.vertex(p(.515,0,.169*length),tint,shade*1.12)
  f.tri(a,l,m);f.tri(l,b,m);f.tri(b,r,m);f.tri(r,a,m)
}

/** Sweep a connected ring through the primary fork, with flare at each union. */
function bole(f:Form,points:V[],radii:number[],radius:number,hex:number,young:boolean){
  const steps=young?8:14
  let prev:number[]=[]
  for(let i=0;i<points.length;i++){
    const ring:number[]=[]
    for(let j=0;j<steps;j++){
      const a=tau*j/steps
      const rib=.083*Math.sin(a*3.03+i*.26)+.066*Math.cos(a*5.002-i*.18)
      const r=radius*radii[i]*(1+rib)
      const tint=.79+.32*Math.sin(a*5.09+i*.25)+.12*Math.cos(a*8.03-.29*i)
      ring.push(f.vertex(reach(points[i],r,a+.024*Math.sin(i*.87),0),hex,tint*(i<1?.69:1)))
    }
    if(i)for(let j=0;j<steps;j++){
      const k=(j+1)%steps
      f.tri(prev[j],ring[k],prev[k]);f.tri(prev[j],ring[j],ring[k])
    }
    prev=ring
  }
}
function fork(f:Form,a:V,b:V,r:number,s:number,hex:number,sides=7){
  const vec=sub(b,a)
  f.pipe(add(a,mul(vec,-.076)),add(b,mul(vec,.061)),r,s,hex,sides,false,.18)
}
function spurs(f:Form,dir:number,x:number,z:number,r:number,rng:()=>number){
  const start:V=[x,0,z]
  for(let i=0;i<8;i++){
    const a=dir+tau*i/8+(rng()-.5)*.36
    const foot=reach(start,r*(2.1+rng()*.72),a,.026)
    const joint=reach(start,r*1.22,a,.117+rng()*.087)
    const flare=reach(start,r*.67,a,.46+rng()*.32)
    fork(f,foot,joint,.021,r*.452,0x4f4537,6)
    fork(f,joint,flare,r*.452,r*.235,bark[i%6],6)
  }
}
function path(p:V[],t:number){
  const i=Math.floor(t),s=t-i
  return add(mul(p[i],1-s),mul(p[i+1],s))
}

export function treeModel(variation:number,young:boolean){
  const trunk=new Form(),twigs=new Form(),inner=new Form(),sprays=new Form(),outer=new Form()
  const rng=random(90481+variation*34919+(young?5487:0))
  const rad=young?.061:.172+rng()*.051
  const lean=(rng()-.5)*(young?.19:.96)
  const spine:V[]=[[0,-.016,0],[lean*.06,.193,.022],[lean*.17,.828,.045],
    [lean*.45,1.558,.036],[lean,2.168,.108],[lean-.085,2.712,.189],
    [lean+.124,3.288,.271],[lean+.203,3.923,.427],[lean+.076,4.674,.611]]
  if(young)for(const p of spine){p[2]*=.38;p[1]*=.91}
  const radii=[1.54,1.17,1.01,.952,.963,.831,.608,.381,.173]
  const wood=bark[variation%6]
  bole(trunk,spine,radii,rad,wood,young)
  if(!young){
    spurs(twigs,rng()*tau,0,0,rad,rng)
    // Non-uniform, broken channels catch the light on the basal trunk.
    for(let i=0;i<14;i++){
      const t=i*tau/14,head=1+rng()*.62,tail=head+1.37+rng()*.71
      const a=reach(path(spine,head),rad*1.012,t,.009)
      const m=reach(path(spine,(head+tail)/2),rad*1.019,t+.057,0)
      const b=reach(path(spine,tail),rad*.966,t-.041,-.005)
      fork(twigs,a,m,.007,.018,bark[(i+3)%6],4)
      fork(twigs,m,b,.017,.004,bark[(i+3)%6],4)
    }
  }
  const startAngle=rng()*tau
  const limbs=young?5:7
  for(let i=0;i<limbs;i++){
    const a=startAngle+i*2.399963+(rng()-.5)*.34
    const leader=i===limbs-1
    const sy=leader?6.64:3.88+i*.344+rng()*.39
    const origin=path(spine,sy)
    const radius=leader?.36:(young?.44+rng()*.3:1.2+rng()*.93)
    const rise=leader?(young?.89:1.54):(young?.43+rng()*.29:.7+rng()*.91)
    const sway=young?.15:.48
    // A shallow asymmetric back reaches towards the wall, with longer limbs hanging over the street.
    const grow=(p:V,r:number,theta:number,lift:number):V=>{
      const q=reach(p,r,theta,lift)
      if(q[2]<-.38)q[2]=-.38+(q[2]+.38)*.4
      return q
    }
    const bend=grow(origin,radius*.53,a+.16,rise*.74)
    const head=grow(bend,radius*.58,a-.09,rise*.31)
    const tone=bark[(i+variation)%6]
    fork(trunk,origin,bend,rad*.587,rad*.381,tone)
    fork(trunk,bend,head,rad*.401,rad*.212,tone)
    for(let j=0;j<3;j++){
      const dir=a+.94*(j-1)+(rng()-.5)*.37
      const pivot=j===0?add(bend,mul(sub(head,bend),.58)):head
      const y=(j===1?.21:.51)+rng()*sway
      const elbow=grow(pivot,(.53+rng()*.43)*(young?.56:1),dir,y*(young?.62:1))
      fork(trunk,pivot,elbow,rad*.245,rad*.105,wood,5)
      const clusters=young?2:j===1?3:2
      for(let k=0;k<clusters;k++){
        const heading=dir+(k-1)*1.597+rng()*.61
        const intensity=young?.69:1
        const center=grow(elbow,(.41+rng()*.48)*intensity,heading,(.16+rng()*.91-.29*k)*intensity)
        fork(trunk,elbow,center,rad*.102,rad*.034,tone,3)
        const exposure=Math.max(.56,Math.min(1.47,.715+(center[1]-(young?2.2:3.35))*.215))*(.9+rng()*.23)
        const tint=leaves[Math.floor(rng()*leaves.length)]
        const size=intensity*(1.041+rng()*.317)
        // The central rosette is retained at all distances. Two exterior tiers add fine silhouettes.
        for(let m=0;m<7;m++){
          const t=heading+m*tau/7+(rng()-.5)*.79
          const s=rise*.16+(rng()-.42)*1.15
          blade(inner,center,t,(.68+rng()*.322)*size,(.265+rng()*.18)*size,s*size,rng()-.5,tint,exposure*.75)
        }
        for(let m=0;m<4;m++){
          const t=heading+m*2.39996+(rng()-.5)*.89
          const tip=grow(center,(.238+rng()*.4)*size,t,(rng()-.39)*.91*size)
          fork(twigs,center,tip,.0095,.0048,tone,3)
          const col=leaves[(m+variation+i)%leaves.length]
          for(let g=0;g<3;g++){
            const u=t+(g-1)*1.73+(rng()-.5)*.58
            blade(sprays,tip,u,(.31+rng()*.346)*size,(.11+rng()*.126)*size,
              (rng()-.44)*size*.68,rng()-.53,col,exposure*(.75+rng()*.41))
          }
          for(let g=0;g<3;g++){
            const u=t+(g-1.02)*.94+(rng()-.5)*.41
            const root=grow(tip,(.052+rng()*.107)*size,u,(rng()-.41)*.097)
            const sunny=rng()<.22+Math.max(0,(center[1]-4.74)*.083)
            const leaf=sunny?tips[(m+g+variation)%tips.length]:leaves[(k+i+g)%leaves.length]
            blade(outer,root,u,.094+rng()*.106,.028+rng()*.033,(rng()-.54)*.29,rng()-.43,leaf,exposure*(.85+rng()*.51))
          }
        }
      }
    }
  }
  const result={trunk:grainUV(trunk),twigs:grainUV(twigs),inner:sprayGeometry(inner),sprays:sprayGeometry(sprays),outer:outer.geometry()}
  // The back of each tree faces a wall. Bend shoots towards open light with a smooth
  // asymptote so the rear of the canopy clears the facade without a sheared-off edge.
  for(const geo of Object.values(result)){
    const p=geo.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i)
      if(z>=-.18)continue
      const d=-.18-z
      p.setZ(i,-.18-.447*(1-Math.exp(-d/.447)))
      p.setY(i,p.getY(i)+d*d*.071)
    }
    geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere()
  }
  return result
}

function sprayGeometry(f:Form){
  const g=f.geometry(),n=g.getAttribute('position').count,uv=new Float32Array(n*2)
  for(let i=0;i<n;i+=5){
    const tile=(i/5)%3
    uv.set([(tile+.5)/3,.021,(tile+.042)/3,.415,(tile+.51)/3,.979,
      (tile+.958)/3,.425,(tile+.5)/3,.536],i*2)
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return g
}

/** Procedural leaflet alpha and veins, sharing UVs. Keep opacity monochrome.
 * The WebGL shader samples green while the WebGPU node may consume the first channel. */
export function sprayTexture(field:'opacity'|'veins'='opacity'){
  const size=144,w=size*3,h=192,pixels=new Uint8Array(w*h*4)
  const rng=random(7921558)
  for(let variant=0;variant<3;variant++){
    const bend=(t:number)=>.5+Math.sin(t*4.1+variant*.72)*t*.036
    function leaflet(u:number,v:number,x:number,y:number,r:number){
      const dx=x-u,dy=y-v,d2=dx*dx+dy*dy,length=Math.sqrt(d2)
      const startX=Math.max(0,Math.floor((Math.min(x,u)-r-.01)*size))
      const stopX=Math.min(size,Math.ceil((Math.max(x,u)+r+.01)*size))
      const startY=Math.max(0,Math.floor((Math.min(y,v)-r-.01)*h))
      const stopY=Math.min(h,Math.ceil((Math.max(y,v)+r+.01)*h))
      for(let j=startY;j<stopY;j++)for(let i=startX;i<stopX;i++){
        const px=i/size-u,py=j/h-v,t=(px*dx+py*dy)/d2
        if(t<0||t>1)continue
        const across=(px*dy-py*dx)/length
        const vein=Math.abs(across-.12*r*Math.sin(t*Math.PI))
        const edge=r*Math.pow(Math.sin(t*Math.PI),.71)*(1.05-.16*t)
        const alpha=Math.max(0,Math.min(1,(edge-vein)*179+.57))
        const at=(j*w+variant*size+i)*4
        const coverage=Math.round(alpha*255)
        if(coverage>pixels[at+3]){
          const level=field==='opacity'?coverage:Math.round(86+76*(1-Math.min(1,vein/r))+49*(vein<.006?1:0)+11*Math.sin(t*40-vein*56))
          pixels[at]=pixels[at+1]=pixels[at+2]=level;pixels[at+3]=coverage
        }
      }
    }
    for(let i=0;i<4;i++){
      const t=i*.223+.012
      leaflet(bend(t),t,bend(t+.268),t+.268,.018)
    }
    for(let j=0;j<8;j++){
      for(const side of [-1,1]){
        const t=.019+j*.105+rng()*.016
        const span=(.117+.347*Math.sin(Math.min(1,t*1.25)*Math.PI))*(.844+rng()*.22)
        const endT=Math.min(.974,t+.089+rng()*.103)
        leaflet(bend(t),t,bend(t)+side*span,endT,.024+rng()*.012)
        if(j%3===0)leaflet(bend(t),t+.014,bend(t)+side*span*.517,endT+.061,.015)
      }
    }
    leaflet(bend(.826),.826,.513,.992,.035)
  }
  const t=new DataTexture(pixels,w,h)
  t.name=field==='opacity'?'roma:leaflet-gaps':'roma:raised-veins';t.generateMipmaps=true
  t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.needsUpdate=true
  return t
}

function grainUV(f:Form){
  const g=f.geometry(),p=g.getAttribute('position'),uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++){
    uv[i*2]=p.getX(i)*1.33+p.getZ(i)*1.557+.049*Math.sin(p.getY(i)*2.49)
    uv[i*2+1]=p.getY(i)*.441
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return g
}

/** A height field for bark fissures. No photographed colour or surface data. */
export function barkRelief(){
  const rng=random(33732),width=96,height=192,pixels=new Uint8Array(width*height*4)
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const a=i/width*tau,b=j/height*tau
    const n=17*a+.99*Math.sin(2*b+5*a)+.59*Math.cos(3*b-2*a)
    const cut=Math.max(0,Math.sin(n)+.36*Math.sin(a*31-b*3)+.41*Math.cos(4*a+b)-.59)
    const depth=Math.max(41,Math.min(248,211-139*cut+17*Math.cos(5*a+2*b)+(rng()-.5)*36))
    const k=(j*width+i)*4;pixels[k]=pixels[k+1]=pixels[k+2]=depth;pixels[k+3]=255
  }
  const t=new DataTexture(pixels,width,height)
  t.name='roma:bark-depth';t.generateMipmaps=true
  t.wrapS=t.wrapT=RepeatWrapping;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.needsUpdate=true
  return t
}
