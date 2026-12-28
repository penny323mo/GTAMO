import {Float32BufferAttribute} from 'three'
import {Form,type V} from './furnish-form.ts'
import {tower} from './lakeview-profile.ts'

export class Curtain extends Form{
  private uv:number[]=[]
  pane(a:V,b:V,c:V,d:V,start:number,end:number,row:number,gain:number){
    this.quad(a,b,c,d,0xffffff,gain)
    const u=start/54,v=end/54
    this.uv.push(u,row/8,v,row/8,v,(row+1)/8,u,(row+1)/8)
  }
  geometry(){
    const shape=super.geometry()
    shape.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    return shape
  }
}

const dark=0x172532,steel=0x516679,pale=0xb2b7be
const {edges,at,cap}=tower
const base=15.24,pitch=3.405
// These are bands of the visible envelope. They are not cadastral levels.
const courses=27,ledge=base+courses*pitch
const decks=new Set([6,14,18,23])
const nose=(i:number)=>Math.max(0,1-((i-11)/9)**4)
const end=(i:number)=>Math.max(0,1-Math.min(i,edges.length-i,Math.abs(i-28))/4)
function offset(i:number,k:number){
  const bevel=k>=24?.88+end(i)*2.55:.19*end(i)
  const balcony=decks.has(k)?nose(i)*2.17+.34:0
  return 1.52+bevel+balcony+.12*Math.sin(i*1.27)
}
function strip(f:Form,i:number,b:number,t:number,d:number,e:number,r:number,s:number,color:number,gain=1){
  f.quad(at(i,b,d),at(i+1,b,e),at(i+1,t,s),at(i,t,r),color,gain)
}

export function wings(glass:Curtain,shell:Form,metal:Form,fine:Form){
  for(let i=0;i<edges.length;i++){
    const j=(i+1)%edges.length,{n,start}=edges[i]
    const coating=.94+.1*Math.sin(i*.62)+.04*Math.cos(i*1.8)
    for(let k=0;k<courses;k++){
      const y=base+k*pitch,a=offset(i,k),b=offset(j,k)
      const pa=offset(i,Math.max(0,k-1)),pb=offset(j,Math.max(0,k-1))
      const front=Math.min(a,pa)-.54,back=Math.min(b,pb)-.54
      const deck=decks.has(k)||decks.has(k-1)
      const plate=deck?.35:.18
      const tone=decks.has(k)?.57:coating*(.82+.22*k/courses)
      const u=start+Math.floor(k/8)*13.5
      glass.pane(at(i,y,a),at(i+1,y,b),at(i+1,y+pitch,b),at(i,y+pitch,a),u,u+n,k,tone)
      // Real soffit and spandrel edge. The deep returns at the four
      // recessed terraces are present even on the bridge approach.
      strip(shell,i,y,y+plate,front,back,front,back,deck?steel:dark)
      strip(shell,i,y,y,pa,pb,front,back,deck?pale:steel,.71)
      strip(metal,i,y+plate,y+plate,front,back,a,b,steel)
      strip(metal,i,y+1.04,y+1.14,a-.26,b-.26,a-.26,b-.26,0x29323e)
      strip(metal,i,y+1.14,y+1.205,a-.27,b-.27,a-.26,b-.26,0x95a5b2)
      if(deck){
        strip(shell,i,y+plate,y+plate+.075,front-.035,back-.035,front-.035,back-.035,pale)
        if(decks.has(k)&&i>=3&&i<=18){
          // Guard glazing, open rail and spaced supports, not a filled floor.
          strip(shell,i,y+.38,y+.98,front+.16,back+.16,front+.16,back+.16,0x496073)
          strip(metal,i,y+1.02,y+1.13,front+.05,back+.05,front+.05,back+.05,pale)
          if(i%2===0)metal.pipe(at(i,y+.32,front+.16),at(i,y+pitch,front+.16),.117,.117,0x8893a0,6,false)
        }
      }
      if(i<29&&k<11){
        // Fin blades run in front of the ceramic air grille.
        for(const h of [.44,.62,.8])strip(fine,i,y+h,y+h+.048,a-.13,b-.13,a-.21,b-.21,0x617482)
      }
    }
    const a=offset(i,courses-1),b=offset(j,courses-1)
    const cut=(q:number)=>4.82+.69*end(q)
    strip(shell,i,ledge,ledge,cut(i),cut(j),a,b,0x84909b)
    strip(shell,i,ledge,110.61,cut(i),cut(j),cut(i),cut(j),0x354351)
    // Two outward stepped bands and a recessed dark reveal under the
    // pale floating roof. The rear court is never spanned by the cap.
    let left=cut(i),right=cut(j)
    for(const [lo,hi,d,color] of [[110.61,111.95,2.58,pale],[111.95,112.12,.42,dark],[112.12,112.8,.1,0xd3d3d0]]){
      strip(shell,i,lo,hi,d,d,d,d,color)
      // Each return stops at the previous lip. Only the thin recessed
      // edge carries the dark finish, leaving a continuous silver soffit.
      strip(shell,i,lo,lo,left,right,d,d,0xd5d4d0,.96)
      left=right=d
    }
    strip(metal,i,111.94,111.94,2.36,2.36,2.26,2.26,0x283440)
    strip(shell,i,112.8,112.8,.1,.1,.91,.91,0xb5b9bb)
    strip(shell,i,112.8,112.36,.91,.91,.91,.91,0x69727a)
    strip(metal,i,112.59,112.64,.08,.08,.08,.08,0x9b9d9e)
    if(i<30)metal.pipe(at(i,ledge,a+.38),at(i,111.95,a+.38),.127,.127,0x9da5ac,6,false)
  }
  cap(shell,112.36,()=>.91,0x889196,true)
}
