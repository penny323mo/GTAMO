import type {Batch,Edge} from './sightline-kit.ts'
import {TintFilm} from './xian-finish.ts'
import {locate} from './sightline-kit.ts'
import type {Point} from '../world/types.ts'

/** The broad blue spandrels and the open frame on top are visible together
 * from the cultural centre footbridge. Module widths are artist estimates. */
export type Cuts={body:Batch;medium:Batch;close:Batch}
const back=0x40565c,frame=0x8b9d9f,silver=0xb5c0bc,rail=0x646d6a
const tints=[0x446773,0x538095,0x4d7183,0x34576a,0x718d98,0x7797a0]
function hash(n:number){
  let x=Math.imul(n+6357,0x94d049bb)
  x=Math.imul(x^(x>>>14),0x7feb352d)
  return (x^(x>>>15))>>>0
}
export function tower({body:b,medium:m,close:d}:Cuts,faces:Edge[],ring:Point[],height:number,levels:number){
  const film=new TintFilm()
  const roof=height-4.47,datum=13.27,count=levels-3,pitch=(roof-datum)/count
  const x=111.18,z=115,inside=(k:number)=>ring.map(([u,v]):Point=>[x+(u-x)*k,z+(v-z)*k])
  // Perforated parapet, maintenance walk, inset plant and a return on each end.
  b.polygon(inside(.982),datum-.02,roof-.22,back,'window')
  b.polygon(ring,roof-.25,roof+.12,rail)
  b.polygon(inside(.86),roof+.11,roof+.49,0xa2a6a1)
  const f0=faces[0]
  b.panel(f0,28.12,roof+1.46,-18.3,21.5,2.43,15.65,0x8c9694)
  m.panel(f0,28.12,roof+2.74,-18.3,21.86,.17,15.96,0xc7ccc7,'alloy')
  for(let k=0;k<6;k++){
    const h=9.12+5.99*k
    m.panel(f0,h,roof+.961,-6.85,4.75,.89,3.15,0x87928f,'alloy')
    m.panel(f0,h,roof+1.418,-6.85,4.87,.05,3.22,0x4c615f,'reveal')
    for(let i=0;i<8;i++)m.panel(f0,h,roof+1.455,-8.2+.383*i,4.74,.064,.074,0xb5b7af,'alloy')
  }
  faces.forEach((f,k)=>{
    // The outer glazing is built as bands with a recessed gasket, projecting
    // sill and transom. Staggered interior blinds break up the reflections.
    const cols=k%2===0?32:24,w=f.l/cols
    for(let i=0;i<count;i++){
      const y=datum+i*pitch,edge=0x85a3ab
      const tint=k===0||k===3?[0x6492a1,0x6b98a9,0x5c8696][i%3]:[0x5a7988,0x608797,0x608190][i%3]
      b.panel(f,f.l*.5,y+pitch*.671,-.077,f.l+.01,pitch*.658,.145,tint,'window')
      b.panel(f,f.l*.5,y+pitch*.17,-.094,f.l+.006,pitch*.342,.181,i%2?0x8fabb0:edge,'alloy')
      if(i%3===0)m.panel(f,f.l*.5,y+.58,.009,f.l,.047,.063,0x859da1,'alloy')
      m.panel(f,f.l*.5,y+.031,.023,f.l,.069,.1,frame,'alloy')
      m.panel(f,f.l*.5,y+pitch*.343,.015,f.l,.081,.112,0x405258,'reveal')
      m.panel(f,f.l*.5,y+pitch*.985,.013,f.l,.041,.085,rail,'alloy')
      if(i<9)d.panel(f,f.l*.5,y+pitch*.785,.02,f.l,.026,.068,0x43565d,'alloy')
      for(let col=0;col<cols;col++){
        const n=hash(371*k+i*257+col),mid=(col+.5)*w
        if(n%15===0||n%17===2){
          const open=n%3===0?.58:1,h=pitch*.619*open
          const colour=n%4?0x8c9e9d:0xaa9d89
          if(n%3)m.panel(f,mid,y+pitch*.965-h/2,.001,w-.085,h,.015,colour,'lit')
          else film.add(f,mid,y+pitch*.965-h/2,w-.085,h,colour)
        }else if(n%4===1){
          film.add(f,mid,y+pitch*.664,w-.083,pitch*.605,tints[n%6])
        }
      }
    }
    for(let i=0;i<=cols;i++){
      const border=i===0||i===cols
      const a=border?(i===0?.087:f.l-.087):i*w
      m.panel(f,a,(roof+datum)*.5,.027,border?.184:.065,roof-datum,border?.147:.084,border?0xbac5c1:0x637c85,'alloy')
      if(!border)d.panel(f,a,(roof+datum)*.5,.075,.015,roof-datum,.018,0xb3bbbc,'alloy')
    }
    // Keep the outer screen open even at long range. Each end returns over
    // the top sill. The roof plant is completely separate from this frame.
    const length=f.l-3.2,n=k%2?10:14
    for(const y of [roof+.16,height-.095])b.panel(f,f.l/2,y,-1.62,length+.225,.19,.195,silver,'alloy')
    for(let i=0;i<=n;i++){
      const a=1.6+i*length/n
      b.panel(f,a,(roof+height)*.5,-1.62,.175,height-roof,.17,silver,'alloy')
      m.panel(f,a+.085,roof+2.26,-1.54,.036,4.27,.038,0xd5dbd2,'alloy')
      if(i<n){
        const mid=a+length/(2*n)
        m.panel(f,mid,roof+2.21,-1.66,length/n,.114,.142,frame,'alloy')
        m.panel(f,mid,roof+2.21,-1.644,.073,4.26,.132,frame,'alloy')
      }
      if(i%3===0){
        const [x1,z1]=locate(f,a,-1.65),[x2,z2]=locate(f,a,-3.37)
        m.beam([x1,height-.19,z1],[x2,roof+.14,z2],.11,0x8b9693)
      }
    }
  })
  film.finish({body:b,medium:m,close:d})
}
