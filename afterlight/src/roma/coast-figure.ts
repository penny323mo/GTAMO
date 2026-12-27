import {type Forms,type XYZ,turn} from './coast-kit.ts'

// Original bronze study. Crown and scarf turn towards the same side. The
// bowed head, folded wrists and flared mantle retain a centre-facing stance.
const amber=0x81542e,glint=0xc2975c,dark=0x382416,ochre=0x543521
type Row=[number,number,number,number,number]
const robe:Row[]=[
  [12,.0,.0,2.74,2.28],[12.25,.0,.0,2.65,2.17],[12.5,.0,.0,2.27,2.04],
  [13,.11,.05,2.28,2.03],[13.65,.14,.25,2.21,1.94],[14.5,.09,.39,2.04,1.72],
  [16,.07,.25,1.83,1.48],[17.7,.01,.15,1.72,1.40],[19.15,-.17,.05,1.66,1.34],
  [20.65,-.22,.08,1.55,1.23],[21.9,-.14,.12,1.42,1.07],[23.3,.06,.14,1.35,1.10],
  [24.65,.14,.03,1.64,1.19],[25.62,.15,.1,1.75,1.10],[26.03,.14,.18,1.64,1.02],
  [26.44,.14,.19,1.20,.87],[26.85,.12,.18,.67,.64],[27.19,.1,.10,.64,.59],
]
const head:Row[]=[
  [26.86,.08,-.37,.26,.34],[27,.08,-.35,.46,.58],[27.28,.08,-.23,.74,.76],
  [27.65,.08,-.12,.88,.93],[27.94,.08,-.065,.93,.985],[28.25,.08,-.045,.91,1.012],
  [28.5,.08,.007,.88,1.01],[28.85,.08,.07,.85,.96],[29.17,.08,.12,.81,.84],
  [29.4,.08,.18,.76,.73],[29.69,.08,.21,.49,.43],[29.78,.08,.23,.015,.012],
]
function sample(profile:Row[],v:number){
  const k=v*(profile.length-1),i=Math.min(profile.length-2,Math.floor(k)),f=k-i
  const a=profile[Math.max(i-1,0)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,profile.length-1)]
  const at=(j:number)=>b[j]+.5*f*(c[j]-a[j]+f*(2*a[j]-5*b[j]+4*c[j]-d[j]+f*(3*(b[j]-c[j])+d[j]-a[j])))
  return [at(0),at(1),at(2),at(3),at(4)]
}
export function figure(b:Forms,x:number,z:number,near:boolean,mid=false){
  const p=(u:number,y:number,v:number):XYZ=>[x+u,y,z+v]
  const face=(u:number,y:number,v:number):XYZ=>{
    const h=y-28.04
    return p(u+.124-.226*h,28.04+h*.93+.331*v,-.262-.329*h+.94*v)
  }
  const field=(a:number,t:number,lift=0):XYZ=>{
    const [y,cx,cz,w,d]=sample(robe,t)
    const phase=a*12+2.1*Math.sin(3.83*t)+Math.cos(a*3+t*5)*.65
    const pleat=(.115*Math.cos(phase)+.035*Math.sin(phase*2))*(1-t*.73)+lift
    const waist=.94-.126*Math.sin(t*Math.PI)
    return p(cx+Math.sin(a)*(w+pleat)*waist,y,cz+Math.cos(a)*(d+pleat)*.97)
  }
  b.patch(near?96:mid?58:18,near?52:mid?33:18,(u,v)=>field(u*turn,v),amber,'gold',true,
    (u,v)=>.8+.215*Math.cos(u*turn*12+Math.sin(v*4)*2)+.057*Math.sin(v*18))
  b.patch(near?58:mid?26:12,near?43:mid?16:10,(u,v)=>{
    const [y,cx,cz,w,d]=sample(head,v),a=turn*u,q=Math.cos(a)
    const nose=q<0?.248*Math.exp(-Math.pow(Math.sin(a)/.148,2)-Math.pow((y-27.78)/.329,2)):0
    return face(cx+w*Math.sin(a),y,cz+d*q-nose)
  },amber,'gold',true,(_,v)=>.6+.35*Math.sin(v*Math.PI))
  // The crest leans away from the forehead, then bends back in at the tip.
  b.patch(near?46:mid?25:12,near?20:mid?11:7,(u,v)=>{
    const a=u*turn,r=Math.max(.021,Math.pow(1-v*v,.338))
    const t=Math.cos(a),w=1-.22*v+.044*Math.sin(5*a+v)
    const h=28.99-1.78*Math.pow((t+1)*.5,1.18)
    return p(-.073-1.6*v*v+.74*Math.pow(v,9)+.29*(1-v)*t+r*w*Math.sin(a),
      h+(32-h)*v,.028-.66*v+r*(1.213-.379*v)*t)
  },ochre,'gold',true,(u,v)=>.71+.34*v+.052*Math.cos(u*turn*7))
  for(const side of [-1,1]){
    const joint=(v:number):XYZ=>{
      const x0=side*(1.066+.51*Math.sin(v*3.76)-.416*v*v)
      return p(x0,25.87-1.51*Math.sin(2.21*v)-.82*v+v*v*.72-(side<0?.214:0),
        .061-2.21*Math.sin(1.47*v))
    }
    b.patch(near?28:mid?19:9,near?30:mid?14:9,(u,v)=>{
      const a=u*turn,r=(.462+.236*Math.sin(v*Math.PI)-.16*v)*(1+.063*Math.sin(7*a+v*4))
      const [cx,cy,cz]=joint(v),q=Math.sin(a)*r
      return [cx+q*Math.cos(v*1.31),cy+r*Math.cos(a)*1.23,cz-side*q*Math.sin(v*1.31)]
    },amber,'gold',true,(u,v)=>.67+.36*Math.sin(u*6.28)**2+.06*v)
    const wrist=joint(.966),hand=p(.061+side*.12,24.901+side*.159,-2.264)
    b.rod(wrist,hand,.278,glint,'gold',near?15:7,.24)
    b.oval(...hand,.406,.282,.28,glint,'gold',near?17:8,near?9:5)
    if(near){
      for(let finger=0;finger<4;finger++){
        const q=(finger-1.5)*.122
        const origin=p(side*(.206-q*.26),24.96+q+.15*side,-2.431)
        const end=p(-side*.41,24.82+.154*side+q*.911,-2.343+.13*q)
        b.rod(origin,end,.079,glint,'gold',8,.058)
        b.oval(...end,.076,.062,.082,glint,'gold',8,5)
      }
      b.rod(hand,p(-side*.297,25.18+.20*side,-2.424),.159,amber,'gold',8,.091)
      b.oval(...face(.08+side*.876,27.68,.031),.209,.436,.208,amber,'gold',15,9)
      b.oval(...face(.08+side*.86,27.23,-.011),.138,.211,.135,glint,'gold',10,6)
      const curve=(h:number,d:number)=>Array.from({length:11},(_,i)=>{
        const t=i/10,u=side*(.13+.51*t)
        return face(.08+u,h+d*Math.sin(t*Math.PI)+.06*t,-.09-1.009*Math.sqrt(1-Math.pow(u/.93,2)))
      })
      b.line(curve(27.96,-.047),.012,ochre,'gold')
      b.patch(15,5,(u,v)=>{
        const q=.131+u*.516,xoff=side*q,y=27.956-.039*Math.sin(u*Math.PI)+u*.063
        const zz=-.09-1.009*Math.sqrt(1-Math.pow(q/.93,2))
        return face(.08+xoff,y+Math.sin(u*Math.PI)*v*.091,zz-(.014+.025*Math.sin(Math.PI*v))*Math.sin(u*Math.PI))
      },amber,'gold')
      b.line(curve(28.17,.052),.019,ochre,'gold')
      b.line([face(.08,27.42,-1.046),face(.08+side*.11,27.427,-1.04),face(.08+side*.209,27.453,-.998)],.012,ochre,'gold')
    }
  }
  // Rounded clasp frames the folded hands, with recessed shadows beneath.
  b.patch(near?29:12,near?8:4,(u,v)=>{
    const a=u*turn
    return p(.026+.35*Math.sin(a),25.52+.319*Math.cos(a),-2.115+.38*v)
  },ochre,'gold',true)
  if(!near)return
  b.oval(...face(.08,28.47,-.998),.053,.092,.039,glint,'gold',9,6)
  for(let i=0;i<3;i++){
    b.patch(44,4,(u,v)=>{
      const a=turn*u,y=28.885+i*.112+.053*Math.cos(2*a)+.069*v
      return face(.08+1.013*Math.sin(a),y,1.04*Math.cos(a)+.142)
    },i%2?dark:glint,'gold',true)
  }
  for(let j=0;j<3;j++)b.patch(54,4,(u,v)=>{
    const a=u*turn,r=2.56-.077*j+.041*Math.cos(v*turn)+.045*Math.sin(5*a)
    return p(r*Math.sin(a),12.21+.077*Math.sin(a)+.19*j+.05*Math.sin(a+turn*v),.87*r*Math.cos(a))
  },j%2?amber:glint,'gold',true)
  // Wrapped sash bands are parametrised on the draped surface, not pasted decals.
  for(let j=0;j<4;j++){
    b.patch(45,4,(u,v)=>{
      const t=.15+.68*u-.043*j+.018*v,a=2.09+2.38*u+.45*Math.sin(Math.PI*u)+j*.15
      return field(a,t,.045+.022*Math.sin(v*Math.PI))
    },j%2?ochre:glint,'gold')
  }
  for(let i=0;i<17;i++){
    const t=i/16,q=t*2-1
    const jewel:XYZ=p(.115+q*1.035,25.14+.80*q*q,-1.07+.28*q*q)
    b.oval(...jewel,.087,.099,.102,glint,'gold',8,5)
  }
  b.oval(x+.115,24.82,z-1.21,.17,.29,.13,ochre,'gold',14,8)
  b.line([face(.08,27.33,-.89),face(.08,27.20,-.79),face(.08,27.05,-.57)],.061,amber,'gold')

}
/** A separate, continuous metal stole. The narrow ends turn up in the wind.
 * Its relief still has two readable edges when seen from across the park. */
export function mantle(b:Forms,x:number,z:number,detail:boolean){
  // Low-detail hems still reflect bronze. Batching them into the white plinth
  // creates a discontinuity in the silhouette when seen from the garden.
  const skin='gold'
  for(const side of [-1,1]){
    const wind=side<0
    const drape=(u:number,v:number):XYZ=>{
      const q=Math.PI*2*u,fold=Math.sin(v*Math.PI)
      const width=.83+.51*fold+1.87*v*v+(wind?2.46*Math.pow(v,8):0)
      const thick=.128+.35*fold+.095*v
      const lip=wind?Math.pow(v,16)*.98:.105*v*v
      const drop=9.39*v-.47*v*v*v
      const extension=Math.pow(v,wind?6:3)
      const depth=.945-.767*v+.226*fold
      const drape=(1-extension)*Math.sin(q),curl=extension*Math.sin(q)
      return [x+side*(width+(.51+.325*fold-.299*v)*drape+.113*curl)+.246*Math.cos(4*v),
        24.22-drop+.221*Math.cos(q)+lip+.183*Math.sin(v*5)+.29*curl,
        z-1.272+2.07*v*v+.416*Math.sin(5*v)+depth*Math.cos(q)+thick*Math.sin(2*q)*.42]
    }
    b.patch(detail?14:6,detail?33:13,drape,wind?amber:ochre,skin,true,
      (u,v)=>.78+.14*Math.sin(turn*u)+.206*Math.sin(v*17)**2)
    // The veil starts behind the temples and opens over each shoulder. The
    // short return edge is folded back, leaving the face and hands exposed.
    const cowl=(u:number,v:number):XYZ=>{
      const q=turn*u,sag=Math.sin(v*Math.PI),roll=Math.pow(v,wind?6:3)
      const a=.155+.245*sag-.093*v
      const edge=.718+1.28*v+(wind?1.72*Math.pow(v,5):.092)
      return [x+side*(edge+a*(1-roll)*Math.cos(q))+.103*(1-v)+.074*Math.sin(2*q),
        28.86-3.78*v+(wind?.505*Math.pow(v,7):-.335*v)-sag*.40+(.09+.38*sag)*Math.cos(q),
        z+.23+.214*sag-.604*v+(.069+.635*(1-v*v))*Math.sin(q)]
    }
    b.patch(detail?18:6,detail?23:9,cowl,amber,skin,true,(u,v)=>.84+.17*Math.cos(turn*u)+.042*Math.cos(v*11))
    if(!detail)continue
    for(const edge of [.5,.958]){
      for(const [shape,n] of [[drape,33],[cowl,21]] as const){
        b.patch(1,n,(u,v)=>shape(edge+.04*u,v),glint,skin)
      }
    }
  }
}
