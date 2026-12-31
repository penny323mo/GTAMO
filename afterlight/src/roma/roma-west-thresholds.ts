/** Observed sequence at 05:02–05:29. Fit within the last existing structural
 * bays on the way to the driveways, leaving the original slab and piers. */
import {at,rnd,tone} from './west-kit.ts'
import {counterMark} from './roma-west-fascia.ts'
import {imprint} from './roma-west-ink.ts'
import {gold,milk} from './roma-west-type.ts'
import {room} from './west-panes.ts'
import type {Front} from './roma-west-corners.ts'

function hanging({fine,f}:Front,x:number,j:number){
  const high=2.59+.074*rnd(j*17),h=.36+.192*rnd(119+j),lean=(rnd(j*5)-.5)*.132
  const rings=[[0,.012],[.13,.064],[.36,.121],[.65,.128],[.91,.072],[1,.014]]
  const p=(i:number,k:number)=>{
    const [t,r]=rings[i],angle=k*Math.PI/5
    return at(f,x+lean*t+Math.cos(angle)*r,high-h*t,-.331+Math.sin(angle)*r*.716)
  }
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<10;k++){
    const c=tone(j%2?0xb4481d:0xc06d2e,.69+.48*rnd(j*48+i*11+k))
    fine.quad(p(i,k),p(i,k+1),p(i+1,k+1),p(i+1,k),c)
  }
  fine.trim(f,x,(high+3.101)*.5,-.314,.019,3.108-high,.034,0xa48d6b)
}

export function thresholds(s:Front,a:number,w:number,i:number){
  const {b,f,metal,fine,wall,pink}=s
  if(s.avenue||i<(pink?8:6))return false
  counterMark(s,a,w,i)
  const brown=0x704840,brass=0xb19464,dark=0x323232
  const lobby=!pink&&i===8
  b.panel(f,a,2.28,-2.28,w,4.649,.124,lobby?0x2b2523:0x625044,'reveal')
  b.panel(f,a,.118,-.859,w,.231,2.581,lobby?0x654442:0x5e5750)
  for(const k of [-1,1])wall.trim(f,a+k*(w*.5-.083),2.247,.282,.172,4.488,2.629,lobby?brown:0x9e9284)
  if(lobby){
    wall.trim(f,a,4.143,.447,w,.779,2.834,brown)
    b.panel(f,a,1.78,-1.967,w-.617,3.086,.115,0x343437,'window')
    for(const k of [-1,1]){
      metal.trim(f,a+.127*k,1.382,-1.814,.039,.712,.098,brass)
      metal.trim(f,a+k*(w*.5-.148),1.972,.427,.285,3.932,.438,0x7c5145)
      for(let j=0;j<7;j++)fine.trim(f,a+k*(w*.5-.148),.529*j+.359,.434,.282,.02,.041,0x9e7864)
    }
    b.panel(f,a,3.714,-.867,.446,.046,.268,0xe6c48a,'lit')
    metal.trim(f,a-.918,1.242,-1.681,.801,1.864,.381,dark)
    for(let k=0;k<2;k++)for(let j=0;j<7;j++){
      const x=a-1.111+k*.39,y=.466+j*.258
      fine.face(f,x-.18,x+.18,y-.111,y+.11,-1.665,0x65594f)
      fine.face(f,x-.123,x+.123,y+.027,y+.052,-1.661,dark)
    }
    metal.trim(f,a-w*.5+.146,1.495,.489,.156,.286,.067,0x515252)
    wall.trim(f,a-.53,.231,.367,1.643,.12,1.832,0x8c5351)
    for(let j=0;j<2;j++)metal.trim(f,a+.854,.17+j*.088,.397-j*.292,.891,.092,.362,0x898078)
    return true
  }
  if(!pink&&i>=9){
    const right=i===10
    const colour=right?0x98a990:0xc3bda9
    wall.trim(f,a,2.264,.11,w,4.53,.132,colour)
    b.panel(f,a,1.91,.175,w*.726,3.348,.161,right?0x668079:0x9b9785,'window')
    room(s,a,w*.726-.02,.25,3.57,.256,right?'hardware':'watches')
    b.panel(f,a,3.98,.3,w-.24,.8,.3,right?0x24533f:0x7a2432)
    imprint(s,a,3.98,.456,w-.6,.66,right?{zh:'順風五金',pt:'FERRAGENS SON FONG',ink:gold}:{zh:'朗日珠寶',pt:'OURIVESARIA LONG IAT',ink:milk})
    metal.trim(f,a,1.917,.31,.087,3.371,.121,dark)
    for(const k of [-1,1])metal.trim(f,a+k*w*.368,1.917,.319,.093,3.352,.123,dark)
    for(let j=0;j<7;j++)fine.trim(f,a,3.71+j*.094,.285,w-.357,.054,.143,0x77796f)
    return true
  }
  const cool=!pink&&i===7,roast=!pink&&i===6
  const colour=cool?0x6d3224:roast?0x88482c:i===9?0xe3ce98:0x28685e
  b.panel(f,a,3.874,.269,w,1.189,.464,colour)
  b.panel(f,a,3.262,.444,w-.132,.069,.29,0xecc693,'lit')
  const left=a-w*.5
  if(cool){
    b.panel(f,a,1.689,.157,w-.426,2.911,.17,0x252e43,'window')
    for(let j=0;j<3;j++){
      metal.trim(f,a,.813+j*.834,.356,w-.626,.505,.127,j===1?0x284369:0x303854)
      b.panel(f,a,1.059+j*.838,.361,w-.733,.051,.136,0xa4c9dc,'lit')
      const pitch=(w-.738)/5
      for(let k=0;k<5;k++){
        const u=a+(k-2)*pitch,y=.825+j*.834
        fine.face(f,u-pitch*.464,u+pitch*.464,y-.229,y+.197,.359,tone(0x33568c,.68+.51*rnd(k*17+j)))
        fine.face(f,u-pitch*.44,u+pitch*.204,y+.148,y+.171,.369,0x799cbb)
        for(let i=0;i<8;i++){
          const x=u+pitch*(rnd(k*51+i*2+j)-.5)*.8,h=y-.192+.289*rnd(77*k+13*i)
          fine.face(f,x-.008,x+.009,h,h+.021,.373,0x8195ac)
        }
      }
    }
    b.panel(f,left+.21,3.873,1.343,.15,.937,1.702,dark,'alloy')
    for(const k of [-1,1]){
      const u=left+.21+k*.059
      b.beam(at(f,u,4.37,.04),at(f,u,4.37,2.205),.066,0x817769)
      metal.trim(f,left+.086*k+.21,3.439,2.199,.034,.031,1.703,0xb43935)
    }
    return true
  }
  const tint=roast?0x62402b:0x47534f
  b.panel(f,a,1.733,.037,w-.435,3.039,.054,tint,'shop')
  for(let j=0;j<=4;j++)metal.trim(f,left+.208+j*(w-.416)/4,1.73,.139,.056,3.042,.131,brass)
  b.panel(f,a,1.472,-1.533,w*.784,2.234,.347,0xb89666,'reveal')
  if(!roast)room(s,a,w-.45,.24,3.22,.064,i===8?'cafe':i===9?'watches':'tea')
  if(roast){
    for(let j=0;j<6;j++){
      const u=left+.49+j*(w-.98)*.2
      b.panel(f,u,3.173,.419,.119,.074,.151,0xffdc99,'lit')
      hanging(s,u,j)
    }
    metal.trim(f,a,3.116,-.281,w-.333,.058,.091,0xb59e80)
    for(const y of [1.32,1.806]){
      metal.trim(f,a,y,-.187,w*.864,.063,.761,0xc0b8a2)
      for(let j=0;j<8;j++){
        const u=a+(j-3.5)*w*.104
        fine.trim(f,u,y+.114,-.297,w*.096,.16,.457,j%3?0xd3c4a2:0xa36736)
      }
    }
    b.panel(f,a-.66,.718,.162,w*.606,.899,.256,0x97632d)
    metal.trim(f,a-.66,1.196,.476,w*.67,.092,.594,brass)
  }else{
    b.panel(f,a,1.186,-.539,w*.606,.527,.595,i===10?0xe7c698:0xaf9761,'lit')
    for(const k of [-1,1])metal.trim(f,a+k*w*.411,3.932,.612,.067,1.082,.202,0xb6a47a)
  }
  return true
}
