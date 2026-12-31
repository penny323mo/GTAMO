/** Hand-built material study. No photographs, third-party logos, image imports or network requests. */
import {
  CanvasTexture, Color, DataTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping,
  SRGBColorSpace, Texture, Vector2, LinearFilter, LinearMipmapLinearFilter,
} from 'three'

import {makeProbe} from './hang-kei-glass.ts'

export const sample=(id:number)=>{
  let n=Math.imul(id^0x376ae24d,0x45d9f3b)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}
export const tint=(hex:number,power:number)=>{
  const rgb=new Color(hex).multiplyScalar(power)
  return rgb.getHex()
}
function map(data:Uint8Array,n:number,srgb=true){
  const tex=new DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=LinearMipmapLinearFilter
  tex.magFilter=LinearFilter
  tex.anisotropy=4
  if(srgb)tex.colorSpace=SRGBColorSpace
  tex.needsUpdate=true
  return tex
}
function fill(n:number,shade:(x:number,y:number)=>number[]){
  const d=new Uint8Array(n*n*4)
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const c=shade(x,y)
    for(let k=0;k<4;k++)d[i+k]=Math.round(Math.min(255,Math.max(0,c[k]??255)))
  }
  return d
}
function porcelain(){
  // 3.072 m repeat. 24 rows x 24 columns, each laid individually with recessed grout.
  const n=384,pitch=16,height=new Float32Array(n*n)
  const d=fill(n,(x,y)=>{
    const a=Math.floor(x/pitch),b=Math.floor(y/pitch)
    const u=x%pitch,v=y%pitch
    const seed=a+147*b, grain=sample(x+10007*y)
    const face=sample(seed)*.97+.03, joint=Math.min(u,v,pitch-u,pitch-v)
    const rain=sample(a*9+89)*.54+sample(11*Math.floor(x/4)+126)*.32+grain*.14
    const bloom=.35+.4*Math.sin((y+39*sample(a))*Math.PI*2/n)+.25*Math.cos(4*Math.PI*y/n)
    // Mineral runoff follows the stack across several courses.
    const patina=sample(129*Math.floor(x/32)+41)
    const grime=rain*rain*Math.max(0,bloom)*(23+33*patina)+7*patina
    const edge=joint===0?31:joint===1?4:0
    const base=235+grain*8+face*10-edge-grime
    height[x+n*y]=(joint===0?-.30:joint===1?-.078:.012)+face*.039+grain*.019
    return [base+1.3*face,base,base-1.8*face-grime*.09]
  })
  const normal=fill(n,(x,y)=>{
    const i=x+y*n
    const dx=height[(x+n-1)%n+y*n]-height[(x+1)%n+y*n]
    const dy=height[x+((y+n-1)%n)*n]-height[x+((y+1)%n)*n]
    return [128+dx*170,128+dy*170,253+height[i]*2]
  })
  return {map:map(d,n),normalMap:map(normal,n,false),normalScale:new Vector2(.57,.57)}
}
function stone(){
  const n=192
  return map(fill(n,(x,y)=>{
    const f=sample(107*x+831*y),cell=sample(1723*Math.floor(x/3)+145*Math.floor(y/3))
    const vein=Math.sin((x+2*y)*.19+Math.sin(y*.14)*3)
    const grit=f<.06?-33:f>.959?12:0
    const v=220+cell*16+vein*4+grit+f*10
    return [v+cell*2,v,v-cell*5]
  }),n)
}
/** Coarse sediment, irregular veins and fine inclusions on one repeating quarry cut.
 * Height (red) and surface roughness (green) share a linear texture, independent of albedo. */
function dressedStone(){
  const n=256,colour=new Uint8Array(n*n*4),relief=new Uint8Array(n*n*4)
  const clamp=(v:number)=>Math.max(0,Math.min(255,Math.round(v)))
  const smooth=(v:number)=>v*v*(3-2*v)
  function field(x:number,y:number,period:number,seed:number){
    const u=(x-Math.floor(x))*period,v=(y-Math.floor(y))*period
    const a=Math.floor(u),b=Math.floor(v),i=(a+1)%period,j=(b+1)%period
    const fx=smooth(u-a),fy=smooth(v-b)
    return (1-fy)*(sample(seed+a+b*period)*(1-fx)+sample(seed+i+b*period)*fx)
         + fy*(sample(seed+a+j*period)*(1-fx)+sample(seed+i+j*period)*fx)
  }
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const u=x/n,v=y/n
    const cloud=field(u,v,4,8019),fleck=field(u,v,13,1090)
    const stone=field(u,v,61,20841),grain=sample(96639+x+y*n)
    const fold=field(u+.11*cloud,v+.16*fleck+.05*stone,5,899)
    const vein=Math.max(0,1-27*Math.abs(fold-.53))*(.22+.78*cloud)
    const pit=Math.max(0,.19-grain)*Math.max(0,.69-stone)*756
    const quartz=Math.max(0,grain-.86)*115
    const tint=218+(cloud-.5)*55+(fleck-.5)*40+(stone-.5)*37+(grain-.5)*22-pit+quartz+27*vein
    colour[i]=clamp(tint+6*fold)
    colour[i+1]=clamp(tint)
    colour[i+2]=clamp(tint-8*fold-7*cloud+7*vein)
    relief[i]=clamp(95+52*stone+39*grain-1.4*pit+13*vein)
    relief[i+1]=clamp(135+52*cloud+59*stone+pit-22*vein-quartz)
    colour[i+3]=relief[i+3]=255
  }
  const mineral=map(relief,n,false)
  return {map:map(colour,n),roughnessMap:mineral,bumpMap:mineral,bumpScale:.0038}
}
function reflection(){
  // Soft stratified sky and shop-light colours. Real reflections use the caller's environment.
  const n=128
  return map(fill(n,(x,y)=>{
    const s=y/n
    const v=173+58*s+18*Math.sin(2.7*s)+4*Math.cos(x*.089+y*.12)
    const cloud=12*Math.sin(x*.075+s*7)*Math.sin(7*s)
    const falloff=9*Math.exp(-Math.pow((s-.48)/.043,2))
    return [v+cloud-falloff,v+cloud+6,v+12]
  }),n)
}
function fanMap(){
  const n=128
  return map(fill(n,(x,y)=>{
    const dx=(x+.5)/n-.5,dy=(y+.5)/n-.5
    const r=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
    const rib=Math.abs(Math.cos(a*6))>.991
    const ring=Math.abs(Math.sin(r*98))<.33
    const blade=Math.cos(a*3+r*6)>.04
    const v=r>.482?225:r>.445?151:r<.075?159:rib||ring?158:blade?75:32
    return [v,v+1,v+2]
  }),n)
}
function occlusion(){
  // Four continuous alpha fields: contact, point of support, mineral runoff and edge shade.
  const n=384
  return map(fill(n,(x,y)=>{
    const h=n/2,ix=x%h
    const u=ix/h,v=(y%h)/h
    const r=sample(x+997*y)
    let alpha=0
    if(y<h&&x<h)alpha=Math.pow(v,2.2)*.83
    else if(y<h)alpha=Math.pow(Math.max(0,1-4*((u-.5)**2+(v-.5)**2)),1.85)
    else if(x<h){
      const flow=.37*sample(ix*31)+.25*sample(Math.floor(ix/3)*441)+.38*sample(Math.floor(ix/13)*777)
      const edge=Math.min(1,u*9,(1-u)*9)
      alpha=(.58+.42*r)*Math.pow(flow,2.41)*Math.pow(v,3.7-flow*3)*edge
    }else{
      const dim=Math.min(u,v,1-u,1-v)
      alpha=Math.exp(-dim*12)*.84
    }
    return [245,242,237,255*alpha]
  }),n)
}
function lightPool(){
  const n=128
  return map(fill(n,(x,y)=>{
    const u=x/n-.5,v=y/n
    const dist=Math.hypot(u*(2.1+v*1.82),v-1.02)
    const halo=Math.max(0,1-dist)
    const grain=(sample(x*17+y*519)-.5)*5
    return [255,237+grain,206+grain,Math.min(255,Math.pow(halo,1.56)*284)]
  }),n)
}
export function finishes(){
  const paint=(roughness:number,metalness:number,p:ConstructorParameters<typeof MeshStandardMaterial>[0]={})=>
    new MeshStandardMaterial({roughness,metalness,...p})
  const fleck=stone(),pane=reflection(),envMap=makeProbe()
  const result={
    tile:paint(.76,.035,{vertexColors:true,...porcelain()}),
    trim:paint(.53,.21,{vertexColors:true}),
    stone:paint(.64,.045,{map:fleck}),
    ashlar:paint(.71,.036,{vertexColors:true,...dressedStone()}),
    paint:paint(.72,.018,{map:fleck}),
    metal:paint(.39,.49),
    sash:paint(.38,.43),
    pipe:paint(.57,.25),
    enamel:paint(.46,.14),
    fan:paint(.63,.29,{map:fanMap()}),
    leaf:paint(.86,0,{vertexColors:true,side:DoubleSide}),
    disc:paint(.48,.19),
    shade:paint(.98,.0,{map:occlusion(),transparent:true,opacity:.87,depthWrite:false,vertexColors:true}),
    bleed:paint(.94,0,{map:lightPool(),transparent:true,depthWrite:false,opacity:.14,emissive:0xffcb83,emissiveIntensity:.76}),
    curtain:paint(.73,.01),
    pane:paint(.084,.53,{map:pane,envMapIntensity:1.58,envMap}),
    life:paint(.15,.48,{map:pane,envMapIntensity:1.34,envMap,emissive:0xffbf8a,emissiveIntensity:0}),
    lantern:paint(.27,.08,{emissive:0xffdb9f,emissiveIntensity:.52}),
    clear:paint(.038,.74,{transparent:true,opacity:.48,depthWrite:false,envMap,
      envMapIntensity:1.33,map:pane,vertexColors:true}),
    letters:paint(.40,.21,{alphaTest:.38,emissive:0xffe6c4,emissiveIntensity:0}),
  }
  for(const [name,m] of Object.entries(result))m.name='Hang Kei • '+name
  return result
}
export type Materials=ReturnType<typeof finishes>
export type Finish=keyof Materials
export type Glyph={zh:string;pt:string;ink:number;style?:'round'|'address'|'number'|'formal'|'dark'|'street'|'menu'}
const fontCJK='"PingFang TC","Noto Sans TC","Heiti TC",sans-serif'
const song='"Songti TC","Songti SC","Noto Serif TC",serif'
export class Letterpress{
  private readonly items:Glyph[]=[]
  private readonly cache=new Map<string,number>()
  private readonly cols=4
  /** Set before the first sign. */
  rows=9
  add(mark:Glyph){
    const id=JSON.stringify(mark)
    let slot=this.cache.get(id)
    if(slot===undefined){
      slot=this.items.length
      if(slot>=this.cols*this.rows)throw Error('Hang Kei sign sheet is full')
      this.cache.set(id,slot)
      this.items.push(mark)
    }
    const i=slot%this.cols,j=Math.floor(slot/this.cols)
    return [(i+.008)/this.cols,1-(j+.982)/this.rows,(i+.992)/this.cols,1-(j+.018)/this.rows] as const
  }
  print():Texture|undefined{
    if(typeof document==='undefined'||!this.items.length)return
    const canvas=document.createElement('canvas')
    const w=512,h=144
    canvas.width=w*this.cols;canvas.height=h*this.rows
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    this.items.forEach(({zh,pt,ink,style},i)=>{
      ctx.save()
      ctx.translate(i%this.cols*w,Math.floor(i/this.cols)*h)
      ctx.textAlign='center';ctx.textBaseline='middle'
      const dye='#'+ink.toString(16).padStart(6,'0')
      ctx.fillStyle=dye;ctx.strokeStyle=dye
      const font=(style==='formal'||style==='address')?song:fontCJK
      if(style==='round'||style==='number'){
        ctx.scale(w/h,1)
        ctx.font=(style==='number'?'500 120px Georgia,serif':'600 76px '+song)
        ctx.fillText(zh,h/2,h*.526,111)
        if(style==='round'){
          ctx.lineWidth=3;ctx.beginPath();ctx.arc(h/2,h/2,60,0,Math.PI*2);ctx.stroke()
        }
      }else if(style==='street'){
        ctx.lineWidth=6;ctx.strokeRect(10,9,w-20,h-18)
        ctx.lineWidth=2;ctx.strokeRect(17,16,w-34,h-32)
        ctx.font='600 51px '+song;ctx.fillText(zh,w/2,51,439)
        ctx.font='600 32px Georgia,serif';ctx.fillText(pt,w/2,102,438)
      }else if(style==='menu'){
        ctx.scale(2.9,1)
        ctx.font='bold 24px '+song;ctx.fillText(zh,88,25,137)
        ctx.lineWidth=1.5
        for(let j=0;j<6;j++){
          const y=47+j*14
          ctx.fillRect(19,y,37+sample(j)*59,2.6)
          ctx.fillRect(124,y,22+sample(999+j)*14,2.6)
        }
      }else{
        const width=style==='address'?446:style==='dark'?392:463
        const count=Array.from(zh).length
        ctx.font=(style==='formal'?'600 ':'700 ')+(pt?'75px ':'94px ')+font
        const step=Math.min(103,width/count)
        ctx.shadowColor='rgba(10,14,14,.47)';ctx.shadowOffsetY=2.1;ctx.shadowBlur=1
        Array.from(zh).forEach((char,j)=>ctx.fillText(char,w*.5+(j+.5-count/2)*step,pt?52:72,step*.94))
        if(pt){
          ctx.font=style==='formal'?'bold 27px Georgia,serif':'600 26px "Avenir Next",Arial,sans-serif'
          ctx.fillText(pt,w/2,112,458)
        }
      }
      ctx.restore()
    })
    const texture=new CanvasTexture(canvas)
    texture.colorSpace=SRGBColorSpace
    texture.anisotropy=8
    return texture
  }
}
