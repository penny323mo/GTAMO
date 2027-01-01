/** What a wet, salty city does to paint and render: blotches, runs under ledges,
 * splashed dirt at the foot and dust on top. Worked out from where a surface
 * stands, so it needs no picture of its own and never repeats shop by shop. */
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,type MeshStandardMaterial} from 'three'
import type {Node} from 'three/webgpu'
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
/** Red: soft blotches. Green: long thin runs. Blue: fine specks and scuffs. */
export function weatherSheet(){
  const a=[seamless(5,5,71),seamless(13,13,19),seamless(37,37,5)],b=[seamless(61,2,33),seamless(127,3,91),seamless(9,5,14)],c=[seamless(64,64,7),seamless(128,128,77)]
  const data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size
    data.set([255*(a[0]!(x,y)*.5+a[1]!(x,y)*.32+a[2]!(x,y)*.18),255*Math.min(1,(b[0]!(x,y)*.6+b[1]!(x,y)*.4)*(.35+1.1*b[2]!(x,y))),255*(c[0]!(x,y)*.5+c[1]!(x,y)*.5),255],(j*size+i)*4)
  }
  const t=new DataTexture(data,size,size);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4
  t.name='city weather';t.needsUpdate=true;return t
}
let sheet:DataTexture|undefined
/** amount: 1 for bare render, less for things that are washed. foot: how much of the splashed band it takes. */
export function weather<M extends MeshStandardMaterial>(m:M,amount=1,foot=1):M{
  const t=nodesOf()
  if(!t||typeof document==='undefined')return m
  sheet??=weatherSheet()
  const p=t.positionWorld,n=t.normalWorldGeometry,flat=t.smoothstep(.55,.8,n.y.abs())
  const along=p.x.mul(n.z).sub(p.z.mul(n.x)),uv=t.mix(t.vec2(along,p.y),p.xz,flat)
  const wide=t.texture(sheet,uv.mul(1/7.3)).r,near=t.texture(sheet,uv.mul(1/1.7)),runs=t.texture(sheet,t.vec2(along.mul(1/3.1),p.y.mul(1/11))).g
  const upright=flat.oneMinus()
  const blotch=t.smoothstep(.46,.78,wide.mul(.72).add(near.r.mul(.28)))
  const run=t.smoothstep(.40,.86,runs).mul(upright)
  const splash=t.smoothstep(1.15,0,p.y.sub(near.r.mul(.7)).add(.15)).mul(upright).mul(foot)
  const speck=t.smoothstep(.72,.9,near.b)
  const dirt:Node<'float'>=t.min(1,blotch.mul(.34).add(run.mul(.42)).add(splash.mul(.55)).add(speck.mul(.12)).add(flat.mul(.16))).mul(amount).toVar()
  const shade=t.mix(t.vec3(1),t.vec3(.40,.36,.30),dirt).mul(t.mix(t.float(1),t.mix(t.float(.93),t.float(1.07),wide),amount))
  Object.assign(m,{colorNode:t.materialColor.mul(shade),roughnessNode:t.min(1,t.materialRoughness.add(dirt.mul(.3)))})
  return m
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
  sheet??=weatherSheet();stones??=aggregateSheet()
  const p=t.positionWorld.xz,turned=t.vec2(p.x.mul(.8).sub(p.y.mul(.6)),p.x.mul(.6).add(p.y.mul(.8)))
  const fine=t.texture(stones,p.mul(1/.62)).r,coarse=t.texture(stones,turned.mul(1/.97)).r
  const grain=fine.mul(.55).add(coarse.mul(.45)).sub(.5)
  const broad=t.texture(sheet,turned.mul(1/31)).r,near=t.texture(sheet,p.mul(1/5.3)).r
  const shade=grain.mul(1.5).add(1).mul(t.mix(t.float(.84),t.float(1.16),t.smoothstep(.3,.7,broad))).mul(t.mix(t.float(.93),t.float(1.07),near))
  Object.assign(m,{colorNode:t.materialColor.mul(shade)})
  return m
}
