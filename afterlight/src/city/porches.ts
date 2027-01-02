/** Street doors of houses without a shop: two steps, a surround, a gate,
 * bells and letter boxes, and planters or a ramp beside it. */
import type {Batch,Detail} from './architecture.ts'
type Wall={width:number;seed:number;street:boolean;y:number;top:number}
const mixed=(n:number)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return (n^(n>>>15))>>>0}
const stone=[0x8d8478,0x6f6a63,0xa39a8a,0x7d7168],doors=[0x3c4a44,0x5b3a30,0x34424f,0x6a5a3c,0x7b2f2a]
/** Where along the wall the doors stand: one, or one every score of metres. */
export function doorways(f:Wall,columns:number){
  // Behind the street only a wide wall has a door of its own.
  if(f.y>.1||f.width<(f.street?4.6:7.5)||f.top<4)return []
  const n=Math.max(1,Math.round(f.width/(f.street?21:32))),list:number[]=[]
  for(let i=0;i<n;i++){
    const c=Math.min(columns-1,Math.floor((i+.5)*columns/n+(mixed(f.seed+i*7)%3-1)*(columns/n>3?1:0)))
    const x=(c+.5-columns/2)*f.width/columns
    if(!list.some(o=>Math.abs(o-x)<4))list.push(x)
  }
  return list
}
/** The plinth, its coping, and every door in it. Nothing reaches further out
 * than half a metre, so the pavement stays as wide as it was mapped. */
export function porches(f:Wall,columns:number,b:Batch,detail:Detail){
  const w=f.width,tone=stone[mixed(f.seed)%4]!
  const list=doorways(f,columns)
  // The plinth stops at each door instead of running across it.
  let from=-w/2
  for(const x of [...list,Infinity]){
    const to=Math.min(w/2,x-1.02)
    if(to-from>.2){
      b.box((from+to)/2,.25,.12,to-from,.5,.29,tone)
      if(detail<2)b.box((from+to)/2,.53,.14,to-from,.07,.36,0xb5ad9d)
    }
    from=x+1.02
  }
  if(detail===2)return
  for(const [i,x] of list.entries()){
    const n=mixed(f.seed*3+i*17),trim=[0xc8c0b0,0x9b938a,0x6b5a50,0xd6d0c2][n&3]!,leaf=doors[n%5]!
    b.box(x,1.55,.06,2.04,3.1,.2,trim)
    b.box(x,1.3,.17,1.28,2.36,.06,leaf,'iron')
    b.box(x,3.02,.38,2.3,.13,.66,trim)
    b.box(x,.09,.3,1.9,.18,.5,0xa8a196)
    if(detail)continue
    b.box(x,.24,.24,1.5,.13,.3,0xb9b2a6)
    if(n&8){
      // A folding gate drawn across the door.
      for(let k=0;k<11;k++)b.box(x-.6+k*.12,1.36,.23,.022,2.1,.022,0x9aa09c,'iron')
      for(const y of [.75,1.4,2.05])b.box(x,y,.235,1.26,.03,.03,0x7f8682,'iron')
    }else{
      b.box(x,1.72,.205,.86,1.1,.03,0x51666a,'glass')
      b.box(x+.5,1.18,.24,.04,.34,.05,0xc9b88a,'iron')
    }
    b.box(x,2.62,.2,1.28,.2,.05,0xe9dfc2,'warm')
    // House number, bells, and the letter boxes.
    b.box(x+.82,2.35,.175,.24,.17,.03,0x2c5a8c)
    b.box(x-.83,1.45,.18,.17,.34,.04,0xb9bcb8,'iron')
    // The boxes hang on the door post: a wider bank would reach across the next window.
    const side=n&16?1:-1,at=x+.83
    b.box(at,1.42,.22,.34,.92,.13,0x7e8a86,'iron')
    b.box(at,1.42,.288,.012,.9,.012,0x4e5754,'iron')
    for(let k=1;k<4;k++)b.box(at,.96+k*.23,.288,.34,.012,.012,0x4e5754,'iron')
    for(let k=0;k<8;k++)b.box(at+(k%2?.085:-.085),1.13+(k>>1)*.23,.287,.1,.018,.008,0x2f3634,'iron')
    // Pot plants on the other side, as people keep them.
    if(n%3)for(let k=0;k<2+n%2;k++){
      const px=x-side*(1.35+k*.44)
      if(Math.abs(px)+.25>w/2)break
      b.box(px,.13,.37,.3,.26,.26,[0x9a5638,0x4d6d78,0xc9c2b4][(n>>>k)%3]!)
      // Several small sprays, each its own way round, read as a shrub.
      for(let j=0;j<5;j++){
        const m=mixed(n+k*31+j*7),tall=.2+(m%7)*.025
        b.box(px+((m>>>3)%9-4)*.024,.3+tall*.5+(j>2?.13:0),.37+((m>>>6)%7-3)*.02,.15+(m%5)*.02,tall,.11,[0x46713f,0x5d8248,0x3a5f38,0x74944f][m>>>9&3]!,'leaf',(m%13)*.5)
      }
    }
  }
}
