import type {Point} from '../world/types.ts'
import {type CoastKit,type Forms,type XYZ,dist,lerp,turn,pc,rng} from './coast-kit.ts'
import {park,shore,walk,starWalk} from './coast-survey.ts'

const chalk=0xeeeeea,slate=0x475957,white=0xfef6ec,teak=0x865a3f
const stone=0xb8b4a6

function tree(b:Forms,x:number,z:number,i:number){
  const f=rng(i*1237+7),h=3.22+f()*1.48
  b.rod([x,.016,z],[x+.19,h+.65,z],.138,0x74503a,'stone',8,.066)
  b.solid(x,z,.34,.34,h)
  for(let n=0;n<6;n++){
    const a=turn*(n/6+f()*.073),r=n>4?.13:.49+f()*.63,q=h+f()*.73+(n>4?1.16:0)
    const [xx,,zz]=pc(x,z,q,r,a),t=1.085+f()*.695
    b.rod([x+.12,h*.60,z],[xx,q,zz],.071,0x513b29,'stone',5,.019)
    const seed=f()*turn
    b.patch(8,5,(u,v)=>{
      const w=u*turn,ang=(v-.5)*(Math.PI-.006)
      const rr=t*Math.cos(ang)*(1+.17*Math.sin(5*w+seed+v*8)+.064*Math.cos(w*3-v*17))
      return [xx+rr*Math.cos(w),q+Math.sin(ang)*t*.77+.127*Math.cos(w*4+seed),zz+rr*Math.sin(w)]
    },[0xafc882,0x9aaf81,0xb7c69a,0xcedb87,0xb4ce95,0xd7da90][n],'plant',true,
    (u,v)=>.66+.62*v+.1*Math.cos(v*12+u*8))
    for(let j=0;j<3;j++){
      const a=turn*(f()+j)/3,dx=Math.cos(a),dz=Math.sin(a)
      const u=xx+dx*t*.89,v=zz+dz*t*.89
      b.quad([u-dz*.38,q-.62,v+dx*.38],[u+dz*.39,q-.5,v-dx*.39],
        [u+dz*.16+dx*.33,q+.38,v-dx*.16+dz*.33],[u-dz*.22+dx*.32,q+.43,v+dx*.22+dz*.32],0xc7dd9b,'plant')
    }
  }
}
export function shade(b:Forms,p:Point[],high=4.86){
  const x=p.reduce((s,a)=>s+a[0],0)/p.length,z=p.reduce((s,a)=>s+a[1],0)/p.length
  const corners=p.map(([a,c],i):XYZ=>[a,high-1.17+.37*Math.sin(i*2.91),c])
  for(let i=0;i<corners.length;i++){
    const a=corners[i],d=corners[(i+1)%p.length]
    b.patch(6,5,(u,v)=>{
      const curve=.72*u*(1-u)*Math.sin(Math.PI*v)
      return [lerp(lerp(a[0],d[0],u),x,v),lerp(lerp(a[1],d[1],u),high,v)-curve-.24*Math.sin(v*Math.PI),
        lerp(lerp(a[2],d[2],u),z,v)]
    },i%2?chalk:0xedebe3)
    b.rod(a,d,.046,slate,'stone')
    b.rod([x,high+.64,z],a,.022,0x535b5e,'stone',4)
  }
  b.rod([x,0,z],[x,high+.71,z],.164,white,'stone',9,.086)
  b.solid(x,z,.36,.36,high)
}
export function seat(b:Forms,x:number,z:number,w=2.05){
  for(let i=0;i<5;i++)b.box(x,.48,z-.27+i*.124,w,.067,.102,teak)
  for(let i=0;i<3;i++)b.box(x,.665+i*.145,z-.30-i*.035,w,.122,.053,teak)
  for(const s of [-1,1]){
    b.box(x+w*.38*s,.233,z,.122,.47,.55,slate)
    b.rod([x+w*.38*s,.4,z-.23],[x+w*.38*s,1.02,z-.41],.045,slate,'stone')
  }
  b.solid(x,z,w,.65,1.02)
}
export function rampart(b:Forms,a:Point,d:Point,top=.99){
  const l=dist(a,d),n=Math.ceil(l/2.51)
  const at=(t:number,y:number):XYZ=>[lerp(a[0],d[0],t),y,lerp(a[1],d[1],t)]
  for(let j=0;j<4;j++)b.rod(at(0,top-j*.246),at(1,top-j*.246),j?.022:.049,slate,'stone',6)
  for(let j=0;j<=n;j++)b.rod(at(j/n,-.055),at(j/n,top+.04),.049,slate,'stone',5)
  b.rail(a,d,.12,top+.04)
}
function landing(b:Forms){
  // OSM 673661077 links the view platform to the main east-west promenade.
  const edges:Point[]=[[158.9,295.4],[159.5,301.49],[162.4,303.42],[168.7,303.59],[174.04,302.27],[176.1,295.1]]
  b.slab(edges,-.59,.031,0xb59776,'stone',0x7e6b5b)
  b.box(163.8,-.067,276.79,3.57,.194,40.7,0xab8a69)
  for(const x of [162.14,165.4]){
    b.box(x,.037,276.71,.076,.016,40.06,0x645244)
    for(let i=0;i<8;i++)b.rod([x,-1.67,260+i*5],[x,-.068,260+i*5],.13,slate,'stone')
  }
  for(let j=0;j<126;j++)b.box(163.8,.034,256.76+j*.314,3.36,.009,.021,0x745846)
  for(let i=1;i<edges.length-2;i++)rampart(b,edges[i],edges[i+1],1.16)
  rampart(b,[159.09,301.22],edges[1],1.16);rampart(b,edges[4],[176.67,301.99],1.16)
  for(let j=0;j<15;j++){
    const x=160+j*.91
    b.rod([x,-1.84,302.14],[x,-.32,302.14],.126,0x62574d,'stone')
  }
  for(const x of [161.70,171.1])seat(b,x,300.04)
  b.rod([167.53,.025,302.46],[167.53,.99,302.46],.083,slate,'stone')
  b.rod([167.53,.98,302.26],[167.53,1.38,302.69],.127,0x8e9292,'stone',10)
  b.solid(167.53,302.48,.29,.29,1.21)
}
/** Broken basalt and granite blocks. Two bevelled hexagonal rings retain sharp
 * fractures and darker, tide-worn faces. The bottom edge is under the sea. */
export function armour(b:Forms,x:number,z:number,w:number,d:number,y:number,seed:()=>number){
  const theta=turn*seed(),a=seed()*.31-.164,lean=.41*(seed()-.5)
  const low:XYZ[]=[],knee:XYZ[]=[],cap:XYZ[]=[]
  const faces=[0x81796b,0x6a645d,0x766d60,0x8f887d,0x626566,0x6b645e]
  const c=faces[Math.floor(seed()*faces.length)]
  for(let i=0;i<6;i++){
    const p=turn*(i+.19*seed())/6+theta
    const u=Math.sin(p)*w*(.872+.29*seed()),v=Math.cos(p)*d*(.88+.23*seed())
    low.push([x+u*1.13,-1.94,z+v*1.16])
    knee.push([x+u,y-.27-seed()*.51,z+v])
    cap.push([x+.54*u+lean,y+a*u-.084*v-seed()*.096,z+.57*v])
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    b.quad(low[i],low[j],knee[j],knee[i],0x4c4a43)
    b.quad(knee[i],knee[j],cap[j],cap[i],i%3?c:0x707071)
  }
  b.quad(cap[0],cap[1],cap[2],cap[3],c);b.quad(cap[3],cap[4],cap[5],cap[0],c)
}
function boundary(b:Forms){
  const p:Point[]=park.slice(1,18)
  b.slab([...p,[221.02,248.44],[101.83,248.38],[101.96,251.03],[85.65,250.83],[85.47,248.47],[-137.9,248.44]],-.035,.003,0xbeb7ac)
  for(let i=0;i<p.length-2;i++){
    if(i>8&&i<12)continue
    rampart(b,p[i],p[i+1],1.07)
  }
  rampart(b,[159.91,301.4],[159.09,301.22],1.07);rampart(b,[176.67,301.99],[183.3,301.26],1.07)
  for(let i=0;i<walk.length-2;i++){
    const a=walk[i],d=walk[i+1],w=dist(a,d)
    b.box((a[0]+d[0])*.5,.006,(a[1]+d[1])*.5,w+.31,.009,3.68,0xddd8c8,'stone',-Math.atan2(d[1]-a[1],d[0]-a[0]))
  }
  b.box(52.22,.007,256.57,356.23,.009,3.29,0xd4cec2)
  for(const x of [11.13,29.39,66.35,101.99,160.84])b.box(x,.012,270.27,2.39,.009,26.8,0xd5cfc4)
  for(let j=0;j<84;j++){
    const x=j*3.02-119.5
    b.box(x,.013,284.25,.074,.01,3.68,0x928a78)
    b.box(x,.011,256.52,.06,.01,3.21,0x998c7d)
  }
  // Granitic toe and tie rods follow the surveyed ragged shoreline, not a straight extrusion.
  const f=rng(53)
  for(let i=3;i<shore.length-1;i++){
    const a=shore[i],d=shore[i+1],len=dist(a,d),n=Math.ceil(len/2.72)
    // From west to east, the sea lies at (-dz,+dx). The inverse normal
    // used to put both rows of breakwater blocks on the pedestrian path.
    const dx=(a[1]-d[1])/len,dz=(d[0]-a[0])/len
    b.quad([a[0],-1.94,a[1]],[a[0],-.007,a[1]],[d[0],-.007,d[1]],[d[0],-1.94,d[1]],0x565852)
    for(let k=0;k<n;k++)for(let j=0;j<2;j++){
      const t=(k+.13+.41*f()+.29*j)/n
      const offset=1.19+j*2.38+.46*f()
      const x=lerp(a[0],d[0],t)+offset*dx,z=lerp(a[1],d[1],t)+offset*dz
      if(x< -180.14&&z<304)continue
      armour(b,x,z,1.44+f()*.67,1.33+f()*.7,-.067-.616*j+f()*.243,f)
    }
  }
}
function promenade(b:Forms,west:boolean,hardware=false){
  const base=west?-116:10
  for(let j=0;j<10;j++){
    const x=base+j*12.25
    if((x>8&&x<13)||(x>84&&x<103))continue
    if(!hardware)tree(b,x,287.38,j+(west?70:42))
    if(hardware&&j%2===0){
      seat(b,x+3.63,287.14,2.53)
      b.rod([x+1.65,0,287.29],[x+1.65,4.09,287.29],.079,slate,'stone',7,.055)
      b.rod([x+1.65,3.71,287.29],[x+1.65,4.24,287.29],.14,0xffefc2,'lamp',7)
      b.solid(x+1.65,287.29,.21,.21,4.26)
    }
  }
  if(hardware)return
  for(const x of west?[-119,-104,-97,-44,-20,4.85]:[8.2,17.46,36,63.6,71,82,140,150,185,198,211]){
    tree(b,x,west?252.05:252.74,Math.round(x*4+193))
  }
}
function restaurant(b:Forms,p:Point[],id:number){
  const height=id===346900285?8.5:id===376509790?4.26:3.45
  const glazed=id===346900285||id===376509790
  const centre:Point=[p.reduce((n,s)=>n+s[0],0)/p.length,p.reduce((n,s)=>n+s[1],0)/p.length]
  const recessed=p.map(([x,z]):Point=>[lerp(x,centre[0],.027),lerp(z,centre[1],.068)])
  b.slab(recessed,.004,height-.35,0x767770,'stone',glazed?0x5e5343:0xc1bcb0)
  b.slab(p,height-.35,height,id===346900285?0xb6c8c4:0xede9dc,'stone',0xe8e0d3)
  const cx=p.reduce((s,a)=>s+a[0],0)/p.length,cz=p.reduce((s,a)=>s+a[1],0)/p.length
  for(let i=0;i<p.length;i++){
    const a=p[i],d=p[(i+1)%p.length],l=dist(a,d)
    const u=(d[0]-a[0])/l,v=(d[1]-a[1])/l,yaw=-Math.atan2(v,u)
    const s=Math.sign((cx-a[0])*v-(cz-a[1])*u)
    const panel=(t:number,y:number,r:number,w:number,h:number,dep:number,c:number,glass=false)=>{
      b.box(lerp(a[0],d[0],t)-r*v*s,y,lerp(a[1],d[1],t)+r*u*s,w,h,dep,c,glass?'glass':'stone',yaw)
    }
    b.rail(a,d,.16,height)
    panel(.5,.17,.07,l,.33,.14,0x847766)
    panel(.5,.357,.075,l,.051,.238,0xe8e4d9)
    panel(.5,.09,.104,l,.085,.158,0x675d54)
    panel(.5,height-.32,.13,l,.14,.34,0x535655)
    if(l<1.33)continue
    const shop=glazed&&l>6
    if(shop){
      panel(.5,3.21,.46,l+.131,.116,1.23,0x725847)
      panel(.5,3.12,1.07,l+.151,.235,.11,0x3f564c)
      panel(.5,3.064,1.12,l+.16,.026,.069,0xe8cd9a)
      for(let j=0;j<Math.floor(l/.51);j++)panel((j+.55)/Math.floor(l/.51),3.271,.49,.083,.059,1.13,0x543d30)
      panel(.5,1.05,.213,l-.19,.086,.46,0xd8bf98)
      for(let j=0;j<Math.floor(l/.19);j++)panel((j+.55)/Math.floor(l/.19),.72,.107,.093,.578,.088,0x96745a)
    }
    if(!glazed&&l>5){
      // Louvered wet-room vents, door reveals and jambs at pedestrian scale.
      panel(.34,1.29,.129,1.366,2.45,.27,0x4a5858)
      panel(.34,1.18,.276,1.07,2.21,.071,0x807861)
      for(let j=0;j<8;j++)panel(.34,.39+j*.11,.327,.91,.045,.083,0x5f584a)
      panel(.34+.371/l,1.18,.365,.039,.443,.087,0xdcd3bb)
      panel(.34,2.68,.366,2.26,.109,.973,0xfffbf3)
      panel(.691,1.09,.213,.11,2.07,.097,0x8f9187)
    }
    const count=Math.max(1,Math.floor(l/1.57)),w=l/count
    const levels=height>6?2:1
    for(let j=0;j<count;j++){
      const t=(j+.5)/count
      for(let k=0;k<levels;k++){
        const y=.45+k*3.78
        const glassColour=[0x304e56,0x355661,0x434d4a,0x537679,0x31494c][(j+i+k)%5]
        panel(t,y+(glazed?1.25:1.94),.036,w-.126,glazed?2.52:.74,.078,glazed?glassColour:0x4e625d,glazed)
        if(glazed){
          panel(t,y+1.962,.105,w-.115,.074,.104,0x675e54)
          panel(t,y+2.24,.09,w-.111,.419,.037,0x233a3c,true)
          if((j+i+k)%3===1)for(let n=0;n<4;n++)panel(t,y+1.34+n*.124,.119,w-.114,.08,.076,0xb6a182)
          if(shop&&k===0&&j%3===1){
            panel(t,y+.93,.222,.335,.494,.161,0xa57847)
            panel(t,y+1.185,.206,.39,.04,.175,0xe7d6b7)
          }
        }else{
          for(let n=0;n<5;n++)panel(t,y+1.67+n*.112,.103,w-.16,.042,.11,0x859185)
        }
        panel(t,y+(glazed?-.02:1.5),.116,w-.06,.113,.32,0xf3e9d4)
        panel(t,y+2.56,.18,w+.013,.105,.45,glazed?0xad6345:0x6f7a7a)
        panel(j/count,y+1.29,.115,.101,2.98,.23,0xbcaa90)
        if(k>0){
          panel(t,y-.47,.041,w-.03,.54,.169,0xb9ae98)
          panel(t,y-.175,.11,w-.016,.066,.182,0x655e51)
        }
      }
    }
  }
}
export function parkland(k:CoastKit,buildings:Map<number,Point[]>){
  k.zone('seawall',45,288,424,b=>{boundary(b);promenade(b,true,true);promenade(b,false,true)})
  k.zone('pier',167.5,302.62,184,landing)
  k.zone('forest',26,299,471,b=>{
    promenade(b,true);promenade(b,false)
    for(let i=0;i<13;i++)if(i!==4)tree(b,216.5,311+i*11.13,170+i)
    for(const x of [-193.21,-177.79])tree(b,x,257.38,Math.round(x*3))
  })
  for(const [id,p] of buildings){
    if(id===231068755)continue
    const x=p.reduce((s,a)=>s+a[0],0)/p.length,z=p.reduce((s,a)=>s+a[1],0)/p.length
    const sail=id>=1024726904&&id<=1024726907
    k.zone(String(id),x,z,sail?129:195,b=>{if(sail)shade(b,p);else restaurant(b,p,id)})
  }
  k.zone('axis',-158,259,133,b=>{
    b.box(-164.38,.005,256.65,77,.013,15.66,0xc8c6bd,'mosaic')
    for(const x of [-193.21,-177.79]){
      b.box(x,.23,258.54,2.37,.46,9.94,stone)
      b.box(x,.48,258.54,2.2,.08,9.77,0x67874e)
      b.solid(x,258.54,2.37,9.94,.51)
    }
    for(const [a,d] of [[shore[1],shore[2]],[shore[3],shore[4]],[shore[4],shore[5]],[shore[5],shore[6]],[shore[6],shore[7]]])rampart(b,a,d)
  })
}

export function starRibbon(b:Forms){
  for(let i=1;i<starWalk.length;i++){
    const a=starWalk[i-1],d=starWalk[i]
    if(i<2)continue
    b.box((a[0]+d[0])/2,.004,(a[1]+d[1])/2,dist(a,d)+.15,.017,4.4,0xd1cab9,'stone',-Math.atan2(d[1]-a[1],d[0]-a[0]))
  }
}
