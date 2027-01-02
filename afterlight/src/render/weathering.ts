/** What a wet, salty city does to paint and render: blotches, runs under ledges,
 * splashed dirt at the foot and dust on top. Worked out from where a surface
 * stands, so it needs no picture of its own and never repeats shop by shop. */
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace,type MeshStandardMaterial,type Texture} from 'three'
import type {Node,TextureNode} from 'three/webgpu'
import {nodesOf} from '../roma/shop-depth.ts'

const size=256
/** Seamless value noise with its own cell counts along and up the sheet. */
export function seamless(nx:number,ny:number,seed:number){
  let n=seed;const r=()=>(n=n*16807%2147483647)/2147483647,v=Float32Array.from({length:nx*ny},r),s=(t:number)=>t*t*(3-2*t)
  return (x:number,y:number)=>{
    const a=x*nx,b=y*ny,i=Math.floor(a),j=Math.floor(b),u=s(a-i),w=s(b-j),at=(p:number,q:number)=>v[(q%ny)*nx+p%nx]!
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-w)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*w
  }
}
/** Water marks: each begins sharply under a ledge or a pipe, wanders a little and
 * thins out on its way down. Rows go up the wall. */
function runs(){
  const out=new Float32Array(size*size);let n=733;const r=()=>(n=n*16807%2147483647)/2147483647
  for(let k=0;k<74;k++){
    // They come in families below the same sill.
    const family=k%5?undefined:r(),x0=(family??r())*size,top=Math.floor(r()*size),wide=.7+r()*r()*4.2,long=18+r()*r()*120,dark=.35+r()*.65,lean=(r()-.5)*.03
    for(let d=-2;d<long;d++){
      const fall=d<0?.5+d*.25:Math.pow(1-d/long,1.35),w=wide*(.75+.5*d/long),x=x0+lean*d
      for(let i=Math.floor(x-w-1);i<=x+w+1;i++){
        const e=Math.max(0,1-Math.abs(i-x)/(w+.6)),at=((top-d+size*4)%size)*size+((i%size)+size)%size
        out[at]=Math.min(1,out[at]!+dark*fall*Math.min(1,e*1.6)*(d<0?.4:1))
      }
    }
  }
  return out
}
/** Red: soft blotches. Green: long thin runs. Blue: fine specks and scuffs. */
export function weatherSheet(){
  const a=[seamless(5,5,71),seamless(13,13,19),seamless(37,37,5)],b=runs(),c=[seamless(64,64,7),seamless(128,128,77)]
  const data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size
    data.set([255*(a[0]!(x,y)*.5+a[1]!(x,y)*.32+a[2]!(x,y)*.18),255*b[j*size+i]!,255*(c[0]!(x,y)*.5+c[1]!(x,y)*.5),255],(j*size+i)*4)
  }
  const t=new DataTexture(data,size,size);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4
  t.name='city weather';t.needsUpdate=true;return t
}
let sheet:DataTexture|undefined
/** A photograph of trowelled concrete, laid over every weathered wall at its true size once it has
 * arrived. Only its grain is used: the same picture, blurred, is divided out again. */
let coat:TextureNode|undefined,photo:Texture|undefined
const plain=()=>{const t=new DataTexture(new Uint8Array([128,128,128,255]),1,1);t.colorSpace=SRGBColorSpace;t.needsUpdate=true;return t}
export function plaster(t:Texture|undefined){photo=t;if(coat&&t)coat.value=t}
/** The sums behind a surface, one set for each kind of it. The engine knows a shader
 * again by the very nodes it was made of: a fresh set for every shop sign means a
 * fresh shader for every shop sign, built while the picture waits. Nothing in a set
 * may belong to one material. */
const sums=new Map<string,object>()
function alike<M extends MeshStandardMaterial>(m:M,kind:string,make:()=>object):M{
  let set=sums.get(kind);if(!set)sums.set(kind,set=make())
  return Object.assign(m,set)
}
/** amount: 1 for bare render, less for things that are washed. foot: how much of the splashed band it takes.
 * indoors: the darkest of its painted walls stand between rooms, where no rain runs down. */
export function weather<M extends MeshStandardMaterial>(m:M,amount=1,foot=1,indoors=false):M{
  const t=nodesOf()
  if(!t||typeof document==='undefined')return m
  return alike(m,`weather ${amount} ${foot} ${indoors}`,()=>{
  sheet??=weatherSheet()
  const p=t.positionWorld,n=t.normalWorldGeometry,flat=t.smoothstep(.55,.8,n.y.abs())
  const along=p.x.mul(n.z).sub(p.z.mul(n.x)),uv=t.mix(t.vec2(along,p.y),p.xz,flat)
  const wide=t.texture(sheet,uv.mul(1/7.3)).r,near=t.texture(sheet,uv.mul(1/1.7)),runs=t.texture(sheet,t.vec2(along.mul(1/3.1),p.y.mul(1/11))).g
  const upright=flat.oneMinus()
  const on=t.vec2(along,p.y).mul(1/2.3),skin=coat??=t.texture(photo??plain())
  const trowel=(skin.sample(on) as Node<'vec4'>).g.div((skin.sample(on).level(t.float(6)) as Node<'vec4'>).g.max(.02)).clamp(.55,1.5)
  const blotch=t.smoothstep(.46,.78,wide.mul(.72).add(near.r.mul(.28)))
  const run=t.smoothstep(.06,.9,runs).mul(upright)
  const splash=t.smoothstep(1.15,0,p.y.sub(near.r.mul(.7)).add(.15)).mul(upright).mul(foot)
  const open=indoors?t.smoothstep(.09,.13,t.attribute<'vec3'>('color','vec3').g):t.float(1)
  const speck=t.smoothstep(.72,.9,near.b)
  const dirt:Node<'float'>=t.min(1,blotch.mul(.34).mul(open.mul(.7).add(.3)).add(run.mul(.2).mul(open)).add(splash.mul(.55).mul(open)).add(speck.mul(.12)).add(flat.mul(.16))).mul(amount).toVar()
  const shade=t.mix(t.vec3(1),t.vec3(.40,.36,.30),dirt).mul(t.mix(t.float(1),t.mix(t.float(.93),t.float(1.07),wide),amount)).mul(t.mix(t.float(1),trowel,upright.mul(Math.min(1,amount*1.1)*.55)))
  return {colorNode:t.materialColor.mul(shade),roughnessNode:t.min(1,t.materialRoughness.add(dirt.mul(.3)))}
  })
}
const chips=256
/** Crushed stone rolled into tar. Every chip has its own grey, a dark gap round
 * it and, now and then, a pale face. Red: brightness, .5 for the middle. */
export function aggregateSheet(){
  const n=46,cell=chips/n,data=new Uint8Array(chips*chips*4);let k=97;const r=()=>(k=k*16807%2147483647)/2147483647
  const stones=Array.from({length:n*n},()=>({x:r()*.8+.1,y:r()*.8+.1,tone:r(),size:.55+r()*.45}))
  for(let j=0;j<chips;j++)for(let i=0;i<chips;i++){
    const x=i/cell,y=j/cell,a=Math.floor(x),b=Math.floor(y);let best=9,next=9,stone=stones[0]!
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){
      const o=stones[((b+q+n)%n)*n+(a+p+n)%n]!,d=Math.hypot(a+p+o.x-x,b+q+o.y-y)/o.size
      if(d<best){next=best;best=d;stone=o}else if(d<next)next=d
    }
    const gap=Math.max(0,1-(next-best)/.28),face=stone.tone>.93?.34:(stone.tone-.46)*.44
    data.set([255*Math.max(0,Math.min(1,.55+face-gap*.36)),0,0,255],(j*chips+i)*4)
  }
  const t=new DataTexture(data,chips,chips);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8
  t.name='city aggregate';t.needsUpdate=true;return t
}
let stones:DataTexture|undefined
/** A road up close is stones, and from afar it is the many shades it was laid and relaid in. */
export function rolled<M extends MeshStandardMaterial>(m:M):M{
  const t=nodesOf()
  if(!t||typeof document==='undefined')return m
  return alike(m,'rolled',()=>{
  sheet??=weatherSheet();stones??=aggregateSheet()
  const p=t.positionWorld.xz,turned=t.vec2(p.x.mul(.8).sub(p.y.mul(.6)),p.x.mul(.6).add(p.y.mul(.8)))
  const fine=t.texture(stones,p.mul(1/.62)).r,coarse=t.texture(stones,turned.mul(1/.97)).r
  const grain=fine.mul(.55).add(coarse.mul(.45)).sub(.5)
  const broad=t.texture(sheet,turned.mul(1/31)).r,near=t.texture(sheet,p.mul(1/5.3)).r
  const shade=grain.mul(1.5).add(1).mul(t.mix(t.float(.84),t.float(1.16),t.smoothstep(.3,.7,broad))).mul(t.mix(t.float(.93),t.float(1.07),near))
  return {colorNode:t.materialColor.mul(shade)}
  })
}
/** A wood seen from afar: one coat over the tree tops, heaped and hollowed like crowns.
 * Within `reach` of the eye, where single trees stand, it sinks below the ground,
 * though no deeper: tunnels run there. */
export function wooded<M extends MeshStandardMaterial>(m:M,reach:number):M{
  const t=nodesOf()
  if(!t||typeof document==='undefined')return m
  return alike(m,'wooded '+reach,()=>{
  sheet??=weatherSheet()
  const at=t.positionLocal,away=t.length(at.xz.sub(t.cameraPosition.xz)),sunk=t.smoothstep(reach-34,reach,away).oneMinus().mul(11)
  const p=t.positionWorld,turned=t.vec2(p.x.mul(.8).sub(p.z.mul(.6)),p.x.mul(.6).add(p.z.mul(.8)))
  const crowns=t.texture(sheet,turned.mul(1/118)).r.mul(.35).add(t.texture(sheet,p.xz.mul(1/34)).r.mul(.65)),shade=t.smoothstep(.36,.64,crowns)
  // Right under the eye it is folded away, or it would lie like a green lid on every open cutting.
  const laid=t.vec3(at.x,t.max(at.y.sub(sunk),at.y.min(-.28)),at.z),gone=t.vec3(t.cameraPosition.x,-200,t.cameraPosition.z)
  return {positionNode:t.select(away.lessThan(reach-34),gone,laid),colorNode:t.mix(t.vec3(.15,.19,.19),t.vec3(.56,.66,.44),shade)}
  })
}
/** Mown grass from above: thousands of short blades lying every way over dark
 * soil. Red is how light a blade is, green how dry. */
export function bladeSheet(){
  const n=chips,data=new Uint8Array(n*n*4);let k=311;const r=()=>(k=k*16807%2147483647)/2147483647
  for(let i=0;i<n*n;i++)data.set([46+r()*26,70,0,255],i*4)
  for(let b=0;b<8200;b++){
    // Blades laid down later lie on top and catch more light.
    const late=b/8200,a=r()*6.283,long=7+r()*13,c=Math.cos(a),s=Math.sin(a),x=r()*n,y=r()*n,tone=52+late*96+r()*52,dry=r()<.13?150+r()*90:40+r()*60,bend=(r()-.5)*.09
    for(let t=0;t<long;t++){
      const u=Math.round(x+c*t-s*bend*t*t/2+n*2)%n,v=Math.round(y+s*t+c*bend*t*t/2+n*2)%n,o=(v*n+u)*4,l=tone*(.66+.5*t/long)
      data[o]=Math.min(255,l);data[o+1]=dry
      if(t<long*.7){const w=((u+1)%n+v*n)*4;data[w]=Math.min(255,l*.8);data[w+1]=dry}
    }
  }
  const t=new DataTexture(data,n,n);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8
  t.name='city turf';t.needsUpdate=true;return t
}
let blades:DataTexture|undefined
/** A lawn in a hot town is patched: lush here, straw there, bare where people cut across. */
export function turf<M extends MeshStandardMaterial>(m:M):M{
  const t=nodesOf()
  if(!t||typeof document==='undefined')return m
  return alike(m,'turf',()=>{
  sheet??=weatherSheet();blades??=bladeSheet()
  const p=t.positionWorld.xz,turned=t.vec2(p.x.mul(.8).sub(p.y.mul(.6)),p.x.mul(.6).add(p.y.mul(.8)))
  const fine=t.texture(blades,p.mul(1/1.27)),coarse=t.texture(blades,turned.mul(1/2.03))
  const light=fine.r.mul(.58).add(coarse.r.mul(.42)).sub(.47).mul(2.3).add(.42).clamp(0,1),dryBlade=fine.g
  const broad=t.texture(sheet,turned.mul(1/23)).r,near=t.texture(sheet,p.mul(1/4.1)).r,mixed=broad.mul(.62).add(near.mul(.38))
  const straw=t.smoothstep(.5,.72,mixed),bare=t.smoothstep(.62,.74,mixed.sub(light.mul(.07)))
  const green=t.mix(t.vec3(.026,.045,.012),t.vec3(.155,.205,.052),light)
  const hay=t.mix(t.vec3(.06,.05,.022),t.vec3(.285,.24,.105),light)
  const grass=t.mix(green,hay,t.min(1,straw.mul(.5).add(t.smoothstep(.5,.8,dryBlade).mul(.45))))
  const soil=t.vec3(.155,.12,.082).mul(near.mul(.5).add(.75))
  return {colorNode:t.mix(grass,soil,bare.mul(.8)).mul(t.mix(t.float(.86),t.float(1.14),near))}
  })
}
