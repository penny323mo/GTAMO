import {sprays,type Bough} from '../city/leaf-sprays.ts'
import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three'
import type {BufferGeometry} from 'three'
import {Form,add,cross,mul,random,reach,sub,tau,unit} from './furnish-form.ts'
import type {V} from './furnish-form.ts'

const leaves=[0x365c36,0x446032,0x3e5e35,0x49642e,0x396032,0x567338,0x315c35]
const tips=[0x668441,0x547131,0x64823b,0x718340,0x5e7b3b,0x657b40]
const bark=[0x574d40,0x61594b,0x5d5749,0x504338,0x6b6458,0x57584a]
// Primary and secondary shoots carry tiny leaflet gaps. Every terminal blade has its own raised rib and bent tip.
function blade(f:Form,o:V,az:number,length:number,width:number,lift:number,roll:number,tint:number,shade:number){
  const c=Math.cos(az),s=Math.sin(az),x=o[0],y=o[1],z=o[2]
  const p=(t:number,d:number,h:number):V=>[x+c*t*length-s*d,y+t*lift+h,z+s*t*length+c*d]
  const a=f.vertex(o,tint,shade*.61)
  const l=f.vertex(p(.413,width,.035*length+roll*width*.86),tint,shade*.83)
  const b=f.vertex(p(1,.024*length,-.19*length),tint,shade*1.23)
  const r=f.vertex(p(.437,-width,.024*length-roll*width*.86),tint,shade*.92)
  const m=f.vertex(p(.515,0,.116*length),tint,shade*1.05)
  f.tri(a,l,m);f.tri(l,b,m);f.tri(b,r,m);f.tri(r,a,m)
}

/** Two folded shoots share a branchlet. The smaller one breaks the long silhouette
 * of its neighbour, using the same four triangles as a single broad diamond. */
function shoots(f:Form,o:V,az:number,length:number,width:number,lift:number,roll:number,tint:number,shade:number){
  let base=o
  for(const side of [-1,1]){
    const skew=side===1?.321+roll*.366:-.368+roll*.47
    const t=az+skew,c=Math.cos(t),s=Math.sin(t)
    const w=width*(side===1?.779:.736),l=length*(side===1?.661:.647)
    const h=lift*(side===1?.726:.577)+length*(side===1?-.39:.014)
    const p=(r:number,d:number,y:number):V=>[base[0]+c*r*l-s*d,base[1]+r*h+y,base[2]+s*r*l+c*d]
    const a=f.vertex(base,tint,shade*.72)
    const left=f.vertex(p(.432,w,roll*w*1.39-.119*l),tint,shade*.91)
    const tip=p(1,.012*l,0),end=f.vertex(tip,tint,shade*1.12)
    const right=f.vertex(p(.391,-w,-roll*w*1.48-.123*l),tint,shade*.98)
    f.tri(a,left,end);f.tri(a,end,right)
    if(side<0)base=add(o,mul(sub(tip,o),.39))
  }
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
/** Six cross-sections follow the changing tangent. Transport the original seam
 * along each fork to avoid a visible kink or a stack of overlapping cylinders. */
function bough(f:Form,points:V[],r:number,tint:number){
  const widths=[.743,.607,.502,.385,.3,.201]
  let prev:number[]=[],across:V=[1,0,0]
  for(let i=0;i<points.length;i++){
    const tangent=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]))
    const up=unit(cross(tangent,across))
    across=cross(up,tangent)
    const ring:number[]=[]
    for(let j=0;j<6;j++){
      const a=tau*j/6+.051*i
      const v=add(mul(across,Math.cos(a)),mul(up,Math.sin(a)))
      const radius=widths[i]*r*(1+.087*Math.cos(a*3+.42*i))
      ring.push(f.vertex(add(points[i],mul(v,radius)),tint,.86+.16*Math.sin(a*2-.34*i)))
    }
    if(i)for(let j=0;j<6;j++){
      const k=(j+1)%6
      f.tri(prev[j],prev[k],ring[k]);f.tri(prev[j],ring[k],ring[j])
    }
    prev=ring
  }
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
  const limbs=young?5:7,boughs:Bough[]=[]
  for(let i=0;i<limbs;i++){
    const a=startAngle+i*2.399963+(rng()-.5)*.34
    const leader=i===limbs-1
    const sy=leader?6.64:3.88+i*.344+rng()*.39
    const origin=path(spine,sy)
    const radius=leader?.28:(young?.47+rng()*.29:1.42+rng()*.93)
    const rise=leader?(young?.86:2.23):(young?.78+rng()*.27:1.02+rng()*1.02)
    const sway=young?.19:.47
    // A shallow asymmetric back reaches towards the wall, with longer limbs hanging over the street.
    const grow=(p:V,r:number,theta:number,lift:number):V=>{
      const q=reach(p,r,theta,lift)
      if(q[2]<-.38)q[2]=-.38+(q[2]+.38)*.4
      return q
    }
    const turn=(i%2?-.63:.54)+.17*Math.cos(a*3)
    const crown=leader?.07:.18
    const shoulder=grow(origin,radius*.12,a+turn,rise*.29)
    const bend=grow(shoulder,radius*.21,a+turn*.71,rise*.262)
    const wrist=grow(bend,radius*.25,a+turn*.19,rise*(.173+crown*.11))
    const spur=grow(wrist,radius*.287,a-turn*.47,rise*(.184-crown*.33))
    const head=grow(spur,radius*.217,a-turn*.78,rise*.189)
    const tone=bark[(i+variation)%6]
    bough(trunk,[origin,shoulder,bend,wrist,spur,head],rad,tone)
    for(let j=0;j<3;j++){
      const dir=a+.94*(j-1)+(rng()-.5)*.37
      const pivot=j===0?wrist:j===1?head:spur
      const y=(j===1?.25:j===0?.72:.38)+rng()*sway
      const elbow=grow(pivot,(.53+rng()*.43)*(young?.56:1),dir,y*(young?.62:1))
      fork(trunk,pivot,elbow,rad*.245,rad*.105,wood,5)
      const clusters=young?2:j===1?3:2
      for(let k=0;k<clusters;k++){
        const heading=dir+(k-1)*1.597+rng()*.61
        const intensity=young?.792:1.164
        const center=grow(elbow,(.54+rng()*.48)*intensity,heading,(.14+rng()*1.17-.31*k)*intensity)
        center[2]+=(young?.09:.42)+.16*Math.sin(heading)
        if(!young)center[1]+=.27*Math.sin(heading*1.65)-.21*Math.cos(i*1.2+k*2.4)
        fork(trunk,elbow,center,rad*.102,rad*.034,tone,3)
        const exposure=Math.max(.56,Math.min(1.47,.715+(center[1]-(young?2.2:3.35))*.215))*(.9+rng()*.23)
        const tint=leaves[Math.floor(rng()*leaves.length)]
        const size=intensity*(1.245+rng()*.284)
        // Where a whole bough of leaves hangs, for the finished crown.
        if(!boughs.some(b=>Math.hypot(b.at[0]-center[0],(b.at[1]-center[1])*1.2,b.at[2]-center[2])<.5*size))
          boughs.push({at:[...center],size:[.74*size,.5*size,.74*size],light:.86+.2*Math.min(1,exposure),minor:young})
        // The central rosette is retained at all distances. Two exterior tiers add fine silhouettes.
        for(let m=0;m<7;m++){
          const t=heading+m*tau/7+(rng()-.5)*.71
          const s=rise*.15+(rng()-.402)*1.37
          shoots(inner,center,t,(.754+rng()*.354)*size,(.431+rng()*.246)*size,s*size,rng()-.5,tint,exposure*.84)
        }
        for(let m=0;m<4;m++){
          const t=heading+m*2.39996+(rng()-.5)*.89
          const tip=grow(center,(.33+rng()*.34)*size,t,(rng()-.44)*1.21*size)
          fork(twigs,center,tip,.0095,.0048,tone,3)
          const col=leaves[(m+variation+i+k)%leaves.length]
          for(let g=0;g<3;g++){
            const u=t+(g-1)*1.73+(rng()-.5)*.58
            shoots(sprays,tip,u,(.355+rng()*.334)*size,(.186+rng()*.139)*size,
              (rng()-.49)*size*.89,rng()-.53,col,exposure*(.75+rng()*.41))
          }
          for(let g=0;g<3;g++){
            const u=t+(g-1.02)*.94+(rng()-.5)*.41
            const root=grow(tip,(.011+rng()*.019)*size,u,(rng()-.41)*.037)
            const sunny=rng()<.22+Math.max(0,(center[1]-4.74)*.083)
            const leaf=sunny?tips[(m+g+variation)%tips.length]:leaves[(k+i+g)%leaves.length]
            blade(outer,root,u,.063+rng()*.079,.019+rng()*.018,(rng()-.54)*.175,rng()-.43,leaf,exposure*(.85+rng()*.51))
          }
        }
      }
    }
  }
  const result={trunk:grainUV(trunk),twigs:grainUV(twigs),inner:sprayGeometry(inner),sprays:sprayGeometry(sprays),outer:outer.geometry()}
  for(const geo of Object.values(result)){
    settle(geo,geo===result.inner||geo===result.sprays||geo===result.outer,young)
    geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere()
  }
  // Out of sight of whoever walks over the parts to release them.
  return Object.defineProperty(result,'boughs',{value:boughs}) as typeof result&{readonly boughs:Bough[]}
}
/** The back of each tree faces a wall. Bend shoots towards open light with a smooth
 * asymptote so the rear of the canopy clears the facade without a sheared-off edge. */
function settle(geo:BufferGeometry,leafy:boolean,young:boolean){
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++){
    // Keep low, drooping shoots out of the chase camera, without a flat cut.
    if(leafy){
      const low=young?2.91:3.32,y=p.getY(i)
      if(y<low+.4)p.setY(i,low+.4*Math.exp((y-low-.4)/.4))
    }
    const z=p.getZ(i)
    const x=p.getX(i),y=p.getY(i),spread=Math.hypot(x,z*.94)
    if(!young&&y>3.6){
      const weight=Math.min(1,(y-3.6)/2.31)
      p.setY(i,y+weight*(.52-.34*Math.max(0,spread-2.36)))
    }
    if(z>=-.18)continue
    const d=-.18-z
    p.setZ(i,-.18-.447*(1-Math.exp(-d/.447)))
    p.setY(i,p.getY(i)+d*d*.071)
  }
}
/** With a wall behind it a crown still has a round back. Each mass of leaves is
 * brought forward and made shallower before any leaf grows, so no shoot is
 * pressed flat and from the side nothing looks cut with a knife. */
function forward(boughs:readonly Bough[]):Bough[]{
  return boughs.map((b,i)=>{
    const [x,y,z]=b.at,[w,h,d]=b.size,back=-.12+.5*((i*.618)%1),front=z+d
    if(z-d>=back)return b
    const deep=Math.max(Math.min(d,.62),(front-back)/2)
    return {...b,at:[x,y,back+deep],size:[w,h,deep]}
  })
}
/** The crown in the sprays every other street of the city wears, hung on this tree's own boughs. */
export function leafCrown(boughs:readonly Bough[],young:boolean,close:boolean,seed:number){
  const g=sprays(forward(boughs),close,seed)
  settle(g,true,young);g.computeBoundingBox();g.computeBoundingSphere()
  return g
}

/** Light a crown as one soft mass. Flat leaf cards each catching the sun on their
 * own read as broken glass, so their normals lean towards the crown's outside. */
export function soften(parts:readonly BufferGeometry[],share=.58){
  let x=0,y=0,z=0,n=0,top=-Infinity,low=Infinity
  for(const g of parts){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){x+=p.getX(i);z+=p.getZ(i);y=p.getY(i);top=Math.max(top,y);low=Math.min(low,y);n++}}
  x/=n;z/=n;const heart=low+(top-low)*.3
  for(const g of parts){
    const p=g.getAttribute('position'),q=g.getAttribute('normal')
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)-x,b=(p.getY(i)-heart)*1.25,c=p.getZ(i)-z,k=Math.hypot(a,b,c)||1
      // Cards are lit on both sides: turn each to face out before blending.
      const s=q.getX(i)*a+q.getY(i)*b+q.getZ(i)*c<0?-1:1
      const u=q.getX(i)*s*(1-share)+a/k*share,v=q.getY(i)*s*(1-share)+b/k*share,w=q.getZ(i)*s*(1-share)+c/k*share,m=Math.hypot(u,v,w)||1
      q.setXYZ(i,u/m,v/m,w/m)
    }
    q.needsUpdate=true
  }
}

function sprayGeometry(f:Form){
  const g=f.geometry(),n=g.getAttribute('position').count,uv=new Float32Array(n*2)
  for(let i=0;i<n;i+=4){
    const tile=(i/4)%3
    uv.set([(tile+.5)/3,.021,(tile+.042)/3,.415,(tile+.51)/3,.979,
      (tile+.958)/3,.425],i*2)
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return g
}

/** Procedural leaflet alpha and veins, sharing UVs. Keep opacity monochrome.
 * The WebGL shader samples green while the WebGPU node may consume the first channel. */
function paintShoots(fine=false){
  // The finished game carries leaves about half as long, and twice as many.
  const tileSize=fine?288:144,w=tileSize*3,h=fine?384:192,sharp=fine?290:168
  const rows=fine?9:6,small=fine?.42:1
  const opacity=new Uint8Array(w*h*4),veins=new Uint8Array(opacity.length),normal=new Uint8Array(opacity.length)
  for(let i=0;i<normal.length;i+=4){
    normal[i]=normal[i+1]=128;normal[i+2]=255
  }
  const rng=random(7921558)
  for(let variant=0;variant<3;variant++){
    const bend=(t:number)=>.5+Math.sin(t*5.1+variant*2.16)*Math.sin(t*Math.PI)*.042
    function leaflet(u:number,v:number,x:number,y:number,r:number){
      const dx=x-u,dy=y-v,d2=dx*dx+dy*dy,length=Math.sqrt(d2),light=.38+rng()*.99
      const pitch=.86*Math.sin(x*17.14+y*151),roll=.93*Math.cos((x+v)*112.928+light*23.37)
      const startX=Math.max(0,Math.floor((Math.min(x,u)-r-.01)*tileSize))
      const stopX=Math.min(tileSize,Math.ceil((Math.max(x,u)+r+.01)*tileSize))
      const startY=Math.max(0,Math.floor((Math.min(y,v)-r-.01)*h))
      const stopY=Math.min(h,Math.ceil((Math.max(y,v)+r+.01)*h))
      for(let j=startY;j<stopY;j++)for(let i=startX;i<stopX;i++){
        const px=i/tileSize-u,py=j/h-v,t=(px*dx+py*dy)/d2
        if(t<0||t>1)continue
        const across=(px*dy-py*dx)/length
        const vein=Math.abs(across-.12*r*Math.sin(t*Math.PI))
        const edge=r*Math.pow(Math.sin(t*Math.PI),.62)*(1.18-.31*t)
        const rim=.44*Math.min((j/h-.03)/.405,(.969-j/h)/.534)-Math.abs(i/tileSize-.5)
        const alpha=Math.max(0,Math.min(1,Math.min(edge-vein,rim)*sharp+.55))
        const at=(j*w+variant*tileSize+i)*4
        const coverage=Math.round(alpha*255)
        if(coverage<=opacity[at+3])continue
        opacity[at]=opacity[at+1]=opacity[at+2]=opacity[at+3]=coverage
        normal[at+3]=veins[at+3]=coverage
        // Each leaflet has a separate pitch, curled edge and a raised midrib.
        // A single tangent-space sample replaces three bump height reads.
        const e=roll+.594*across/r+.246*Math.tanh(across*244)
        const a=pitch+(t-.49)*.57,k=127/Math.hypot(e,a,1)
        normal[at]=Math.round(128+k*(a*dx+e*dy)/length)
        normal[at+1]=Math.round(128+k*(a*dy-e*dx)/length)
        normal[at+2]=Math.round(128+k)
        const rib=76+82*(1-Math.min(1,vein/r))+53*(vein<.006?1:0)+11*Math.sin(t*40-vein*56)
        veins[at]=veins[at+1]=veins[at+2]=Math.min(255,Math.round(light*rib))
      }
    }
    // The UV island follows the fold, so twig tips must taper ahead of its border.
    // Branchlets carry overlapping oval leaves with independent midribs.
    for(let j=0;j<6;j++){
      const t=j*.145+.023
      leaflet(bend(t),t,bend(t+.177),t+.177,.014)
    }
    for(let j=0;j<rows;j++)for(const side of [-1,1]){
      const t=.105+j*.624/rows+rng()*.05,end=t+.1+rng()*.052
      const span=Math.sin((end-.048)*3.37)*(.174+rng()*.183)
      const x=bend(t),y=.5+side*span
      leaflet(x,t,y,end,.009)
      const pairs=fine?3+Math.round(11*span):2+Math.round(6*span)
      for(let k=0;k<pairs;k++)for(const sign of [-1,1]){
        const a=(k+rng()*.44)/pairs
        const u=x+(y-x)*a,v=t+(end-t)*a
        const out=(.048+rng()*.079)*(fine?.8:1)
        const tip=u+side*out*(sign===1?.38:1)
        leaflet(u,v,tip,v+(sign===1?.094:-.05)*(.74+rng()*.49)*(fine?.8:1),(.016+rng()*.017)*small)
      }
      leaflet(x+(y-x)*.68,t+(end-t)*.68,y,end,(.022+rng()*.014)*small)
    }
    leaflet(bend(.775),.775,.47+rng()*.06,.887+rng()*.042,.032)
  }
  return {opacity,veins,normal,w,h}
}
type LeafField='opacity'|'veins'|'normal'
function texture(data:ReturnType<typeof paintShoots>,field:LeafField){
  const t=new DataTexture(data[field],data.w,data.h)
  t.name=field==='opacity'?'roma:leaflet-gaps':field==='normal'?'roma:leaf-roll':'roma:raised-veins'
  t.generateMipmaps=true
  t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.needsUpdate=true
  return t
}

export function sprayTexture(field:LeafField='opacity'){
  return texture(paintShoots(),field)
}

/** Build all three maps in one raster pass. A district owns and releases its textures. */
export function sprayMaps(fine=false){
  const data=paintShoots(fine)
  return {mask:texture(data,'opacity'),veins:texture(data,'veins'),normals:texture(data,'normal')}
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
