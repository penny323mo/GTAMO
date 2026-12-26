import {Color,type BufferGeometry} from 'three'
import type {Wardrobe} from './npc-palette.ts'

const ramp=(d:number,span:number)=>Math.max(0,1-Math.abs(d)/span)
const match=(r:number,g:number,b:number,c:Color)=>
  Math.abs(r-c.r)+Math.abs(g-c.g)+Math.abs(b-c.b)<.00001

/** Bake a restrained warm cheek and contact shade into the existing colour
 * buffer, once per shared surface. No texture, extra draw or frame update. */
export function tones(geo:BufferGeometry,look:Wardrobe){
  const [coat,,pants,skin,hair,,,style]=look
  const garment=new Color(coat),trouser=new Color(pants),body=new Color(skin),locks=new Color(hair)
  const p=geo.getAttribute('position'),colour=geo.getAttribute('color')
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),x=Math.abs(u),y=p.getY(i),z=p.getZ(i)
    const r=colour.getX(i),g=colour.getY(i),b=colour.getZ(i)
    let light=1,warm=0
    if(match(r,g,b,body)){
      if(y>1.53){
        const cheek=ramp(x-.044,.031)*ramp(y-1.629,.024)*ramp(z-.079,.057)
        warm=cheek*(style===1||style===5?.18:.12)
        light-=.24*ramp(y-1.541,.037)+.15*ramp(y-1.698,.028)
        light-=.14*ramp(x-.078,.013)*ramp(y-1.647,.053)
      }else{
        light-=.36*ramp(y-1.539,.074)*ramp(x,.13)
        light-=.19*ramp(y-1.23,.067)+.155*ramp(y-.889,.04)+.17*ramp(y-.47,.053)
        warm=.06*ramp(y-.805,.059)
      }
    }else if(match(r,g,b,locks)){
      const sweep=Math.sin(13*Math.atan2(u,z)+16*(y-1.68)+style*.54)
      light-=.26*ramp(y-1.57,.115)+.135*(1-sweep)*ramp(y-1.728,.087)
    }else if(match(r,g,b,garment)&&y<1.51){
      light-=.3*ramp(y-1.466,.044)*ramp(x,.126)+.18*ramp(y-1.303,.159)*ramp(x-.178,.05)
      light-=.17*ramp(y-1.023,.056)+.102*ramp(y-.936,.028)
      light-=.11*ramp(y-1.124,.037)*ramp(x-.224,.073)
    }else if(match(r,g,b,trouser)){
      light-=.32*ramp(y-.925,.092)+.2*ramp(y-.49,.044)+.2*ramp(y-.137,.052)
      light-=.21*ramp(x,.067)*ramp(y-.804,.167)
    }
    if(warm||light!==1)colour.setXYZ(i,r*light*(1+warm*.34),g*light*(1-warm),b*light*(1-warm*.83))
  }
  return geo
}
