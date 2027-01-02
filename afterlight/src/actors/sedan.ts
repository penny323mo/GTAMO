/** The street's cars, cut from one modelled body: aiSim Archer, an invented
 * make from the ASAM OpenMATERIAL 3D examples (MPL-2.0). tools/cars/sedan.py
 * prepares it. The people carrier and the
 * small tall hatchback and the three-box saloon are our own drawings, tools/cars/van.py. The rig, doors, damage and physics stay those of chassis.ts. */
import {BufferGeometry,Color,DataTexture,Float32BufferAttribute,Uint16BufferAttribute} from 'three'
import {chrome,rubber,shell,signs,trim,rail,twoDoors,type Chassis} from './chassis.ts'
import {lettering,registration,type CarStyle} from './car-styles.ts'
import {Surface,type Point} from './mesh.ts'

type Piece={part:'body'|'door'|'doorl'|'wheel';kind:string;p:Float32Array;n:Float32Array;index:Uint16Array}
let pack:Piece[][]|undefined,vans:Piece[][]|undefined,hatches:Piece[][]|undefined,saloons:Piece[][]|undefined
/** A body drawn for this style alone, which needs no reshaping. */
const ownBody=(style:CarStyle)=>style==='mpv'?vans:style==='hatch'?hatches:style==='saloon'||style==='taxi'?saloons:undefined
const packOf=(style:CarStyle)=>ownBody(style)||pack!
export const sedanReady=()=>!!pack
export const vanReady=()=>!!vans
export const hatchReady=()=>!!hatches
export function readSedan(data:ArrayBuffer){
  twoDoors.on=true;plates.clear()
  return pack=unpack(data)
}
export function readVan(data:ArrayBuffer){
  plates.clear()
  return vans=unpack(data)
}
export function readHatch(data:ArrayBuffer){
  plates.clear()
  return hatches=unpack(data)
}
/** An everyday three-box saloon, also the city's taxi. Arrow-shaped cars stay, as the 'electric' few. */
export function readSaloon(data:ArrayBuffer){
  plates.clear()
  return saloons=unpack(data)
}
function unpack(data:ArrayBuffer){
  const size=new DataView(data).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size))) as Record<string,[number,number,number,number]>[]
  const base=4+size
  return head.map(level=>Object.entries(level).map(([key,[at,count,ia,length]])=>{
    const [part,kind]=key.split(':') as [Piece['part'],string]
    return {part,kind,p:Float32Array.from(new Int16Array(data,base+at,count*3),v=>v/8000),
      n:Float32Array.from(new Int8Array(data,base+at+count*6,count*3),v=>v/127),index:new Uint16Array(data,base+ia,length)}
  }))
}
/** Without the file the cars built from code take over, so a failed download never stops a game. */
export async function loadSedan(){
  if(pack)return
  await Promise.all(([['sedan',readSedan],['van',readVan],['hatch',readHatch],['saloon',readSaloon]] as const).map(async ([name,read])=>{
    try{const r=await fetch('./assets/'+name+'.bin');if(r.ok)read(await r.arrayBuffer())}catch{/* see above */}
  }))
}

/** Finish by strip of one small picture: green is roughness, blue is metal. */
const finishes:Record<string,[rough:number,metal:number]>={paint:[.27,.3],trim:[.62,0],chrome:[.24,.9],rubber:[.92,0],cabin:[.85,0],haze:[.8,0],reflector:[.18,.9],rail:[.5,.1],garnet:[.16,.25]}
const strips=Object.keys(finishes)
export function finishPicture(){
  const data=new Uint8Array(strips.length*4)
  strips.forEach((k,i)=>data.set([255,Math.round(finishes[k]![0]*255),Math.round(finishes[k]![1]*255),255],i*4))
  const t=new DataTexture(data,strips.length,1);t.name='car:finish';t.needsUpdate=true
  return t
}
const colours:Record<string,number>={trim:0x15181c,chrome:0xb4bcc2,rubber:0x131416,cabin:0x1b1d20,haze:0x56636a,reflector:0xa9b3ba,glass:0x16242c,cover:0x9fb2bd,front:0xf0f4f6,rear:0xe02418,amber:0xb8661c,garnet:0x5a0b09}

/** The saloon's wheels have two dozen thin blades: in pale metal they read as a white fan. */
const rim=(style:CarStyle,kind:string)=>kind==='chrome'&&!ownBody(style)?0x5e646a:colours[kind]!
// Height of the original roof line along the car, and where each body carries it instead.
const line=(rows:readonly (readonly [number,number])[],z:number)=>{
  if(z<=rows[0]![0])return rows[0]![1]
  for(let i=1;i<rows.length;i++){const [b,v]=rows[i]!,[a,u]=rows[i-1]!;if(z<=b)return u+(v-u)*(z-a)/(b-a)}
  return rows.at(-1)![1]
}
const roof=[[-1.98,.99],[-1.24,1.318],[-1.05,1.384],[-.87,1.394],[-.5,1.422],[.06,1.403],[.25,1.384],[1.15,.95]] as const
const bodies={saloon:{belt:.93,line:[[-1.98,.99],[-1.24,1.35],[-1.05,1.43],[-.87,1.447],[-.5,1.477],[.06,1.462],[.25,1.443],[1.15,.95]]},
  hatch:{belt:.93,line:[[-2.03,.99],[-1.72,1.3],[-1.5,1.42],[-.9,1.48],[-.5,1.495],[.06,1.475],[.25,1.455],[1.15,.95]]},
  mpv:{belt:.93,line:[[-2.03,1.0],[-1.93,1.35],[-1.8,1.56],[-1.5,1.6],[-.5,1.63],[.06,1.6],[.25,1.57],[1.15,.95]]}} as const
export function reshape(style:CarStyle,[x,y,z]:Point):Point{
  if(ownBody(style))return [x,y,z]
  const b=bodies[style==='taxi'||style==='electric'?'saloon':style]
  if(y<=b.belt||z>1.15||z<-2.03)return [x,y,z]
  const from=Math.max(.05,line(roof,z)-b.belt),gain=Math.max(1,(line(b.line,z)-b.belt)/from)
  return [x,b.belt+(y-b.belt)*gain,z]
}

/** Road dirt on a body, 0 to 1: thick along the sill and behind the wheels, a film below the
 * tail window, next to nothing on the doors. Uneven, and the same on every car of one shape. */
export function grime([x,y,z]:Point){
  const noise=.5+.5*Math.sin(x*23+z*9.1)*Math.sin(z*17.3+y*11)*Math.cos(y*29-z*5.7),low=Math.max(0,Math.min(1,(.78-y)/.46))
  const wheel=Math.max(...[1.35,-1.304].map(c=>Math.max(0,1-Math.max(0,Math.hypot(z-c,y-.316)-.37)/.2)))
  const tail=z<-1.9?Math.max(0,1-Math.abs(y-.72)/.5)*.3:0
  return Math.min(1,low*low*(.5+.5*noise)+wheel*.35*(.6+.4*noise)+tail*(.4+.6*noise))
}

type Level=0|1|2
const plates=new Map<Piece[][],{front:number;rear:number}>()
/** Where the bumpers stand behind the two plates. */
export function plateMounts(style:CarStyle='saloon'){
  const own=packOf(style),known=plates.get(own)
  if(known)return known
  let front=0,rear=0
  for(const s of own[0]!)if(s.part==='body'&&(s.kind==='paint'||s.kind==='trim'))for(let i=0;i<s.p.length;i+=3)if(Math.abs(s.p[i]!)<.24){
    const y=s.p[i+1]!,z=s.p[i+2]!
    if(Math.abs(y-.36)<.09)front=Math.max(front,z)
    if(Math.abs(y-.55)<.09)rear=Math.min(rear,z)
  }
  const found={front,rear};plates.set(own,found)
  return found
}
class Skin{
  private p:number[]=[];private n:number[]=[];private c:number[]=[];private uv:number[]=[];private j:number[]=[];private w:number[]=[];private i:number[]=[]
  mounted?:[number,number]
  add(piece:{p:ArrayLike<number>;n:ArrayLike<number>;index:ArrayLike<number>;c?:ArrayLike<number>},kind:string,colour:number,joint:number|undefined,place:(p:Point)=>Point=p=>p,turn=1,at?:number){
    const base=this.p.length/3,t=new Color(colour),u=at??(Math.max(0,strips.indexOf(kind))+.5)/strips.length,e=.004
    for(let k=0;k<piece.p.length;k+=3){
      const a:Point=[piece.p[k]!,piece.p[k+1]!,piece.p[k+2]!],q=place(a)
      let nx=piece.n[k]!*turn,ny=piece.n[k+1]!,nz=piece.n[k+2]!*turn
      const px=place([a[0]+e,a[1],a[2]]),py=place([a[0],a[1]+e,a[2]]),pz=place([a[0],a[1],a[2]+e])
      if(turn===1){
        // Height alone is reshaped, so the slope of that height bends the normal.
        const sy=(py[1]-q[1])/e||1,sz=(pz[1]-q[1])/e,sx=(px[1]-q[1])/e
        nx-=ny*sx/sy;nz-=ny*sz/sy;ny/=sy
      }
      const l=Math.hypot(nx,ny,nz)||1
      this.p.push(...q);this.n.push(nx/l,ny/l,nz/l);this.uv.push(u,.5)
      if(piece.c)this.c.push(piece.c[k]!,piece.c[k+1]!,piece.c[k+2]!)
      else{const d=kind==='paint'||kind==='trim'&&a[1]<.7?grime(a):0;this.c.push(t.r*(1-.5*d),t.g*(1-.55*d),t.b*(1-.64*d))}
      // The nose folds under a head-on blow from the lamps forward.
      const f=joint===undefined?Math.min(1,Math.max(0,(q[2]-1.55)/.6)):0
      this.j.push(joint??0,joint===undefined?2:joint,0,0);this.w.push(1-f,f,0,0)
    }
    for(let k=0;k<piece.index.length;k++)this.i.push(base+piece.index[k]!)
  }
  /** Small fittings drawn from code: the steering wheel, plates and the taxi's box. */
  surface(s:Surface,joint?:number,strip?:number){
    const g=s.geometry(false),from=this.p.length/3
    this.add({p:g.getAttribute('position').array,n:g.getAttribute('normal').array,index:g.index!.array,c:g.getAttribute('color').array},'rail',0,joint,undefined,undefined,strip)
    g.dispose();return [from,this.p.length/3] as [number,number]
  }
  geometry(skinned=true){
    const g=new BufferGeometry();g.setIndex(this.i)
    for(const [name,a,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2],['skinWeight',this.w,4]] as const)if(skinned||n<4)g.setAttribute(name,new Float32BufferAttribute(a,n))
    if(skinned)g.setAttribute('skinIndex',new Uint16BufferAttribute(this.j,4))
    if(this.mounted)g.userData.mounted=this.mounted
    g.computeBoundingBox();g.computeBoundingSphere();return g
  }
}
/** The cream roof of a Macau taxi: a smooth sheet laid over the painted one. */
/** The sheet fits every taxi alike, and measuring the roof under it is slow. */
const roofs=new WeakMap<Piece,{p:number[];n:ArrayLike<number>;index:number[]}>()
function creamRoof(body:Skin,piece:Piece,level:number,fit:(p:Point)=>Point){
  const made=roofs.get(piece)
  if(made){body.add(made as never,'paint',0xf1ead6,0);return}
  const s={p:piece.p.slice(),index:piece.index}
  for(let i=0;i<s.p.length;i+=3)s.p.set(fit([s.p[i]!,s.p[i+1]!,s.p[i+2]!]),i)
  const height=(x:number,z:number)=>{
    let best=0
    for(let i=0;i<s.index.length;i+=3){
      const [a,b,c]=[s.index[i]!*3,s.index[i+1]!*3,s.index[i+2]!*3],d=(s.p[b+2]!-s.p[c+2]!)*(s.p[a]!-s.p[c]!)+(s.p[c]!-s.p[b]!)*(s.p[a+2]!-s.p[c+2]!)
      if(Math.abs(d)<1e-9)continue
      const u=((s.p[b+2]!-s.p[c+2]!)*(x-s.p[c]!)+(s.p[c]!-s.p[b]!)*(z-s.p[c+2]!))/d,v=((s.p[c+2]!-s.p[a+2]!)*(x-s.p[c]!)+(s.p[a]!-s.p[c]!)*(z-s.p[c+2]!))/d
      if(u>-.001&&v>-.001&&u+v<1.001)best=Math.max(best,u*s.p[a+1]!+v*s.p[b+1]!+(1-u-v)*s.p[c+1]!)
    }
    return best
  }
  const nx=level?6:12,nz=level?6:14,p:number[]=[],index:number[]=[]
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const v=j/nz*2-1,u=i/nx*2-1,z=-.36+v*.6,x=u*.55*(1-.1*v**6)
    p.push(x,height(x,z),z)
    if(i&&j){const k=p.length/3-1;index.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1)}
  }
  // The aerial and any missed point must not leave a spike in the sheet.
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const k=j*(nx+1)+i,near=[i?k-1:k+1,i<nx?k+1:k-1,j?k-nx-1:k+nx+1,j<nz?k+nx+1:k-nx-1].map(q=>p[q*3+1]!).sort((a,b)=>a-b),middle=(near[1]!+near[2]!)/2
    if(Math.abs(p[k*3+1]!-middle)>.025)p[k*3+1]=middle
  }
  for(let k=1;k<p.length;k+=3)p[k]!+=level?.02:.015
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(index);g.computeVertexNormals()
  const sheet={p,n:g.getAttribute('normal').array,index};roofs.set(piece,sheet)
  body.add(sheet,'paint',0xf1ead6,0);g.dispose()
}
/** Body, glass and lamps for one paint and body style. Level 1 is for cars some way off. */
export function sedan(level:Level,rig:Chassis,paint:number,style:CarStyle,blank=false){
  const pieces=packOf(style)[level]!,body=new Skin(),glass=new Skin(),lamps=new Skin(),fit=(p:Point)=>reshape(style,p)
  const {front,rear}=plateMounts(style)
  for(const s of pieces){
    if(s.part==='wheel'){
      const k=rig.d.radius*1.03/.353
      for(const w of rig.wheels)body.add(s,s.kind,rim(style,s.kind),w.index,([x,y,z])=>[w.point[0]+x*w.side,w.point[1]+y*k,w.point[2]+z*k*w.side],w.side)
      continue
    }
    const to=s.kind==='glass'||s.kind==='cover'?glass:/front|rear|amber/.test(s.kind)?lamps:body
    to.add(s,s.kind,s.kind==='paint'?paint:colours[s.kind]!,s.part==='door'?1:s.part==='doorl'?rig.leftIndex:undefined,fit)
  }
  if(style==='taxi')creamRoof(body,pieces.find(s=>s.kind==='paint'&&s.part==='body')!,level,fit)
  const wheel=new Surface(),q:Point[]=Array.from({length:level?9:17},(_,i)=>{const t=i*Math.PI*2/(level?8:16);return [-.409+.164*Math.sin(t),.921+.161*Math.cos(t),.48+.04*Math.cos(t)]})
  rail(wheel,rubber,q,.015,level?4:6);wheel.tube(trim,[-.55,.922,.48],[-.27,.922,.48],.019)
  body.surface(wheel,rig.steeringIndex)
  const tags=new Surface(),text=registration(paint,style)
  for(const [end,y,z] of [[1,.36,front],[-1,.55,rear]] as const){
    shell(tags,style==='taxi'?0x15181b:0x111315,[0,y,z+end*.012],[.5,.118,.02],.006)
    if(!blank)lettering(tags,text,0xf2f0e6,[0,y,z+end*.0235],end,.062,.07,.0052)
  }
  const at=body.surface(tags)
  body.mounted=at
  if(style==='taxi'){
    const box=new Surface(),sign=new Surface(),low=ownBody(style)?.018:0
    shell(box,chrome,[0,1.492-low,-.36],[.62,.04,.2],.012);body.surface(box)
    shell(sign,0xd9c98f,[0,1.569-low,-.36],[.58,.13,.15],.02)
    for(const end of signs)lettering(sign,'TAXI',0x14100a,[0,1.569-low,-.36+end*.079],end,.112,.078,.0085)
    lamps.surface(sign,0)
  }
  return {body:body.geometry(),windows:glass.geometry(),lamps:lamps.geometry()}
}

// The kerbside material picture has eight strips of its own.
const kerb:Record<string,number>={paint:1,trim:0,chrome:1,rubber:3,cabin:3,haze:3,reflector:1,garnet:1,rail:0,glass:4,cover:4,front:7,rear:5,amber:6}
/** The same car standing at the kerb: paint, fittings and glass for the shared parked batches. */
export function parkedSedan(quality:0|1|2,style:CarStyle){
  const pieces=packOf(style)[2-quality]!,coat=new Skin(),trims=new Skin(),glass=new Skin(),fit=(p:Point)=>reshape(style,p),{front,rear}=plateMounts(style)
  const strip=(kind:string)=>(kerb[kind]!+.5)/8
  for(const s of pieces){
    if(s.part==='wheel'){
      for(const [x,z] of [[.768,1.35],[-.768,1.35],[.768,-1.304],[-.768,-1.304]] as const){const e=Math.sign(x);trims.add(s,s.kind,rim(style,s.kind),0,([a,b,c])=>[x+a*e,.316+b*.922,z+c*.922*e],e,strip(s.kind))}
      continue
    }
    // Past the closest tier there is no transparent draw: the panes turn solid.
    const clear=s.kind==='glass'&&quality>0||s.kind==='cover'
    ;(s.kind==='paint'?coat:clear?glass:trims).add(s,s.kind,s.kind==='paint'?0xffffff:colours[s.kind]!,0,fit,1,strip(s.kind))
  }
  const back=new Surface()
  for(const [end,y,z] of [[1,.36,front],[-1,.55,rear]] as const)shell(back,0x0a0d10,[0,y,z+end*.012],[.5,.118,.02],.006)
  trims.surface(back,0,strip('rail'))
  return {coat:coat.geometry(false),trim:trims.geometry(false),glass:quality?glass.geometry(false):undefined}
}
/** The tail lamps once more, for the driver's foot on the brake. */
export function tailLamps(style:CarStyle){
  const lamps=new Skin()
  for(const s of packOf(style)[1]!)if(s.kind==='rear')lamps.add(s,'rail',0xff3a22,0,p=>{const [x,y,z]=reshape(style,p);return [x,y,z-.004]})
  return lamps.geometry(false)
}
