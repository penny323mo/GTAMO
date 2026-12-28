/** 亞馬喇前地 • original transfer islands. Metric data © OpenStreetMap
 * contributors, ODbL. Source conflicts and estimates in design/roma/ferreira-station.md. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  ShapeUtils,SRGBColorSpace,Vector2,type Texture,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import {distance,projectToSegment,type Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,tau,type V} from './furnish-form.ts'
import {addOuterStops,paintOuterStops} from './amaral-stops.ts'
import {atlasHeight,outerTop,paintPosters,platformHeight} from './amaral-info.ts'
import {covers,frontage,islands,markers,runs} from './ferreira-stops.ts'

const steel=0x859396,light=0xd5d6cb,iron=0x394345,soot=0x293236,tile=0x988a7d
const boards=[...Object.keys(markers),'F']
const fixtures:Record<string,number[]>={A:[1,3,5],B:[3,5],C:[1,6],D:[1,2,8],E:[11,12]}
function matches(data:Scenery){
  const same=(a:Point[],b:Point[])=>a.length===b.length&&a.every(([x,z],i)=>x===b[i][0]&&z===b[i][1])
  return Object.entries(covers).every(([id,q])=>{
    const parts=data.buildings.filter(b=>b.id===+id)
    return parts.length&&parts.every(b=>b.kind==='yes'&&b.base===0&&b.height==null&&b.levels==null&&
      b.heightSource==='unknown'&&same(b.points,q))
  })&&Object.entries(frontage).every(([id,q])=>{
    const roads=data.roads.filter(r=>r.id===+id)
    return roads.length&&roads.every(r=>r.kind==='service'&&r.width===3.8&&r.oneway&&r.access==='no'&&
      !r.tunnel&&!r.bridge&&!r.layer&&same(r.points,q)&&r.nodes.every(id=>data.altitude.get(id)===0))
  })
}
export type Kit={land:Form;roof:Form;glass:Form;steel:Form;lit:Form;near:Form;signs:Form;uv:number[];walls:Obstacle[]}
const pos=([x,z]:Point,y:number):V=>[x,y,z]
const mid=(a:Point,b:Point):Point=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5]
function basis(a:Point,b:Point){
  const len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  const at=(t:number,y:number,d=0):V=>[a[0]+t*u-d*v,y,a[1]+t*v+d*u]
  const slab=(f:Form,l:number,r:number,lo:number,hi:number,s:number,w:number,c:number)=>{
    const [p,q,j,k]=[at(l,lo,s),at(r,lo,s),at(l,hi,s),at(r,hi,s)]
    const [x,z,h,g]=[at(l,lo,w),at(r,lo,w),at(l,hi,w),at(r,hi,w)]
    f.quad(x,z,g,h,c);f.quad(q,p,j,k,c)
    f.quad(p,x,h,j,c,.84);f.quad(z,q,k,g,c,.84)
    f.quad(h,g,k,j,c,1.09);f.quad(x,p,q,z,c,.61)
  }
  const solid=(kit:Kit,t:number,d:number,width:number,depth:number,height:number,base=0)=>{
    const [x,,z]=at(t,0,d)
    kit.walls.push({x,z,width,depth,height,base,yaw:-Math.atan2(v,u)})
  }
  return {at,len,u,v,slab,solid}
}
export type Frame=ReturnType<typeof basis>
function kerb(k:Kit,p:Point[],colour:number){
  const outline=p.map(([x,z])=>new Vector2(x,z))
  const verts=p.map(q=>k.land.vertex(pos(q,.012),colour))
  for(const [a,b,c] of ShapeUtils.triangulateShape(outline,[])){
    k.land.tri(verts[a],verts[c],verts[b])
  }
  const side=ShapeUtils.isClockWise(outline)?-1:1
  const legs=p.map((a,i)=>basis(a,p[(i+1)%p.length]))
  const turns=legs.map(({u,v},i)=>{
    const prev=legs[(i+legs.length-1)%legs.length]
    return side*(prev.u*v-prev.v*u)/(1+prev.u*u+prev.v*v)
  })
  for(const [i,{at,len}] of legs.entries()){
    k.land.quad(at(0,-.034),at(len,-.034),at(len,.014),at(0,.014),tile)
    // Carry the inset around each bend. Square terminations at the two
    // acute tips would otherwise extend into the outside bus lanes.
    const l=turns[i],r=turns[(i+1)%p.length]
    const band=(f:Form,cut:number,d:number,w:number,y:number,c:number)=>{
      const a=(s:number)=>at(cut+l*s,y,side*s),b=(s:number)=>at(len-cut-r*s,y,side*s)
      f.quad(a(d),b(d),b(w),a(w),c)
    }
    band(k.land,0,.002,.145,.016,0xc7c3b6)
    if(len>2){
      band(k.steel,.11,.19,.25,.019,0xe6bd53)
      for(let t=.25+Math.max(l*.17,0);t<len-.3-Math.max(r*.17,0);t+=.55){
        const a=(s:number)=>at(s,.023,side*.03),b=(s:number)=>at(s,.023,side*.17)
        k.near.quad(a(t),a(t+.028),b(t+.028),b(t),0x79746b)
      }
    }
  }
}

// One atlas for the individually coloured bay plates and bilingual fascia.
// The platform letter remains legible when a route or operator changes.
function atlas(data:Scenery):Texture{
  if(typeof document==='undefined'){
    const t=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
    t.needsUpdate=true;return t
  }
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=atlasHeight
  const c=canvas.getContext('2d')!
  c.fillStyle='#233239';c.fillRect(0,0,1024,768)
  c.textAlign='center';c.textBaseline='middle'
  boards.forEach((name,j)=>{
    const x=(j%4)*256,y=Math.floor(j/4)*160
    c.fillStyle='#'+runs[name[0]].tint.toString(16).padStart(6,'0')
    c.fillRect(x+1,y+1,254,158)
    c.fillStyle='#fffcf1';c.beginPath();c.arc(x+128,y+80,73,0,tau);c.fill()
    c.fillStyle='#1e3038';c.font='900 93px sans-serif'
    c.fillText(name,x+128,y+84,130)
  })
  // The sixteenth cell holds a non-operational city information panel.
  c.fillStyle='#f4eee8';c.fillRect(768,480,256,160)
  c.fillStyle='#a81e35';c.fillRect(768,480,256,46)
  c.fillStyle='#fff9ed';c.font='bold 28px sans-serif';c.fillText('亞馬喇前地',896,503)
  c.fillStyle='#234964';c.font='bold 40px sans-serif';c.fillText('M172',896,562)
  c.font='bold 21px sans-serif';c.fillText('Pç. Ferreira do Amaral',896,608)
  c.fillStyle='#fefefa';c.font='bold 67px sans-serif'
  c.fillText('亞 馬 喇 前 地',521,679)
  c.font='bold 29px sans-serif';c.fillText('PRAÇA DE FERREIRA DO AMARAL',518,737)
  c.fillStyle='#f8c94a';c.font='900 48px sans-serif';c.fillText('M172',104,705)
  c.fillRect(192,662,4,89);c.fillRect(856,662,4,89)
  c.font='bold 43px sans-serif';c.fillText('巴士',936,706)
  paintPosters(c,data.roads)
  paintOuterStops(c)
  const tex=new CanvasTexture(canvas)
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=2
  return tex
}
function label(k:Kit,a:V,b:V,c:V,d:V,index=-1){
  const x=index<0?0:index%4*256,y=index<0?640:index>=16?outerTop:Math.floor(index/4)*160
  const u=(x+4)/1024,v=(x+(index<0?1020:252))/1024
  const low=1-(y+(index<0||index>=16?124:156))/platformHeight,hi=1-(y+4)/platformHeight
  k.signs.quad(a,b,c,d,0xffffff)
  k.uv.push(u,low,v,low,v,hi,u,hi)
}
function hanging(k:Kit,f:Frame,t:number,key:string){
  const {slab,at}=f
  slab(k.steel,t-.045,t+.045,2.27,2.79,-.422,.422,iron)
  for(const s of [-1,1]){
    const p=(d:number,y:number)=>at(t+s*.05,y,-s*d)
    label(k,p(-.403,2.285),p(.403,2.285),p(.403,2.77),p(-.403,2.77),boards.indexOf(key))
    k.steel.pipe(at(t,2.78,.265*s),at(t,3.085,.265*s),.021,.021,iron,4,false)
  }
}
function queue(k:Kit,f:Frame,t:number,d:number,tint:number){
  const {at,slab,solid}=f
  // Low stainless queue hoop, with rounded corners and two anchor shoes.
  const rail=(x:number,y:number)=>at(t+x,y,d)
  k.steel.line([rail(.25,.011),rail(.25,.79),rail(.28,.87),rail(.36,.9),
    rail(1.57,.9),rail(1.65,.87),rail(1.68,.79),rail(1.68,.011)],.035,light,6)
  solid(k,t+.965,d,1.50,.087,.93)
  for(const x of [.25,1.68])k.near.pipe(rail(x,.015),rail(x,.087),.091,.071,iron,6)
  k.near.pipe(rail(.25,.36),rail(1.68,.36),.021,.021,steel,5,false)
  // A projecting, double-sided timetable case beside the support.
  slab(k.steel,t-.92,t-.09,.16,1.97,d-.068,d+.068,iron)
  solid(k,t-.505,d,.83,.14,1.81,.16)
  for(const side of [-1,1]){
    const p=(x:number,y:number)=>at(t-.505+side*x,y,d+side*.087)
    label(k,p(-.386,1.43),p(.386,1.43),p(.386,1.93),p(-.386,1.93),15)
    slab(k.near,t-.881,t-.138,.24,1.394,d+side*.071,d+side*.078,light)
    slab(k.near,t-.881,t-.138,1.278,1.394,d+side*.079,d+side*.083,tint)
    for(let j=0;j<7;j++){
      const y=.33+j*.127
      k.near.quad(p(-.327,y),p(.312,y),p(.312,y+.026),p(-.327,y+.026),iron)
    }
  }
}
function route(k:Kit,key:string){
  const {axis,posts}=runs[key]
  let total=0
  const pieces=axis.slice(1).map((p,i)=>{
    const f=basis(axis[i],p),start=total
    total+=f.len
    return {...f,start}
  })
  const span=(t:number)=>pieces.find(q=>q.start+q.len>=t)??pieces[pieces.length-1]
  // Offset the meeting point of each pair of slopes so no sky slits appear
  // at the changing bearings of the western islands.
  function knot(i:number,y:number,d:number):V{
    const a=pieces[Math.max(0,i-1)],b=pieces[Math.min(i,pieces.length-1)]
    const z=d/(1+a.u*b.u+a.v*b.v)
    return [axis[i][0]-z*(a.v+b.v),y,axis[i][1]+z*(a.u+b.u)]
  }
  for(const [i,f] of pieces.entries()){
    const band=(y:number,d:number,h:number,e:number,colour:number)=>{
      k.roof.quad(knot(i,y,d),knot(i+1,y,d),knot(i+1,h,e),knot(i,h,e),colour)
    }
    band(3.03,-.9,3.03,.9,0x4e595b)
    for(const s of [-1,1]){
      band(3.03,.9*s,3.186,.9*s,0x889494)
      band(3.186,.9*s,3.149,0,0x425359)
      band(3.052,.904*s,3.084,.904*s,0x26353b)
    }
    if(i===0||i===pieces.length-1){
      const end=(t:number)=>k.roof.quad(f.at(t,3.03,-.9),f.at(t,3.03,.9),f.at(t,3.18,.9),f.at(t,3.18,-.9),steel)
      if(i===0)end(0)
      if(i===pieces.length-1)end(f.len)
    }
    for(let j=.54;j<f.len-.22;j+=1.16){
      f.slab(k.steel,j-.022,j+.022,2.982,3.034,-.885,.885,iron)
      for(const s of [-1,1]){
        k.near.pipe(f.at(j,3.155,0),f.at(j,3.19,s*.88),.015,.015,steel,4,false)
      }
    }
  }
  for(const [i,[t,d]] of posts.entries()){
    const f=span(t),l=t-f.start,{at,slab}=f
    k.roof.pipe(at(l,-.025,d),at(l,3.063,d),.094,.081,steel,8,false)
    f.solid(k,l,d,.189,.189,3.04)
    slab(k.steel,l-.088,l+.088,2.895,2.998,-.868,.868,iron)
    for(const s of [-1,1])k.steel.pipe(at(l,2.58,d),at(l,2.932,s*.69),.036,.036,steel,4,false)
    k.near.pipe(at(l,.028,d),at(l,.228,d),.131,.119,iron,8)
    k.near.pipe(at(l,2.43,d),at(l,2.55,d),.107,.107,light,8)
    if(fixtures[key]?.includes(i))queue(k,f,l,d,runs[key].tint)
    const side=d>0?-1:1
    if(i%2===0)slab(k.lit,l-.052,l+.052,2.862,2.894,side*.36-.36,side*.36+.36,0xffeabe)
  }
  // Use the nearest measured chainage. Set hangers clear of uprights.
  const stops=Object.entries(markers).filter(([name])=>name[0]===key)
  const positions=stops.map(([name,[,point]])=>{
    const segments=pieces.map((f,i)=>{
      const p=projectToSegment(...point,axis[i],axis[i+1])
      return {s:f.start+p.t*f.len,dist:p.distance}
    })
    return [name,segments.sort((a,b)=>a.dist-b.dist)[0].s] as const
  })
  if(key==='F')hanging(k,pieces[0],1.92,'F')
  for(const [name,s] of positions){
    let t=Math.max(.22,Math.min(total-.22,s))
    for(const [pos] of posts)if(Math.abs(t-pos)<.48)t=pos+(t>pos?.48:-.48)
    const f=span(t)
    hanging(k,f,t-f.start,name)
  }
  const long=pieces.reduce((u,v)=>u.len>v.len?u:v)
  for(const sign of [-1,1]){
    const p=(t:number,y:number)=>long.at(long.len*.5+sign*t,y,sign*.914)
    long.slab(k.steel,long.len/2-1.34,long.len/2+1.34,2.88,3.203,sign*.853,sign*.91,iron)
    label(k,p(-1.32,2.886),p(1.32,2.886),p(1.32,3.194),p(-1.32,3.194))
  }
}

// Two low, inclined covers over the transfer islands. Their footprint is
// inset for walking clearance. Nothing here unlocks the underground route.
function cover(k:Kit,id:number){
  const [a,b,c,d]=covers[id],east=id===826813133
  const f=basis(mid(a,east?b:d),mid(c,east?d:b)),{at,slab}=f
  const l=.29,r=f.len-.29,w=distance(a,east?b:d)/2-.235
  slab(k.land,l,r,.005,.41,-w,w,0x776e62)
  slab(k.steel,l-.04,r+.04,.375,.48,-w-.046,w+.046,light)
  slab(k.steel,l+.05,r-.05,.47,.55,-w+.045,w-.045,soot)
  const span=(s:number)=>l+(r-l)*s
  const roof=(s:number)=>3.56-2.45*s
  const v=(s:number,q:number,h=0):V=>at(span(s),roof(s)+h-Math.abs(q)*.19,q*w)
  for(let j=0;j<6;j++){
    const s=j/6,t=(j+1)/6
    f.solid(k,(span(s)+span(t))*.5,0,(r-l)/6,2*w,roof((s+t)*.5))
    for(const side of [-1,1]){
      k.glass.quad(v(s,0),v(t,0),v(t,side),v(s,side),(j+(side<0?1:0))%2?0x95bab5:0x759fa2)
      const base=(u:number)=>at(span(u),.495,w*side)
      k.glass.quad(base(s),base(t),v(t,side),v(s,side),0x6b9495)
      k.steel.pipe(v(s,side),v(t,side),.047,.047,light,5,false)
      k.steel.pipe(base(s),v(t,side),.057,.055,iron,5,false)
      k.steel.pipe(v(s,side),base(t),.039,.039,steel,5,false)
      k.near.pipe(v(s,side,.035),v(t,0,.035),.023,.023,light,4,false)
      if(j%2===0)k.lit.pipe(at(span(s),.58,side*(w-.10)),at(span(t),.58,side*(w-.10)),.026,.026,0xffecbd,4,false)
    }
    k.roof.pipe(v(s,0,.014),v(t,0,.014),.049,.049,steel,6,false)
  }
  for(let j=0;j<=6;j++){
    const s=j/6
    for(const side of [-1,1]){
      k.steel.pipe(v(s,0,.02),v(s,side,.02),.032,.032,steel,6,false)
      k.steel.pipe(at(span(s),.42,w*side),v(s,side),.037,.037,steel,6,false)
    }
  }
  for(const i of [0,1]){
    for(const side of [-1,1]){
      k.glass.quad(at(span(i),.43),at(span(i),.43,w*side),v(i,side),v(i,0),0x749091)
      k.roof.pipe(at(span(i),.4,side*w),v(i,side),.068,.068,steel,6,false)
      k.roof.pipe(v(i,side),v(i,0),.065,.065,light,6,false)
    }
    k.near.pipe(at(span(i),.38),v(i,0),.05,.05,light,6,false)
  }
  for(let i=0;i<9;i++){
    const t=span((i+.5)/9)
    slab(k.near,t-.031,t+.031,.55,.596,-w+.17,w-.17,steel)
  }
}

function mast(k:Kit,x:number,z:number,h:number){
  k.walls.push({x,z,width:.39,depth:.39,height:h,yaw:0})
  k.roof.pipe([x,0,z],[x,h,z],.19,.113,steel,9,false)
  k.steel.column(x,z,[[.018,.22],[.91,.22],[1.1,.17]],iron,8)
  k.roof.column(x,z,[[h-.15,.28],[h+.075,.29],[h+.12,.22]],iron,8)
  for(let j=0;j<8;j++){
    const [u,v]=[Math.cos(tau*j/8),Math.sin(tau*j/8)]
    const f=basis([x,z],[x+u,z+v])
    f.slab(k.roof,.23,1.24,h-.058,h+.066,-.058,.058,steel)
    f.slab(k.steel,.85,1.44,h-.171,h-.056,-.28,.28,iron)
    f.slab(k.lit,.881,1.407,h-.186,h-.17,-.25,.25,0xffedc2)
    k.near.pipe(f.at(.42,h-.037),f.at(.13,h-.74),.026,.026,steel,5,false)
  }
}

// Riveted shelter vending recess, based on the location and colours in the
// March view. No commercial product, poster, ticket sales or operator logo.
function kiosk(k:Kit){
  const f=basis([-861.54,-354.69],[-860.54,-354.55])
  f.slab(k.steel,-.63,.63,.025,2.01,-.425,.425,0x1e9bb5)
  f.slab(k.steel,-.57,.57,2.01,2.13,-.4,.40,light)
  f.solid(k,0,0,1.27,.86,2.13)
  for(const s of [-1,1]){
    f.slab(k.steel,-.57,.57,.54,1.72,s*.425,s*.458,soot)
    for(let i=0;i<3;i++){
      const h=.76+i*.36
      f.slab(k.lit,-.45,.13,h-.023,h,s*.458,s*.471,0xbce6ee)
      for(let j=0;j<6;j++){
        const l=-.41+j*.09
        f.slab(k.near,l,l+.061,h,h+.123,s*.46,s*.48,[0xc8594b,0xe2c869,0x8ea6d6][(j+i)%3])
      }
    }
    f.slab(k.near,.23,.46,1.09,1.43,s*.46,s*.476,steel)
    f.slab(k.lit,.26,.43,1.32,1.4,s*.476,s*.48,0x8ad6d3)
    f.slab(k.near,-.38,.06,.27,.426,s*.43,s*.455,soot)
    k.steel.pipe(f.at(s*.71,1.99),f.at(0,2.29),.034,.034,light,5,false)
  }
}

export function createFerreiraStation(data:Scenery){
  const root=new Group(),mid=new Group(),near=new Group()
  root.name='亞馬喇前地 · M172'
  const walls:Obstacle[]=[],claimed=new Set<number>()
  const materials:MeshStandardMaterial[]=[],meshes:Mesh[]=[]
  let texture:Texture|undefined,released=false
  if(matches(data)){
    const k:Kit={land:new Form(),roof:new Form(),glass:new Form(),steel:new Form(),
      lit:new Form(),near:new Form(),signs:new Form(),uv:[],walls}
    for(const [id,p] of Object.entries(islands))kerb(k,p,+id%2?0xa29484:0xac9f93)
    for(const key of Object.keys(runs))route(k,key)
    for(const id of Object.keys(covers)){cover(k,+id);claimed.add(+id)}
    mast(k,-888,-331,15.8);mast(k,-861,-332,16.3)
    kiosk(k)
    addOuterStops(data,k,basis,label)
    texture=atlas(data)
    texture.repeat.y=platformHeight/atlasHeight
    texture.offset.y=1-texture.repeat.y
    texture.updateMatrix()
    const bind=(parent:Group,f:Form,label:string,roughness:number,metalness:number,shade:boolean)=>{
      const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness})
      const obj=new Mesh(f.geometry(),mat)
      obj.name='M172 · '+label;obj.receiveShadow=true;obj.castShadow=shade
      materials.push(mat);meshes.push(obj);parent.add(obj)
      return obj
    }
    bind(root,k.land,'islands',.81,.03,false)
    bind(root,k.roof,'canopies',.55,.38,true)
    const glass=bind(root,k.glass,'glass',.26,.37,false).material
    glass.transparent=true;glass.opacity=.79;glass.forceSinglePass=true
    bind(mid,k.steel,'fittings',.45,.42,true)
    const lamps=bind(mid,k.lit,'lamps',.42,.11,false).material
    lamps.emissive.setHex(0xffebbc)
    const signs=bind(mid,k.signs,'signs',.64,.07,false)
    signs.geometry.setAttribute('uv',new Float32BufferAttribute(k.uv,2))
    signs.material.map=signs.material.emissiveMap=texture
    signs.material.emissive.setHex(0xffffff)
    bind(near,k.near,'details',.51,.33,true)
    root.add(mid,near)
    mid.visible=near.visible=false
  }
  return Object.assign(root,{claimed:claimed as ReadonlySet<number>,colliders:walls,
    update(camera:Vector3,night:number,wet:number){
      if(released||!materials.length)return
      const d=Math.hypot(camera.x+877,camera.z+353)
      mid.visible=d<(mid.visible?354:320)
      near.visible=d<(near.visible?135:110)
      const [land,roof,glass,steel,lamps,signs]=materials
      land.roughness=.81-.42*wet;land.color.setScalar(1-.23*wet)
      roof.roughness=.55-.22*wet;glass.roughness=.26-.145*wet;steel.roughness=.45-.18*wet
      lamps.emissiveIntensity=.07+night*2.18
      signs.emissiveIntensity=.14+night*.72
    },
    dispose(){
      if(released)return
      released=true
      for(const m of meshes)m.geometry.dispose()
      for(const m of materials)m.dispose()
      texture?.dispose()
      materials.length=0;meshes.length=0;walls.length=0
      mid.clear();near.clear();root.removeFromParent();root.clear()
    }})
}
