/** Hotel Lisboa entrance tower. The lower hall and the high wing have
 * different rooflines. See design/roma/lisboa-crown.md for the viewing angles. */
import type {Point} from '../world/types.ts'
import {tau,type Form,type V} from './furnish-form.ts'

type Crown={stone:Form;trim:Form;metal:Form;detail:Form;lights:Form}
const porcelain=0xf1eee3,shade=0xbeb9ae,gold=0xd59a3e,amber=0xffc75e

export function birdcageCrown(q:Crown,[x,z]:Point){
  const at=(a:number,y:number,r:number):V=>[x+r*Math.cos(a),y,z+r*Math.sin(a)]
  const {stone,metal,lights,trim,detail}=q
  // The white ends curl up beyond the darker lip. Every fourth fold runs
  // into a self-supporting open rib, with a much narrower shaded core behind.
  stone.column(x,z,[[43.38,20.59],[43.58,18.72],[44.86,12.2],[46.94,6.58],[48.53,5.16]],shade,32)
  const folds=[[43.87,21.22],[43.69,19.44],[45.11,12.2],[48.59,5.11]]
  for(let j=0;j<88;j++){
    const a=tau*j/88
    const pt=(i:number,k:number,dy=0)=>at(a+tau*k/88,folds[i][0]+dy,folds[i][1])
    for(let i=0;i<3;i++){
      const f=i?trim:stone
      f.quad(pt(i,-.27),pt(i+1,-.27),pt(i+1,.27),pt(i,.27),porcelain)
      for(const k of [-.27,.27]){
        const side=i===0?metal:detail
        side.quad(pt(i,k),pt(i+1,k),pt(i+1,k,-.26),pt(i,k,-.26),k<0?0x928e83:shade)
      }
      if(!i||j%4===0)lights.quad(pt(i,-.095,.034),pt(i+1,-.095,.034),
        pt(i+1,.095,.034),pt(i,.095,.034),0xffebc3)
    }
    metal.quad(pt(0,-.27),pt(0,.27),pt(0,.27,-.26),pt(0,-.27,-.26),porcelain)
    detail.quad(pt(0,.27,-.26),pt(1,.27,-.26),pt(1,-.27,-.26),pt(0,-.27,-.26),shade)
  }

  stone.column(x,z,[[48.4,1.32],[54.55,1.32],[55.08,3.42],[55.19,3.42]],0x49494a,12)
  const curve=[[48.41,5.11],[49.7,4.08],[51.31,3.42],[53.14,3.30],[54.62,3.65],[55.58,4.25]]
  for(let j=0;j<22;j++){
    const pt=(i:number,k:number,d=0)=>at((j+k)*tau/22,curve[i][0],curve[i][1]+d)
    for(let i=0;i<curve.length-1;i++){
      stone.quad(pt(i,-.19),pt(i+1,-.19),pt(i+1,.19),pt(i,.19),porcelain)
      for(const k of [-.19,.19])trim.quad(pt(i,k),pt(i+1,k),pt(i+1,k,-.5),pt(i,k,-.5),k<0?shade:0xd9d3c7)
      detail.quad(pt(i,.19,-.5),pt(i+1,.19,-.5),pt(i+1,-.19,-.5),pt(i,-.19,-.5),shade)
      if(i>1)lights.quad(pt(i,-.04,.024),pt(i+1,-.04,.024),pt(i+1,.04,.024),pt(i,.04,.024),0xffebc3)
    }
    trim.quad(pt(5,-.19),pt(5,.19),pt(5,.19,-.5),pt(5,-.19,-.5),porcelain)
  }

  // Alternating facets on the brass reflector catch daylight even with
  // the lamps off. Two rows of outward spokes frame the taller centre bead.
  stone.column(x,z,[[55.17,1.62],[55.94,1.84]],gold,12)
  for(let j=0;j<16;j++){
    const p=(k:number,y:number,r:number)=>at(tau*(j+k)/16,y,r)
    const a=p(0,56.94,3.66),b=p(1,56.94,3.66),c=p(.5,57.84,3.39),d=p(1.5,57.84,3.39)
    stone.quad(p(0,55.91,1.82),a,b,p(1,55.91,1.82),j%2?0x935a24:0xb37431)
    const tri=(u:V,v:V,w:V,h:number)=>stone.tri(stone.vertex(u,h),stone.vertex(v,h),stone.vertex(w,h))
    tri(a,c,b,j%2?0xe6ab43:0xf6ca69)
    tri(c,d,b,j%2?0x95652d:0xb07a38)
    stone.quad(c,p(.5,58.2,.33),p(1.5,58.2,.33),d,0xa07135)
    metal.pipe(a,b,.074,.074,0x654f34,4,false)
    detail.pipe(a,c,.047,.047,0x684526,5,false)
    detail.pipe(c,b,.047,.047,0x684526,5,false)
  }
  // Keep the spokes with their beads in the permanent layer, so the
  // silhouette stays connected after dropping the trim batch.
  const bead=(form:Form,[u,y,v]:V,r:number,color:number)=>{
    const lo=form.vertex([u,y-r,v],color,.73),hi=form.vertex([u,y+r,v],color,1.1)
    const ring=Array.from({length:5},(_,k)=>form.vertex([u+r*Math.cos(k*tau/5),y,v+r*Math.sin(k*tau/5)],color))
    for(let k=0;k<5;k++){
      const n=(k+1)%5
      form.tri(lo,ring[k],ring[n]);form.tri(hi,ring[n],ring[k])
    }
  }
  for(let j=0;j<24;j++){
    const a=tau*j/24,tier=j%3
    const from=tier===2?at(a,56.91,3.42):at(a,57.77,2.81)
    const end=tier===2?at(a,57.04,5.69):tier===1?at(a,58.82,4.62):at(a,59.58,3.67)
    stone.pipe(from,end,.065,.048,0x785330,4,false)
    bead(stone,end,.248,0xac722e)
    bead(lights,end,.277,amber)
  }
  stone.column(x,z,[[58.04,.36],[58.3,.36],[58.48,.102],[59.92,.093]],gold,6)
  stone.column(x,z,[[59.78,.16],[60.02,.434],[60.35,.399],[60.61,.123]],gold,8)
  lights.column(x,z,[[59.74,.168],[60.02,.464],[60.35,.428],[60.65,.133]],amber,8)
}
