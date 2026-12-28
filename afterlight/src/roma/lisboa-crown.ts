/** Hotel Lisboa entrance tower. The lower hall and the high wing have
 * different rooflines. See design/roma/lisboa-crown.md for the viewing angles. */
import type {Point} from '../world/types.ts'
import {tau,type Form,type V} from './furnish-form.ts'

type Crown={stone:Form;trim:Form;metal:Form;detail:Form;lights:Form}
const porcelain=0xf3f4f1,shade=0x959696,gold=0xb57e34,amber=0xffc75e

export function birdcageCrown(q:Crown,[x,z]:Point){
  const at=(a:number,y:number,r:number):V=>[x+r*Math.cos(a),y,z+r*Math.sin(a)]
  const {stone,metal,lights,trim,detail}=q
  // The white ends curl up beyond the darker lip. Every fourth fold runs
  // into a self-supporting open rib, with a much narrower shaded core behind.
  stone.column(x,z,[[40.88,19.48],[41.24,18.72],[44.86,12.2],[46.94,6.58],[48.53,5.16]],0x514e4a,32)
  const folds=[[41.14,18.86],[45.11,12.2],[48.59,5.11]]
  for(let j=0;j<88;j++){
    const a=tau*j/88
    // Two long porcelain vanes on each quarter fan. Intermediate crests
    // line up with the remaining lantern ribs, above the short flutes.
    const span=Math.min(j%44,44-j%44),crest=span===8||span===20
    const h=crest?43.445:j%4===0?42.63:j%2===0?42.45:42.28
    const r=crest?21.074:j%4===0?20.98:20.89
    const pt=(i:number,k:number,dy=0)=>at(a+tau*k/88,
      (i?folds[i-1][0]:h)+dy,i?folds[i-1][1]:r)
    for(let i=0;i<3;i++){
      const f=i?trim:stone
      f.quad(pt(i,-.27),pt(i+1,-.27),pt(i+1,.27),pt(i,.27),porcelain)
      for(const k of [-.27,.27]){
        const side=i===0?metal:detail
        side.quad(pt(i,k),pt(i+1,k),pt(i+1,k,-.44),pt(i,k,-.44),k<0?0x635e54:shade)
      }
      if(!i||j%4===0){
        // The outer run is on the underside facing the pavement.
        const lift=i===0?-.479:.034
        lights.quad(pt(i,-.107,lift),pt(i+1,-.107,lift),
          pt(i+1,.107,lift),pt(i,.107,lift),i===0?0x81acff:0xa9ceff)
      }
    }
    trim.quad(pt(0,-.27),pt(0,.27),pt(0,.27,-.44),pt(0,-.27,-.44),porcelain)
    trim.quad(pt(0,.27,-.44),pt(1,.27,-.44),pt(1,-.27,-.44),pt(0,-.27,-.44),0xdadbd7)
  }

  stone.column(x,z,[[48.4,1.32],[54.46,1.32],[54.69,2.12],[54.95,2.12]],0x49494a,12)
  // Keep the outward flare below the bowl so its tapered foot remains
  // visible from the street between and over the tips of the white ribs.
  const curve=[[48.41,5.11],[49.7,4.08],[51.31,3.42],[53.14,3.30],[54.62,3.65],[55.27,3.97]]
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
  // the lamps off. The spray steps down and out around the central mast.
  stone.column(x,z,[[54.91,1.62],[55.53,1.93]],gold,12)
  for(let j=0;j<16;j++){
    const p=(k:number,y:number,r:number)=>at(tau*(j+k)/16,y,r)
    const a=p(0,56.72,3.87),b=p(1,56.72,3.87),c=p(.5,57.97,3.54),d=p(1.5,57.97,3.54)
    stone.quad(p(0,55.51,1.91),a,b,p(1,55.51,1.91),[0x613818,0xbf843b,0x572e12,0x97682d][j%4])
    const tri=(u:V,v:V,w:V,h:number)=>stone.tri(stone.vertex(u,h),stone.vertex(v,h),stone.vertex(w,h))
    tri(a,c,b,j%2?0x976733:0xf5bb36)
    tri(c,d,b,j%2?0xffdf83:0xc18d43)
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
  // Four mirrored fans, phased to the pilasters of the 16-bay drum.
  // Each stem starts inside the brass shell.
  // Rows are [socket height, socket radius, bead height, bead radius].
  const fan=[
    [56.72,3.3,56.33,6.1],
    [58.01,1.32,58.68,1.72],
    [57.77,3.29,57.44,4.9],
    [56.72,3.27,55.54,5.85],
    [57.8,3.03,58.74,3.35],
  ]
  for(let j=0;j<32;j++){
    const a=.092+tau*j/32,k=j%8
    const [y0,r0,y1,r1]=fan[Math.min(k,8-k)]
    const from=at(a,y0,r0),end=at(a,y1,r1)
    stone.pipe(from,end,.06,.053,0x574534,4,false)
    bead(stone,end,.29,0x67411e)
    bead(lights,end,.318,amber)
  }
  stone.column(x,z,[[58.04,.36],[58.3,.36],[58.48,.102],[59.92,.093]],gold,6)
  stone.column(x,z,[[59.78,.16],[60.14,.489],[60.49,.437],[60.85,.124]],0x8f5a24,8)
  lights.column(x,z,[[59.74,.168],[60.14,.516],[60.49,.469],[60.89,.133]],amber,8)
}
