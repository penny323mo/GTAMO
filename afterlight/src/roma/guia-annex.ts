/** Upper court. The long stone gable and the short lime gable face west.
 * Openings on the concealed sides are unresolved. See design/roma/guia-annex.md. */
import {ShapeUtils,Vector2} from 'three'
import {random,tau,type V} from './furnish-form.ts'
import {footprint} from './guia-survey.ts'
import {edge,face,lime,type Works} from './guia-stone.ts'

type Frame=ReturnType<typeof edge>
type Opening=[fraction:number,half:number,sill:number,head:number]
const putty=0xf7f2df,granite=0xa09380,clay=0xbd6849
const bays:Opening[][]=[
  [[.235,.675,1.07,3.15],[.615,.79,.16,3.15]],
  [[.274,.63,1.13,3.04],[.48,.68,.16,3.04]]
]

function elevation(w:Works,f:Frame,base:number,h:number,masonry:boolean,openings:Opening[]){
  const {at,solid,len}=f,{stone,middle,detail}=w
  const rnd=random(Math.round(len*1e4)),courses=Math.round(h/.38)
  f.wall(w.colliders,len*.5,0,len,.19,base,h)
  // Use the same joints across the piers, heads and aprons. Only the raised
  // stones are near details. A continuous shell survives at every distance.
  function panel(a:number,b:number,lo:number,hi:number){
    const c=masonry?granite:lime
    stone.quad(at(a,lo),at(b,lo),at(b,hi),at(a,hi),c)
    stone.quad(at(b,lo,-.14),at(a,lo,-.14),at(a,hi,-.14),at(b,hi,-.14),c,.72)
    if(!masonry)return
    for(let i=0;i<courses;i++){
      const y=Math.max(lo,base+h*i/courses)+.009,t=Math.min(hi,base+h*(i+1)/courses)-.009
      if(t-y<.024)continue
      for(let s=a+.008;s<b-.025;){
        let r=Math.min(s+.48+rnd()*.67,b-.008)
        if(b-r<.23)r=b-.008
        const d=.014+.013*rnd(),gain=.88+.23*rnd()
        detail.quad(at(s,y,d),at(r,y,d),at(r,t,d),at(s,t,d),0x998975,gain)
        detail.quad(at(s,t,d),at(r,t,d),at(r,t),at(s,t),0xb7a993,gain)
        detail.quad(at(s,y),at(r,y),at(r,y,d),at(s,y,d),0x776957)
        s=r+.018
      }
    }
  }
  let cursor=0
  for(const [fraction,half,sill,head]of openings){
    const center=fraction*len,a=center-half,b=center+half,lo=base+sill,hi=base+head
    panel(cursor,a,base,base+h)
    panel(a,b,base,lo)
    panel(a,b,hi,base+h)
    cursor=b
    // Closed recesses. A frame remains readable obliquely without making
    // a traversable doorway in a building for which we have no interior.
    const back=-.115
    stone.quad(at(a,lo,back),at(b,lo,back),at(b,hi,back),at(a,hi,back),0x233735)
    stone.quad(at(a,lo,back),at(b,lo,back),at(b,lo),at(a,lo),putty,.85)
    stone.quad(at(a,hi),at(b,hi),at(b,hi,back),at(a,hi,back),putty,.59)
    for(const s of [a,b]){
      const sign=s===a?-1:1
      stone.quad(at(s,lo),at(s,lo,back),at(s,hi,back),at(s,hi),putty,.72)
      solid(middle,s+sign*.084,(lo+hi)/2,.038,.168,hi-lo,.155,putty)
      solid(detail,s-sign*.039,(lo+hi)/2,-.063,.078,hi-lo,.073,0x3c564e)
    }
    solid(middle,center,hi+.082,.048,2*half+.38,.164,.163,putty)
    solid(middle,center,lo-.065,.059,2*half+.39,.13,.19,0xe4dac5)
    for(const y of [lo+.045,hi-.045])solid(detail,center,y,-.058,2*half-.156,.09,.076,0x395149)
    solid(detail,center,(lo+hi)*.5,-.088,.048,hi-lo-.18,.041,0x455f55)
  }
  panel(cursor,len,base,base+h)
}

function gable(w:Works,f:Frame,y:number,rise:number,masonry:boolean,oculus:boolean){
  const {at,len}=f,mid=len/2,paint=masonry?granite:lime
  const profile=[new Vector2(0,y),new Vector2(len,y),new Vector2(mid,y+rise)]
  if(!oculus){
    face(w.stone,profile.map(p=>at(p.x,p.y)),paint)
    return
  }
  // Triangulate around the real void. The bright moulding can drop out
  // independently without filling in the dark central opening at a distance.
  const n=24,cy=y+.69
  const ring=(i:number,r:number)=>new Vector2(mid+r*Math.cos(tau*i/n),cy+r*Math.sin(tau*i/n))
  const hole=Array.from({length:n},(_,i)=>ring(i,.40))
  const points=[...profile,...hole].map(p=>w.stone.vertex(at(p.x,p.y),paint))
  for(const [a,b,c]of ShapeUtils.triangulateShape(profile,[hole]))w.stone.tri(points[a],points[b],points[c])
  for(let i=0;i<n;i++){
    const pt=(j:number,r:number,d:number)=>{const p=ring(j,r);return at(p.x,p.y,d)}
    const strip=(a:number,da:number,b:number,db:number,color:number)=>
      w.stone.quad(pt(i,a,da),pt(i,b,db),pt(i+1,b,db),pt(i+1,a,da),color)
    strip(.4,-.125,.4,.099,0xb6a891)
    strip(.4,.099,.536,.099,putty)
    strip(.536,.099,.57,0,0xe2d8bf)
    face(w.stone,[at(mid,cy,-.125),pt(i,.4,-.125),pt(i+1,.4,-.125)],0x3b4240)
  }
}

function tiles(w:Works,ends:Frame[],y:number,rise:number,length:number){
  const {stone,middle,detail}=w
  const lift=([x,h,z]:V,dy:number):V=>[x,h+dy,z]
  const mix=(a:V,b:V,t:number):V=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
  const peaks=ends.map(f=>f.at(f.len*.5,y+rise,.105))
  middle.pipe(lift(peaks[0],.127),lift(peaks[1],.127),.106,.106,0xc67c56,8)
  const ribs=Math.round(length/.235),rnd=random(ribs)
  for(const side of [-1,1]){
    const lips=ends.map((f,i)=>{
      const s=side*(i===0?1:-1)<0?-.11:f.len+.11
      return f.at(s,y-.22*rise/f.len,.105)
    })
    const [a,b,c,d]=side<0?[peaks[0],peaks[1],lips[1],lips[0]]:[peaks[1],peaks[0],lips[0],lips[1]]
    const top=(p:V)=>lift(p,.12)
    stone.quad(top(a),top(b),top(c),top(d),clay)
    stone.quad(d,c,b,a,0x88513e)
    for(const [p,q]of [[b,c],[c,d],[d,a]])stone.quad(p,q,top(q),top(p),putty)
    for(let i=0;i<=ribs;i++){
      const t=i/ribs
      detail.pipe(lift(mix(a,b,t),.127),lift(mix(d,c,t),.127),.054,.061,
        rnd()<.4?0xc2714d:0xb45f43,6)
    }
  }
}

export function upperAnnex(w:Works,id:230576210|1046208156,base:number,h:number){
  const masonry=id===230576210,p=masonry?footprint[id]:[...footprint[id]].reverse()
  const frames=p.map((a,i)=>edge(a,p[(i+1)%4])),y=base+h,rise=masonry?1.86:.96
  for(const [i,f]of frames.entries()){
    const openings:Opening[]=masonry?(bays[i]??[]):(i===0?[[.5,.57,.16,2.25]]:[])
    elevation(w,f,base,h,masonry,openings)
    if(i%2===0)gable(w,f,y,rise,masonry,masonry&&i===0)
    else f.solid(w.middle,f.len/2,y-.098,.027,f.len+.13,.159,.15,putty)
  }
  tiles(w,[frames[0],frames[2]],y,rise,frames[1].len)
}
