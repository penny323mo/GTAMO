/** The sides and backs nobody dresses up: stained render, kitchen and bathroom
 * windows, soil pipes and condensers. Fronts keep their own finish. */
import {inWell,window,type Painter,type Kind,type Paint,type Side,type Grid} from './facade-kinds.ts'
import type {Batch,Detail} from './architecture.ts'
import {billSize,billTint} from './wall-bills.ts'

const frosted:[number,number,number]=[104,118,116],smoke:[number,number,number]=[52,60,64]
const render=(p:Painter,r:()=>number,floor:number)=>{
  p.rect(0,0,1,1,'#d6d2c8',150,228)
  // Trowel patches, then the line where one floor's render met the next.
  for(let i=0;i<34;i++){const x=r(),y=r(),w=.05+r()*.2;p.shade(x,y,x+w,y+.03+r()*.12,r()<.5?'rgba(255,255,255,.05)':'rgba(60,56,48,.05)')}
  p.shade(0,0,1,.012,'rgba(40,36,30,.3)')
  if(floor===1){p.shade(.1,.3,.34,.62,'rgba(235,232,222,.34)');p.shade(.1,.3,.34,.312,'rgba(60,56,48,.2)')}
}
/** Street level: scuffed render over old glazed tiles. */
const base=(p:Painter,r:()=>number,floor:number)=>{
  render(p,r,floor);p.rect(0,0,1,.24,['#9fa9a4','#8f8c80','#a7a08e','#7f9390'][floor]!,165,120)
  for(let i=1;i<16;i++)p.shade(i/16,0,i/16+.004,.24,'rgba(50,48,42,.35)');for(let i=1;i<5;i++)p.shade(0,i*.048,1,i*.048+.004,'rgba(50,48,42,.35)')
  for(let i=0;i<14;i++){const x=Math.floor(r()*16)/16,y=Math.floor(r()*5)*.048;p.shade(x,y,x+1/16,y+.048,r()<.5?'rgba(0,0,0,.13)':'rgba(255,255,255,.1)')}
  p.shade(0,0,1,.05,'rgba(30,27,22,.28)')
}
/** Black mould and rust under an outlet. */
const run=(p:Painter,x:number,top:number,wide:number,length:number,rgb='34,32,27')=>{
  p.trickle(x,top,wide,length,rgb,.42);p.trickle(x-wide*.27,top,wide*.3,length*.62,rgb,.2);p.trickle(x+wide*.31,top,wide*.24,length*.8,rgb,.2)
}
export const servicePaints:Paint[]=[
  // A kitchen: one plain window with a square fan above it.
  {paint(p,r,f){render(p,r,f);window(p,r,[.3,.36,.7,.76],smoke,'#b9bcb8',2,.7);p.rect(.76,.62,.87,.73,'#4a4a46',90,150);p.frame(.76,.62,.87,.73,'#a9aaa4',.012,1);run(p,.815,.62,.09,.5,'52,38,22');run(p,.32,.36,.05,.36);p.weather(r,2.2)}},
  // Two narrow bathrooms with frosted louvres.
  {paint(p,r,f){render(p,r,f);for(const x of [.24,.62]){p.glass(x,.5,x+.15,.78,frosted,r,false);for(let i=1;i<6;i++)p.rect(x,.5+i*.047,x+.15,.506+i*.047,'#8d948f',170,150);p.frame(x,.5,x+.15,.78,'#c2c4bd',.012,1);run(p,x+.075,.5,.13,.34+r()*.14)}p.weather(r,2.2)}},
  // Nothing but weather.
  {paint(p,r,f){render(p,r,f);run(p,.3+r()*.4,1,.24,.9);run(p,r(),1,.12,.6);p.weather(r,3.4,1)
    if(f%2){let x=.25+r()*.5,y=.97,lean=(r()-.5)*.3;const line:[number,number][]=[[x,y]];while(y>.34&&line.length<40){if(r()<.3)lean=(r()-.5)*1.1;x=Math.max(.05,Math.min(.95,x+lean*.022));y-=.012+r()*.014;line.push([x,y]);if(r()<.1){let a=x,c=y;const way=r()<.5?-1:1,twig:[number,number][]=[[a,c]];for(let k=0;k<5;k++){a+=way*(.008+r()*.012);c-=.006+r()*.012;twig.push([a,c])}p.hair(twig,.8,.2)}}p.hair(line,1,.3)}}},
  // A stair or bedroom window with an old steel frame and a deep sill stain.
  {paint(p,r,f){render(p,r,f);window(p,r,[.22,.3,.78,.76],smoke,'#66716c',3,.66,'#c5c1b5');run(p,.27,.29,.08,.3);run(p,.73,.29,.08,.28);p.weather(r,2)}},
  // At street level: a roller shutter over a loading step.
  {paint(p,r,f){base(p,r,f);const steel=['#8d9492','#7d8a86','#98958a','#6f8290'][f]!;p.rect(.14,.02,.86,.72,'#5c5f5b',120);p.rect(.17,.02,.83,.64,steel,140,130,90)
    for(let i=0;i<20;i++){p.shade(.17,.02+i*.031,.83,.028+i*.031,'rgba(0,0,0,.22)');p.shade(.17,.036+i*.031,.83,.043+i*.031,'rgba(255,255,255,.12)')}
    p.rect(.17,.64,.83,.71,'#4e5350',185);run(p,.3+r()*.4,.62,.16,.5,'70,44,20');p.weather(r,1.6)}},
  // A steel back door, a meter box and an extract louvre.
  {paint(p,r,f){base(p,r,f);const door=['#5f6f68','#7a4a3c','#59646e','#83806f'][f]!;p.rect(.12,.02,.42,.58,'#4d4e49',120);p.rect(.14,.02,.4,.56,door,150,150,60);p.shade(.265,.02,.275,.56,'rgba(0,0,0,.4)');p.rect(.29,.27,.31,.31,'#c9c9bf',190,110,150)
    p.rect(.56,.42,.88,.7,'#3f423f',95);for(let i=0;i<9;i++)p.rect(.57,.43+i*.03,.87,.445+i*.03,'#9ba09b',180,140,70);run(p,.72,.42,.26,.34,'44,34,22')
    p.rect(.6,.12,.74,.32,'#b7b9b1',185);p.shade(.6,.22,.74,.225,'rgba(0,0,0,.4)');p.weather(r,1.6)}},
  // Barred, painted-over glass above a tiled base.
  {paint(p,r,f){base(p,r,f);p.glass(.18,.4,.82,.7,frosted,r,false);for(let i=0;i<13;i++)p.rect(.18+i*.0525,.38,.19+i*.0525,.72,'#6d7370',200,150,80);p.rect(.17,.53,.83,.545,'#6d7370',200,150,80);run(p,.24,.39,.1,.3);run(p,.77,.39,.1,.26);p.weather(r,1.8)}},
]
/** Which back-of-house front each bay at street level gets. */
export const groundOf=(seed:number,column:number)=>[4,2,5,6,2,5,4,6][mixed(seed*17+column*29)>>>5&7]!
/** Plain render colours by kind; the four glass towers are finished all round. */
const tones=[0xe2c3b8,0xb9ae9f,0xe8dcc0,0xe4e6e1,0xcfaea2,0xbdb1a2,0xe6cc93,0,0,0xddd3c0,0xb6b7ae,0xbcd2c3,0,0,0xc99a8a,0xcfcabd]
export const serviceTone=(kind:number)=>tones[kind]||undefined
/** At the pavement even a glass tower stands on stone. */
export const groundTone=(kind:number|undefined)=>(kind===undefined?undefined:serviceTone(kind))??0xc6c7c0
const mixed=(n:number)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return (n^(n>>>15))>>>0}
/** Each vertical stack repeats one room, as real plumbing does. */
export function stackOf(seed:number,column:number,columns:number){
  const n=mixed(seed*31+column*7+5)
  return columns>2&&(column===0||column===columns-1)&&n%3?2:[0,1,3,0,1,2,3,1][n>>>4&7]!
}
export function serviceRelief(k:Kind,f:Side,{bottom,rows,columns,span,step}:Grid,b:Batch,detail:Detail,condenser:(b:Batch,x:number,y:number,z:number)=>void){
  const w=f.width,h=f.top-bottom,from=Math.max(bottom,f.y)
  b.place(f)
  b.box(0,f.top-.1,.05,w+.02,.2,.24,k.trim)
  if(detail===2||f.top-from<2.5)return
  // A pipe stands between every two stacks; its branches reach the bathrooms.
  for(let i=1;i<columns;i++){
    if(inWell(f,i-1,columns,rows)||inWell(f,i,columns,rows))continue
    const n=mixed(f.seed+i*13),a=stackOf(f.seed,i-1,columns),c=stackOf(f.seed,i,columns)
    if(a!==1&&c!==1&&n%3)continue
    const x=(i-columns/2)*span,color=[0x8c8f88,0x6f625a,0xa9aaa2][n%3]!
    for(const o of n&8?[0,.2]:[0])b.box(x+o,(from+f.top)/2+.15,.12,.11,f.top-from+.3,.11,color,'drum')
    if(detail)continue
    for(let row=0;row<rows;row++){
      const y=bottom+row*step
      if(y<from||y>25)continue
      b.box(x,y+.12,.12,.16,.07,.16,color,'drum')
      for(const [room,side] of [[a,-1],[c,1]] as const)if(room===1)b.box(x+side*span*.16,y+.34*step,.1,span*.32,.075,.075,color,'iron')
    }
  }
  if(detail)return
  for(let row=0;row<rows;row++){
    const y=bottom+row*step
    if(y<from||y>21)continue
    for(let col=0;col<columns;col++){
      if(inWell(f,col,columns,rows))continue
      const room=stackOf(f.seed,col,columns),n=mixed(f.seed+row*101+col*17),x=(col+.5-columns/2)*span
      if(room===0||room===3)b.box(x,y+(room?.3:.36)*step-.04,.07,span*(room?.62:.46),.07,.18,k.trim)
      // Never on the ground floor: it would stand at people's feet or in a doorway.
      if(y>1.6&&room!==1&&n%5<(room===2?1:2)){
        const side=n&64?1:-1,cx=room===2?x:x+side*span*.12
        const at=y+.14*step
        condenser(b,cx,at,.07)
        // The drain hose goes to the edge of the bay and down there, clear of the window below.
        const edge=x+side*(span/2-.14)
        b.box((cx+edge)/2,at-.31,.05,Math.abs(edge-cx),.03,.03,0xc9cac3,'iron')
        b.box(edge,at-.31-.3*step,.05,.03,.6*step,.03,0xc9cac3,'iron')
      }
    }
  }
}

const paste=(b:Batch,u:number,y:number,out:number,tall:number,sheet:number,askew=0)=>{const [w,h]=billSize(tall);b.box(u,y,out,w,h,.002,billTint(sheet),'bill',askew)}
/** What hangs on a bare bay at eye level: meters and their pipes, a kitchen duct,
 * letter boxes, bills pasted over bills, or the little shrine of the earth god. */
function fixtures(b:Batch,x:number,low:number,h:number,span:number,n:number){
  const zinc=0xa4a8a6,grey=0x8c8f88,w=Math.min(span*.8,2.6),hand=n&32?1:-1
  // Cables along the wall, sagging from clip to clip, with one that drops to a junction box.
  const cable=low+h*.8,drop=x+hand*w*.42
  for(const [o,t] of [[0,.035],[.07,.022]] as const)b.box(x,cable+o,.05,span*.98,t,.03,0x3b3c3a,'iron')
  b.box(drop,cable-.35,.05,.025,.7,.025,0x3b3c3a,'iron');b.box(drop,cable-.78,.07,.17,.22,.09,0xc5c6bf)
  switch((n>>>6)%5){
    case 0:{
      // Water meters, one a flat, in rows off a rising main.
      const k=3+n%2
      b.box(x-hand*w*.3,low+h*.45,.08,.06,h*.9,.06,0x55707a,'drum')
      for(let i=0;i<k;i++){
        const y=low+.45+i*.3
        b.box(x-hand*w*.06,y,.08,w*.46,.035,.035,grey,'drum');b.box(x-hand*w*.1,y,.11,.15,.12,.13,0x2f5f8a);b.box(x-hand*w*.1,y+.065,.11,.1,.02,.1,0xd9d6c8)
      }
      break}
    case 1:{
      // The duct of a kitchen inside, up to the top of the storey, with its flanges and a grille.
      const u=x-hand*w*.18
      b.box(u,low+h*.62,.2,.44,h*.74,.34,zinc,'iron');for(const v of [.3,.55,.8])b.box(u,low+h*v,.19,.5,.05,.36,0x8b908e,'iron')
      b.box(u,low+h*.25-.16,.17,.56,.32,.3,0x7f8482,'iron');for(let i=0;i<4;i++)b.box(u,low+h*.25-.28+i*.075,.325,.48,.022,.02,0x4d5150,'iron')
      b.box(u+hand*.62,low+.9,.07,.3,.42,.12,0xbfc1ba);break}
    case 2:{
      // Letter boxes, some newer than others.
      for(let r=0;r<2;r++)for(let c=0;c<4;c++){
        const u=x+(c-1.5)*.31,y=low+1.2+r*.38,tone=[0xa9aeac,0x7f9a86,0xb8b2a2,0x94a4b0][(n>>>c+r*2)&3]!
        b.box(u,y,.07,.28,.34,.13,tone);b.box(u,y+.09,.138,.19,.025,.012,0x2c2e2d);b.box(u+.08,y-.06,.138,.03,.03,.012,0xd0c9a6)
      }
      b.box(x,low+1.79,.1,1.34,.03,.2,0x8f9390);break}
    case 3:{
      // Bills, pasted over one another and torn off again.
      for(let i=0;i<7;i++){
        // Side by side in two loose rows, now and then lapping over a neighbour.
        const q=mixed(n+i*71),u=x+((i%4+.5)/4-.5+(i>3?.11:0)+((q&63)/63-.5)*.07)*w*.82,y=low+(i>3?1.12:1.62)+((q>>>6&31)/31-.5)*.16,tall=.36+(q>>>11&7)*.022
        paste(b,u,y,.032+i*.003,tall,(n>>>9)+i*5,((q>>>15&15)/15-.5)*.1)
      }
      break}
    default:{
      // The earth god of the doorway: a red tablet in a tiled box, an orange and the incense.
      const u=x-hand*w*.16
      b.box(u,low+.06,.14,.5,.12,.26,0x9a5a46);b.box(u,low+.33,.05,.46,.44,.08,0xa3271f);for(const e of [-1,1])b.box(u+e*.225,low+.33,.11,.05,.44,.2,0xb5382b)
      b.box(u,low+.57,.12,.58,.06,.26,0xc89a34);b.box(u,low+.33,.095,.2,.3,.012,0xd9b04a);b.box(u,low+.33,.103,.13,.24,.008,0x7d1712)
      b.box(u,low+.16,.19,.1,.08,.1,0xc8a24a);for(const e of [-.02,0,.02])b.box(u+e,low+.25,.19,.007,.13,.007,0x8a3a2a);for(const e of [-1,1])b.box(u+e*.15,low+.15,.2,.07,.06,.07,0xe28a24,'drum')
      // And above it a pipe with its valve.
      b.box(x+hand*w*.1,low+h/2,.09,.09,h,.09,grey,'drum');b.box(x+hand*w*.1,low+1.1,.11,.16,.1,.15,0xa8322a,'drum')}
  }
}

/** Modelled parts over the street-level paintings: what the hand could touch. */
export function groundRelief(f:Side,low:number,top:number,columns:number,b:Batch,detail:Detail){
  if(detail===2)return
  const span=f.width/columns,h=top-low,trim=0x8d8a80
  b.place(f)
  b.box(0,top-.06,.09,f.width,.16,.2,0xb9b5aa)
  if(detail)return
  for(let c=0;c<columns;c++){
    const x=(c+.5-columns/2)*span,front=groundOf(f.seed,c),at=(u:number)=>x+(u-.5)*span,y=(v:number)=>low+v*h,n=mixed(f.seed+c*53)
    if(c)b.box(x-span/2,low+h/2,.075,.16,h,.09,0xa9a69b)
    if(front===4){
      // The shutter's drum box and its two guide rails.
      b.box(x,y(.7),.17,span*.72,.3,.28,0x767d7a,'iron')
      for(const u of [.155,.845])b.box(at(u),y(.32),.085,.09,h*.62,.11,0x6b716e,'iron')
      b.box(x,low+.05,.16,span*.74,.1,.26,trim)
      // Nobody opens it every day: plumbers and movers have left their paper on the slats.
      for(let i=0;i<(n>>>7)%4;i++){const q=mixed(n+i*37);paste(b,x+((i+.5)/3-.5)*span*.5+((q&31)/31-.5)*.1,low+1.15+((q>>>5&31)/31)*.42,.05+i*.002,.24+(q>>>10&3)*.05,[2,5,9,13,14,1,8][q%7]!,((q>>>13&15)/15-.5)*.12)}
    }else if(front===5){
      for(const u of [.12,.42])b.box(at(u),y(.3),.08,.07,h*.57,.1,0x55574f,'iron')
      b.box(at(.27),y(.59),.14,span*.36,.09,.24,trim)
      b.box(at(.27),low+.05,.19,span*.36,.1,.32,trim)
      b.box(at(.67),y(.22),.12,span*.14,h*.2,.17,0xb7b9b1)
      b.box(at(.67),y(.37),.08,.05,h*.1,.05,0x8c8f88,'iron')
      if(n&2048)paste(b,at(.5),low+1.5,.034,.38,(n>>>12)%16,((n>>>16&15)/15-.5)*.05)
    }else if(front===6){
      b.box(x,y(.375),.12,span*.7,.08,.2,trim)
      b.box(x,y(.735),.13,span*.72,.07,.22,trim)
      for(let i=0;i<13;i++)b.box(at(.185+i*.0525),y(.55),.1,.022,h*.33,.022,0x6d7370,'iron')
    }else fixtures(b,x,low,h,span,n)
  }
}
