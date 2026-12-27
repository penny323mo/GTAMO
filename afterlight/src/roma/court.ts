/** Existing court at Praceta 25 de Abril. © OpenStreetMap contributors,
 * ODbL 1.0. See design/roma/court.md for the separate, unclaimed annex. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  ShapeUtils,SRGBColorSpace,Vector2,type Texture,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import {distance,type Building,type Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'

const id=192180013
const plan:Point[]=[
  [-1390.85,178.01],[-1398.79,206.52],[-1387.36,218.23],[-1400.33,212.96],[-1405.95,240.37],
  [-1381.81,249.91],[-1375.42,219.79],[-1369.94,193.9],[-1386.33,177.93],[-1388.71,176.99],
]
function verified(b:Building){
  return b.kind==='yes'&&b.base===0&&b.height===20.8&&b.heightSource==='height'&&b.levels===null&&
    b.zh==='中級法院大樓'&&b.pt==='Edifício do Tribunal de Segunda Instância'&&
    b.points.length===plan.length&&b.points.every(([x,z],i)=>plan[i][0]===x&&plan[i][1]===z)
}

const white=0xe5e2d9,marble=0xd7d7d1,concrete=0xa4a093,steel=0xb2b9b9,slate=0x363c42
const trim=0x768184,deck=16.54,skin=.086
const dirs=plan.map((a,i)=>{
  const b=plan[(i+1)%plan.length],n=distance(a,b)
  return {n,u:(b[0]-a[0])/n,v:(b[1]-a[1])/n}
})
// Mitre both returns at the actual surveyed corner, including the sharp
// concave joint of the entrance. Positive depth recedes INTO the building.
const mitres=dirs.map(({u,v},i)=>{
  const prev=dirs[(i+dirs.length-1)%dirs.length]
  return (prev.v*u-prev.u*v)/(1+u*prev.u+v*prev.v)
})
const edges=dirs.map(({n,u,v},i)=>{
  const [x,z]=plan[i]
  const at=(t:number,y:number,d=skin):V=>{
    if(t===0)t=mitres[i]*d
    else if(t===n)t=n-mitres[(i+1)%plan.length]*d
    return [x+t*u+d*v,y,z+t*v-d*u]
  }
  const face=(f:Form,l:number,r:number,b:number,h:number,d:number,c:number,gain=1)=>
    f.quad(at(l,b,d),at(r,b,d),at(r,h,d),at(l,h,d),c,gain)
  const reveal=(f:Form,l:number,r:number,b:number,h:number,d:number,w:number,c:number,cap=true)=>{
    const p=at(l,b,d),q=at(r,b,d),a=at(r,h,d),s=at(l,h,d)
    const j=at(l,b,w),k=at(r,b,w),m=at(r,h,w),o=at(l,h,w)
    f.quad(j,p,s,o,c,.76);f.quad(q,k,m,a,c,.83)
    f.quad(p,j,k,q,c,1.03);f.quad(s,a,m,o,c,.63)
    if(cap)f.quad(j,k,m,o,c,.78)
  }
  const bar=(f:Form,l:number,r:number,b:number,h:number,d:number,w:number,c:number)=>{
    face(f,l,r,b,h,d,c)
    // Positive thickness and a closed rear plane for raised trims and sunshades.
    reveal(f,l,r,b,h,w,d,c,false)
    f.quad(at(r,b,w),at(l,b,w),at(l,h,w),at(r,h,w),c,.79)
  }
  return {n,at,face,reveal,bar}
})
type Layer={stone:Form;glass:Form;metal:Form;fine:Form}
type Rect=[left:number,right:number,sill:number,head:number]
type Cut=[...Rect,depth:number,bays:number]
type Cladding=[...Rect,colour:number]
const inside=(x:number,y:number,[l,r,b,h]:Cut|Cladding)=>x>l&&x<r&&y>b&&y<h

function elevation(k:Layer,i:number,windows:Cut[],panels:Cladding[]=[]){
  const {n,at,face,reveal,bar}=edges[i]
  const {stone,glass,metal,fine}=k
  // Split on returns and openings. There is no hidden wall across the
  // entrance recess, the sun screens, or the continuous bands of glass.
  const xs=new Set([0,n]),ys=new Set([-.035,.31,deck])
  for(const [l,r,b,h] of [...windows,...panels]){
    xs.add(l);xs.add(r);ys.add(b);ys.add(h)
  }
  const xs1=[...xs].sort((a,b)=>a-b),ys1=[...ys].sort((a,b)=>a-b)
  for(let j=1;j<ys1.length;j++)for(let m=1;m<xs1.length;m++){
    const l=xs1[m-1],r=xs1[m],b=ys1[j-1],h=ys1[j]
    const x=(l+r)/2,y=(b+h)/2
    if(windows.some(c=>inside(x,y,c)))continue
    const c=panels.find(c=>inside(x,y,c))?.[4]??white
    face(stone,l,r,b,h,skin,y<.31?0x928d84:c,y<1.18?.86:1)
  }
  for(const [l,r,b,h,d,bays] of windows){
    const shade=panels.find(c=>inside((l+r)/2,(b+h)/2,c))?.[4]??marble
    reveal(stone,l,r,b,h,skin,d,shade,!bays)
    if(!bays)continue
    const full=h-b>6,clear=h-b<2.6
    const tint=shade===slate?0x35424c:0x516674
    const span=(r-l)/bays
    for(let j=0;j<bays;j++){
      const a=l+span*j,z=l+span*(j+1),gain=.84+((i+5*j+Math.floor(b))%7)*.042
      // Tint the upper and lower panes separately in linear vertex colour.
      const start=glass.vertex(at(a,b,d),tint,gain*.68)
      glass.vertex(at(z,b,d),tint,gain*.68)
      glass.vertex(at(z,h,d),tint,gain*1.21)
      glass.vertex(at(a,h,d),tint,gain*1.21)
      glass.tri(start,start+1,start+2);glass.tri(start,start+2,start+3)
      if(j>0)bar(metal,a-.068,a+.068,b,h,d-.152,d-.011,full?trim:marble)
      if(!full&&span>2.7){
        for(const x of [a+.42,z-.42])bar(fine,x-.033,x+.033,b,h,d-.092,d-.008,steel)
      }
    }
    const step=full?2.01:(h-b)*.32
    if(!clear)for(let y=b+step;y<h-.22;y+=full?step:h-b)
      bar(metal,l,r,y-.049,y+.049,d-.105,d-.018,full?steel:marble)
    for(const y of [b+.035,h-.035])bar(fine,l,r,y-.035,y+.035,d-.124,d-.012,marble)
  }
}

function entrance(k:Layer){
  const {stone,fine,metal,glass}=k
  // West face, in order from the V on the left to the southern corner.
  const {n,bar,face}=edges[3]
  elevation(k,3,[
    [3.64,10.91,1.18,10.48,3.32,0],[14.16,21.31,1.18,4.29,.39,3],
    [14.16,24.55,7.58,10.72,.39,4],[14.16,24.55,12.41,15.13,.39,4],
  ],[[14.15,n,7.32,deck,concrete]])
  bar(stone,0,14.16,deck,18.65,skin,1.04,white)
  bar(stone,14.16,n,deck,17.3,skin,.46,concrete)
  bar(stone,21.51,21.86,4.14,19.27,.023,6.38,marble)
  // Cantilever over the low sill, with a shaded return inside the portal.
  bar(stone,6.93,21.5,4.18,7.54,.025,.61,white)
  // Seen through the Praceta opening: a pale pier at the left, then
  // dark glass returning from behind the lettering. The beam does not
  // touch the glazing. Its distance from the rear skin gives real parallax.
  const bay=edges[3],jamb=7.28,back=3.235,corner=2.73
  const end=10.84,split=8.98
  const side=(f:Form,x:number,y:number,h:number,d:number,w:number,c:number,gain=1)=>{
    f.quad(bay.at(x,y,d),bay.at(x,y,w),bay.at(x,h,w),bay.at(x,h,d),c,gain)
  }
  for(const [bottom,head,tint] of [[1.19,4.61,0x203946],[4.61,10.46,0x2b444e]]){
    side(glass,jamb,bottom,head,corner,back,tint,.68)
    face(glass,jamb,split,bottom,head,back,tint,.79)
    side(glass,split,bottom,head,corner,back,tint,.79)
    face(glass,split,end,bottom,head,corner,tint,.62)
    side(glass,end,bottom,head,.18,corner,tint,.64)
    for(const [x,d] of [[jamb,corner],[split,corner],[end,corner],[8.14,back],[9.89,corner]]){
      bar(metal,x-.046,x+.046,bottom,head,d-.086,d+.014,trim)
    }
  }
  for(const y of [1.26,3.77,4.65,7.77,10.38]){
    bar(metal,jamb,split,y-.034,y+.034,back-.085,back+.015,steel)
    bar(metal,split,end,y-.034,y+.034,corner-.085,corner+.014,trim)
    side(metal,end-.019,y-.034,y+.034,.16,corner,steel)
  }
  for(const d of [.31,1.14,1.97]){
    bar(metal,end-.065,end+.026,1.19,10.46,d,d+.07,trim)
  }
  // Fine cut joints and the two short fittings visible on the inner
  // pier. The original photograph gives proportions, not survey sizes.
  for(let j=0;j<10;j++){
    const y=1.46+j*.94
    face(fine,3.67,jamb,y,y+.025,3.286,0x95978f)
  }
  for(const x of [4.68,6.47])face(fine,x,x+.026,1.25,10.45,3.279,0xa4a5a0)
  for(const x of [4.43,6.68]){
    bar(fine,x-.066,x+.066,3.18,3.84,3.09,3.32,slate)
    bar(fine,x-.039,x+.039,3.28,3.64,3.07,3.11,0xc7cbbf)
  }
  bar(stone,3.64,10.91,1.09,1.195,.043,3.32,marble)
  bar(stone,7.03,10.7,4.1,4.18,.081,.62,marble)
  for(let i=1;i<=3;i++){
    const y=4.17+i*.86
    face(fine,6.96,21.43,y,y+.021,.017,0xbab8b2)
  }
  for(let i=0;i<8;i++){
    const x=7.32+i*1.91
    face(fine,x,x+.024,4.2,7.52,.016,0xb3b2aa)
  }
  for(let j=1;j<=19;j++){
    const y=.26+j*.91
    if(y>10.48)face(fine,.23,13.98,y,y+.019,.066,0xacaba6)
    else for(const [a,b] of [[.23,3.62],[10.96,14.11]])face(fine,a,b,y,y+.019,.066,0xb5b3ab)
  }
  for(let j=1;j<8;j++){
    const x=j*1.74
    face(fine,x,x+.017,x>3.64&&x<10.91?10.49:.32,18.61,.062,0xc0bfb9)
  }
  const w=edges[1],e=edges[2]
  elevation(k,1,[[1.34,11.9,1.06,4.27,.48,5],[12.1,15.99,.16,4.27,.24,3],
    [12.06,15.99,5.12,8.86,.25,3],[12.39,15.99,11.52,13.56,.29,3]])
  elevation(k,2,[[.24,3.39,.15,4.39,.24,2],[.22,5.26,5.48,8.85,.29,3],[1.27,12.36,11.54,13.53,.31,5]])
  w.bar(stone,0,w.n,deck,18.99,skin,.56,white)
  e.bar(stone,0,e.n,deck,18.65,skin,.69,white)
  for(let i=1;i<=15;i++){
    const y=4.45+.89*i
    w.face(fine,.11,w.n-.12,y,y+.018,.058,0xb7b5ad)
  }
  for(const t of [12.21,15.78]){
    const [x,,z]=w.at(t,0,.199)
    fine.pipe([x,.15,z],[x,4.24,z],.166,.166,steel,10)
  }
}

function road(k:Layer){
  const {stone,metal,fine}=k
  const south=edges[4],{n,bar}=south
  elevation(k,4,[
    [2.43,23.96,1.26,4.19,.37,7],[1.74,24.52,7.13,10.69,1.06,7],
    [1.74,24.52,12.23,15.31,1.06,7],
  ],[[0,n,7.12,deck,concrete]])
  bar(stone,0,n,deck,17.3,skin,.5,concrete)
  for(const y of [10.69,15.31]){
    bar(stone,.22,n-.23,y,y+.265,.012,1.22,marble)
    for(let j=0;j<7;j++){
      const x=1.74+(24.52-1.74)*(j+.5)/7
      bar(metal,x-.069,x+.069,y-.22,y,.12,.94,trim)
    }
  }
  for(let j=1;j<7;j++){
    const x=1.74+(24.52-1.74)*j/7
    for(const [b,h] of [[7.13,10.69],[12.23,15.31]])bar(stone,x-.104,x+.104,b,h,.137,.94,concrete)
  }
  for(let j=0;j<6;j++){
    const x=2.4+4.22*j
    bar(fine,x-.205,x+.205,5.45,5.69,.017,.203,trim)
    bar(fine,x-.134,x+.134,5.45,5.52,.008,.038,marble)
  }
  // The long eastern return has a dark curtain-wall joint between two
  // different wings. Do not extrude the adjacent C12/C14 construction lot.
  const a=edges[5],b=edges[6]
  elevation(k,5,[[2.78,14.66,7.11,10.68,.51,4],[2.78,14.66,12.28,15.28,.51,4],
    [4.39,14.75,1.27,4.15,.49,4],[19.91,a.n-.09,.32,4.12,.42,5],
    [19.91,a.n-.09,5.77,15.76,.29,6]],
    [[14.96,a.n,4.12,deck,slate],[0,14.96,7.1,deck,concrete]])
  a.bar(stone,0,14.96,deck,17.3,skin,.54,concrete)
  for(const y of [10.69,15.31])a.bar(stone,.35,6.43,y,y+.265,.017,.66,marble)
  elevation(k,6,[[.15,3.69,.32,4.19,.42,2],[.15,3.69,5.77,15.76,.29,2],[4.18,21.66,7.3,10.61,.42,6],
    [4.18,21.66,12.41,15.21,.42,6]],[[0,b.n,4.19,deck,slate]])
  // Stepped apron below the grid, as visible over the works in 09/2025.
  a.bar(stone,19.89,a.n,4.12,5.97,.032,.26,white)
  b.bar(stone,0,3.87,4.12,5.97,.032,.26,white)
  a.bar(stone,21.77,a.n,5.97,7.78,.038,.235,marble)
  b.bar(stone,0,2.07,5.97,7.78,.038,.235,marble)
  for(const y of [6.81,11.74,15.63])b.bar(metal,4.05,21.78,y,y+.218,.024,.41,steel)
  for(const x of [5.8,8.92,12.04,15.16,18.28,21.4])
    for(const y of [7.36,12.49])b.bar(metal,x-.05,x+.05,y,y+2.66,.27,.403,marble)
  for(const x of [.76,2.27,3.78,5.29,6.8,8.31,9.82,11.33,12.84,14.35]){
    a.face(fine,x,x+.024,.32,1.24,.065,0xb5b2a9)
    a.face(fine,x,x+.024,4.17,7.03,.065,0xb5b2a9)
  }
  for(const y of [4.95,5.83,6.71])a.face(fine,.36,14.94,y,y+.019,.063,0xaaa9a4)
  // The two easterly edges differ by only 0.03 degrees. Keep each half
  // on its own face and share the mitred joint at the top of the curtain.
  for(const [side,l,r,count] of [[a,18.19,a.n,7],[b,0,4.13,2]] as const){
    side.bar(stone,l,r,deck,16.78,.136,2.46,trim)
    side.face(k.glass,l,r,16.78,17.36,.23,0x506977)
    for(let i=0;i<count;i++){
      const left=l+(r-l)*i/count,right=l+(r-l)*(i+1)/count
      const p=(x:number,d:number):V=>side.at(x,17.36+.32*(d-.23),d)
      k.glass.quad(p(left,.23),p(right,.23),p(right,2.46),p(left,2.46),0x77919c)
      metal.pipe(p(left,.23),p(left,2.46),.063,.063,steel,5,false)
      side.bar(metal,left,left+.074,16.77,17.38,.17,.265,steel)
    }
    side.bar(stone,l,r,16.78,18.0736,2.46,2.59,marble)
  }
  for(const [side,x] of [[a,18.19],[b,4.13]] as const){
    stone.quad(side.at(x,16.78,.23),side.at(x,17.36,.23),side.at(x,18.0736,2.46),side.at(x,16.78,2.46),trim)
  }
}

function screens(k:Layer){
  const {stone,metal,fine}=k,{n,bar}=edges[0]
  elevation(k,0,[[1.95,17.98,5.07,15.28,1.21,6],[2.48,22.1,.92,3.95,.48,7],
    [19.47,21.56,7.22,10.42,.41,1],[19.47,21.56,12.17,15.26,.41,1],
    [23.55,n-1.08,7.17,10.65,.4,3],[23.55,n-1.08,12.28,15.31,.4,3],
    [23.18,n-.74,.92,3.95,.44,3]],[[0,18.2,4.17,deck,concrete],[18.2,23.18,4.17,deck,slate]])
  for(let j=0;j<6;j++){
    const x=2.24+3.08*j
    bar(stone,x-.204,x+.204,4.9,15.97,.025,1.17,concrete)
  }
  for(let j=0;j<3;j++)bar(metal,1.87,18.02,15.23+.22*j,15.34+.22*j,.018,.77,steel)
  for(let j=0;j<40;j++){
    const y=5.15+j*.248
    for(let q=0;q<5;q++){
      const x=2.24+3.08*q
      bar(fine,x+.204,x+2.876,y,y+.053,.36,.72,steel)
    }
  }
  bar(stone,23.13,n-.21,deck,17.15,skin,.72,marble)
}

// The historic lake front rises towards the short, bevelled prow. Its
// outward flare ends at the mapped envelope, with a folded internal return.
function prow({stone,metal,fine}:Layer){
  const level=[-.035,1.05,3.02,5.19,7.68,9.95,12.52,14.86,deck]
  for(let i=7;i<=9;i++){
    const {n,at}=edges[i],count=i===7?15:3
    const rise=(u:number)=>i===7?u*u:i===8?1:(1-u)
    const pt=(u:number,y:number,back=0):V=>{
      const [x,,z]=at(n*u,y,skin+back)
      const s=rise(u)*(Math.max(0,1-y/deck)**1.46)*.058
      return [x+(-1385-x)*s,y,z+(198-z)*s]
    }
    const crown=(u:number,d=0)=>pt(u,deck+(20.8-deck)*rise(u),d)
    for(let j=0;j<count;j++){
      const a=j/count,b=(j+1)/count
      for(let m=1;m<level.length;m++){
        const l=level[m-1],h=level[m]
        stone.quad(pt(a,l),pt(b,l),pt(b,h),pt(a,h),m===1?trim:steel,.91+m*.011)
        if(m>1)fine.quad(pt(a,h,-.016),pt(b,h,-.016),pt(b,h+.052,-.016),pt(a,h+.052,-.016),trim)
      }
      for(const d of [0,.36]){
        const baseA=pt(a,deck,d),baseB=pt(b,deck,d),topA=crown(a,d),topB=crown(b,d)
        if(rise(a)>0&&rise(b)>0)stone.quad(baseA,baseB,topB,topA,steel,d?.72:1)
        else stone.tri(stone.vertex(baseA,steel),stone.vertex(baseB,steel),stone.vertex(rise(a)>0?topA:topB,steel))
      }
      stone.quad(crown(a),crown(b),crown(b,.36),crown(a,.36),marble)
      const left=crown(a,.016),right=crown(b,.016)
      left[1]-=.071;right[1]-=.071
      metal.pipe(left,right,.065,.065,steel,5,false)
    }
  }
}

function roof(k:Layer){
  const points=edges.map(e=>e.at(0,deck))
  const v=points.map(p=>k.stone.vertex(p,0x858989))
  for(const [a,b,c] of ShapeUtils.triangulateShape(points.map(([x,,z])=>new Vector2(x,z)),[]))k.stone.tri(v[a],v[c],v[b])
  const {bar}=edges[4]
  // Low recessed plant enclosure and horizontal ventilation louvres.
  bar(k.stone,10.16,18.6,deck,18.18,6.5,10.53,trim)
  for(let j=0;j<9;j++)bar(k.fine,10.29,18.47,16.63+j*.17,16.711+j*.17,6.37,6.51,steel)
}

function letters():Texture{
  if(typeof document==='undefined'){
    const t=new DataTexture(new Uint8Array([0,0,0,0]),1,1)
    t.needsUpdate=true;return t
  }
  const c=document.createElement('canvas')
  c.width=1024;c.height=256
  const p=c.getContext('2d')!
  p.textAlign='center';p.textBaseline='middle';p.fillStyle='#20252a'
  p.font='bold 102px serif';p.fillText('中 級 法 院',512,76,900)
  p.font='bold 51px serif';p.fillText('TRIBUNAL DE SEGUNDA INSTÂNCIA',512,174,976)
  const t=new CanvasTexture(c)
  t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}

export function createCourt(buildings:readonly Building[]){
  const g=new Group(),claimed=new Set<number>()
  g.name='四月二十五日前地 · 中級法院大樓'
  const host=buildings.filter(b=>b.id===id)
  const colliders:ReturnType<typeof residentWalls>[number]['walls']=[]
  let glass:MeshStandardMaterial|undefined,stone:MeshStandardMaterial|undefined
  let frame:Mesh|undefined,fine:Mesh|undefined,sign:Mesh|undefined
  let released=false
  if(host.length&&host.every(verified)){
    claimed.add(id)
    colliders.push(...residentWalls([host[0]],claimed)[0].walls)
    const k={stone:new Form(),glass:new Form(),metal:new Form(),fine:new Form()}
    entrance(k);road(k);screens(k);prow(k);roof(k)
    const mesh=(f:Form,name:string,roughness:number,metalness:number,shadow=false)=>{
      const m=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name=name;m.receiveShadow=true;m.castShadow=shadow
      g.add(m)
      return m
    }
    stone=mesh(k.stone,'法院 · 雲石與船首',.77,.081,true).material
    glass=mesh(k.glass,'法院 · 三層玻璃',.24,.46,true).material
    glass.emissive.setHex(0xffdaba);glass.emissiveIntensity=.005
    frame=mesh(k.metal,'法院 · 窗框遮陽',.42,.49)
    fine=mesh(k.fine,'法院 · 石縫與百葉',.53,.32)
    const label=new Form()
    edges[3].face(label,10.02,16.88,4.98,6.695,.009,0xffffff)
    const text=mesh(label,'法院 · 中葡院名',.49,.35)
    text.geometry.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    text.material.map=letters();text.material.alphaTest=.34
    sign=text
    sign.visible=frame.visible=fine.visible=false
  }
  return Object.assign(g,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!glass||!stone||!frame||!fine||!sign)return
      const d=Math.hypot(camera.x+1387.35,camera.z-214.88)
      frame.visible=d<(frame.visible?396:362)
      fine.visible=sign.visible=d<(fine.visible?137:122)
      glass.roughness=.24-.105*wet;glass.envMapIntensity=1.45-.62*night
      glass.emissiveIntensity=.005+.124*night
      stone.roughness=.77-.245*wet
    },
    dispose(){
      if(released)return
      released=true
      for(const child of g.children)if(child instanceof Mesh){
        child.geometry.dispose();child.material.map?.dispose();child.material.dispose()
      }
      g.removeFromParent();g.clear();colliders.length=0
    },
  })
}
