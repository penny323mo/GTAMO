/**
 * Directional studio probe for the glass. Analytic sky, sunlit stone, amber school wall,
 * fins, tree crowns and shadowed verges in latitude/longitude space. This is lighting
 * data for PBR reflections, not a street photograph, billboard or imported panorama.
 */
import {DataTexture,EquirectangularReflectionMapping,LinearFilter,SRGBColorSpace} from 'three'

function hash(x:number,y:number){
  let n=Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}
function noise(x:number,y:number){
  const a=Math.floor(x),b=Math.floor(y)
  const u=x-a,v=y-b
  return ((1-u)*hash(a,b)+u*hash(a+1,b))*(1-v)+((1-u)*hash(a,b+1)+u*hash(a+1,b+1))*v
}
const fract=(n:number)=>n-Math.floor(n)
const W=1024,H=512
export function makeProbe(){
  const d=new Uint8Array(W*H*4)
  // Each longitude is reused across the scanlines. Keep double precision so
  // the reflection samples on window frames and leaf edges remain identical.
  const dx=new Float64Array(W),dz=new Float64Array(W)
  for(let col=0;col<W;col++){
    const a=((col+.5)/W-.5)*Math.PI*2
    dx[col]=Math.cos(a);dz[col]=Math.sin(a)
  }
  for(let row=0;row<H;row++){
    const e=((row+.5)/H-.5)*Math.PI
    const y=Math.sin(e),flat=Math.cos(e)
    const fog=Math.min(1,Math.max(0,y)),road=Math.min(1,-y/.44)
    for(let col=0;col<W;col++){
      const x=dx[col]*flat,z=dz[col]*flat
      let r:number,g:number,b:number
      // Pick the visible surface before evaluating any sky or road noise.
      const dist=z>0?21/Math.max(.05,z):0
      const px=x*dist+7.720,py=y*dist+2.80
      if(z>0&&Math.abs(x)>.899&&y<.71&&y>.096){
        const fac=fract(19*x/z),ty=fract(y/z*3.78)
        const cg=fac>.33&&ty>.41?106:191
        r=cg+10;g=cg+9;b=cg+4
      }else if(z>0&&Math.abs(px)<78&&py>0&&py<21.6){
        const bay=Math.floor(px/7.40)
        const u=fract(px/7.4),v=fract((py-4.6)/3.76)
        const warm=u>.18&&u<.84
        const t=hash(bay,Math.floor(py/3.76))
        const ledge=v<.026||v>.956
        const shadow=py<4.6?.53:1.
        if(warm){
          if(py>4.60&&v>.227&&v<.898){
            const frame=fract(u*8)<.08||v>.704&&v<.75
            if(frame){r=139;g=143;b=137}
            else{r=55+t*33;g=79+t*38;b=81+t*44}
          }else{r=184+t*34;g=105+t*27;b=65+t*23}
        }else if(u<.11&&py>4.6){r=197;g=191;b=182}
        else{r=87;g=83;b=74}
        const lit=shadow*(ledge?.67:1)
        r*=lit;g*=lit;b*=lit
      }else if(y<0){
        const c=57+road*62+noise(x*14,y*16)*17
        r=c+4;g=c;b=c-7
      }else{
        const haze=(noise(x*5+3,z*5)+noise(11*y+3,7*x+2)*.59+noise(z*19,x*27)*.22)*.53
        r=186-fog*105+haze*56;g=206-fog*81+haze*52;b=219-fog*47+haze*47
      }
      if(z>0&&y<.57&&y>-.41){
        const qx=x*13/z+1.8,qy=y*13/z+2.12
        const trunk=Math.floor(qx/9.5)
        const delta=fract(qx/9.5)*9.5-4.75
        const deltaY=qy-4.68-hash(trunk,93)*1.35
        const radius2=(delta/3.25)**2+(deltaY/2.72)**2
        // Interpolated noise is bounded by 1. Beyond the largest possible
        // crown (.46 + .25 + .23 + .57), only the trunk can be visible.
        const mottling=radius2>1.51?0:
          noise(qx*2.1,qy*1.89)*.25+noise(qx*9.41,qy*11.4)*.23+noise(qx*.61,qy*.52)*.57
        if(radius2<.46+mottling&&mottling>.303){
          const value=(.22+mottling*.98)*(.88+.31*Math.tanh(deltaY))
          r=47*value;g=76*value;b=42*value
        }else if(Math.abs(delta-.11*qy)<.131&&qy<5.51&&qy>0){r=48;g=44;b=36}
      }
      const i=(row*W+col)*4
      d[i]=Math.min(255,r);d[i+1]=Math.min(255,g);d[i+2]=Math.min(255,b);d[i+3]=255
    }
  }
  const probe=new DataTexture(d,W,H)
  probe.name='Hang Kei · procedural daylight reflection probe'
  probe.colorSpace=SRGBColorSpace;probe.mapping=EquirectangularReflectionMapping
  probe.minFilter=probe.magFilter=LinearFilter;probe.needsUpdate=true
  return probe
}
