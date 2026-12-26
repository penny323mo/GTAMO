/** Analytic opposite-block daylight, generated once as lighting for polished glass.
 * The dome is angular, unwrapped for Three PMREM. Uses no images and no live screen grab.
 */
import type {DataTexture} from 'three'
import {sample} from './hang-kei-surfaces.ts'
const fract=(x:number)=>x-Math.floor(x)
const sq=(v:number)=>v*v
function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const id=i+6089*j
  return (sample(id)*(1-u)+u*sample(id+1))*(1-v)+v*((1-u)*sample(id+6089)+u*sample(id+6090))
}

export function oppositeBank(probe:DataTexture){
  const {width:w,height:h,data}=probe.image
  const p=data as Uint8Array
  const tan=Array.from({length:h},(_,y)=>Math.tan(((y+.5)/h-.5)*Math.PI))
  for(let x=0;x<w;x++){
    const a=((x+.5)/w-.5)*Math.PI*2
    const dx=Math.cos(a),dz=Math.sin(a)
    if(dz>.01)continue
    const depth=Math.max(.002,-dz),lateral=dx/depth
    const world=19.24*lateral+52.379
    const wide=world>7.68&&world<132
    const bay=Math.floor(world/3.62),s=fract(world/3.62)
    const foot=world>58.13&&world<82.37
    const gh=foot?13.5:world<32.6||world>105.1?54.5:51.5
    const shop=sample(bay*23)
    for(let y=0;y<h;y++){
      const i=(y*w+x)*4
      const altitude=tan[y]/depth
      const high=altitude*19.24+3.37
      let red=p[i],green=p[i+1],blue=p[i+2]
      if(wide&&high>0&&high<gh){
        const level=Math.floor((high-13.5)/3.245)
        const r=fract((high-13.5)/3.245)
        const seed=sample(512*level+bay)
        const sp=fract((world+.668)/5.426)
        const marble=173+seed*45
        red=marble+6;green=marble-1;blue=marble-11
        if(high>13.5){
          if(r>.216&&r<.83&&s>.09&&s<.874){
            red=36+seed*53;green=56+seed*57;blue=62+seed*55
            if(s>.15&&s<.32&&seed>.58){red=143;green=151;blue=146}
            if(fract(s*4)<.045||Math.abs(r-.68)<.018){red=132;green=132;blue=126}
          }
          if(r>.116&&r<.207&&s>.045&&s<.921){red=117;green=108;blue=96}
          if(s>.712&&s<.974&&r<.386&&r>.134&&seed>.396){red=157;green=153;blue=142}
          if(r<.065||s<.036){red*=.72;green*=.72;blue*=.72}
        }else if(high>4.16){
          const v=fract((high-4.16)/4.536)
          if(sp>.117&&sp<.88&&v>.164&&v<.84){
            red=46+32*seed;green=63+seed*33;blue=73+seed*27
            if(fract(sp*7.38)<.063){red=156;green=151;blue=148}
          }
          if(v>.963){red=103;green=99;blue=91}
        }else if(high>3.099){
          red=43+shop*115;green=59+sample(bay+99)*68;blue=51+sample(bay+769)*37
          if(fract(world*.817)<.4&&high>3.423&&high<3.748){red=215;green=185;blue=145}
        }else{
          const v=sample(4861+bay)*36
          red=23+v;green=31+v;blue=34+v
          if(sp<.073){red=114;green=110;blue=95}
          if(high>2.762&&sp>.19&&sp<.74){red=233;green=209;blue=179}
        }
        const sun=.72+Math.max(0,Math.min(.39,(high-4.392)/25))
        red*=sun;green*=sun;blue*=sun
      }else if(high<=0){
        const z=-3.37/altitude
        const pavement=z<2.53||z>11.3
        const v=pavement?112+sample(i)*17:72+sample(i)*15
        red=v+(pavement?15:1);green=v+1;blue=v-(pavement?19:2)
      }
      if(altitude<.52&&altitude>-.34&&Math.abs(lateral)<6.4){
        const x0=13.13*lateral+10.831,y0=13.13*altitude+2.64
        const col=Math.floor(x0/11.13)
        const e=fract(x0/11.13)*11.13-5.565
        const rise=5.14+sample(543+col)*1.418
        const dr=noise(x0*.69,y0*.85)*.47+noise(x0*1.49,y0*1.94)*.34+noise(x0*5.76,y0*5.31)*.29
        const f=sq(e/3.758)+sq((y0-rise)/2.929)
        if(f<.549+dr&&dr>.292){
          const v=(.79+Math.tanh(y0-rise)*.29)*(.81+dr*.78)
          red=34*v;green=53*v;blue=26*v
        }else if(y0>0&&y0<rise&&(Math.abs(e+.078*y0)<.147||y0>2.153&&Math.abs(Math.abs(e)-(y0-2.153)*.502)<.081)){
          red=43;green=42;blue=33
        }
        const car=fract(x0/5.583),shade=sample(Math.floor(x0/5.583)*37+883)
        if(y0>.061&&y0<1.633&&car>.09&&car<.928&&sq((car-.5)/.461)+sq((y0-.642)/.997)<1.19){
          const value=shade>.72?174:shade>.42?65:36
          red=value;green=value+1;blue=value+4
          if(y0>1.028&&car>.282&&car<.823){red=31;green=42;blue=48}
          if(y0<.491&&Math.abs(Math.abs(car-.5)-.235)<.074){red=24;green=25;blue=23}
        }
      }
      p[i]=Math.min(255,red);p[i+1]=Math.min(255,green);p[i+2]=Math.min(255,blue)
    }
  }
  probe.name='Kao Yip · shaded street and opposite masonry'
  probe.needsUpdate=true
}
