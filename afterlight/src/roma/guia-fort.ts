import type {Point} from '../world/types.ts'
import {random,type V} from './furnish-form.ts'
import {along,court,courtLevel,skirt,stairLength,terrace} from './guia-profile.ts'
import {footprint,rampart,trails} from './guia-survey.ts'
import {coping,cut,edge,face,iron,lime,triangles,type Works} from './guia-stone.ts'
import {quarters} from './guia-chapel.ts'
import {upperAnnex} from './guia-annex.ts'

function yard(w:Works){
  const {stone,middle}=w
  const dir=([x,,z]:V)=>along(x,z)
  for(const tri of triangles(rampart,terrace)){
    // Each cut respects the two flat landings, without a sloping slab over the steps.
    const lower=cut(tri,p=>-dir(p)),upper=cut(tri,p=>dir(p)-stairLength)
    const incline=cut(cut(tri,dir),p=>stairLength-dir(p))
    const rake=([x,,z]:V):V=>[x,courtLevel(x,z),z]
    face(stone,lower.map(rake),0xb1a08b)
    face(stone,upper,0xb8a694)
    face(stone,incline.map(rake),0xb1a08b)
  }
  // Red tile on the low terrace beside the church steps.
  for(const [id,base,h,flat]of [[230576210,terrace,4.43,false],[643625401,court-1.05,3.89,true],
      [755265986,court,3.51,false],[1046208156,terrace,2.88,false]] as const){
    if(id===230576210||id===1046208156){upperAnnex(w,id,base,h);continue}
    const p=footprint[id]
    quarters(w,id===755265986?[...p].reverse():p,base,h,flat)
    for(const row of triangles(p,base+h+.021))face(stone,row,flat?0xbb9076:0xa95a41)
    if(flat){
      for(const row of triangles(p,base+h+.041))for(let i=5;i<=15;i++){
        const s=cut(cut(row,p=>p[0]-i),p=>i+.022-p[0])
        face(middle,s,0x95604a)
      }
      continue
    }
    const center=(a:Point,b:Point):V=>[(a[0]+b[0])/2,base+h+1.14,(a[1]+b[1])/2]
    const short= id===755265986?1:0
    const a=center(p[0],p[1]),b=center(p[2],p[3]),c=center(p[0],p[3]),d=center(p[1],p[2])
    const ridge=short?[a,b]:[c,d]
    for(let i=0;i<4;i++){
      const j=(i+1)%4,v=(k:number):V=>[p[k][0],base+h+.026,p[k][1]]
      const r=short?(i<2?a:b):(i===0||i===3?c:d),s=short?(j<2?a:b):(j===0||j===3?c:d)
      if(r===s)face(stone,[v(i),v(j),r],lime)
      else stone.quad(v(i),v(j),s,r,coping)
    }
    middle.pipe(ridge[0],ridge[1],.105,.105,0xb4714e,6,false)
  }
}

function curtain(w:Works,a:Point,b:Point){
  const {stone,middle,colliders}=w,{solid,wall,at,len}=edge(a,b)
  const n=Math.ceil(len/2.45)
  for(let i=0;i<n;i++){
    const u=len*i/n,v=len*(i+1)/n,k=(u+v)/2
    const level=(s:number)=>{const [x,,z]=at(s,0);return courtLevel(x,z)}
    const p=level(u),q=level(v),base=skirt-.16
    const courses=[[base,p-.45,q-.45,0x827d71],[p-.45,p+.73,q+.73,0xe2dac9],[p+.73,p+.83,q+.83,0xb79b85]]
    for(const [j,[y,r,s,color]]of courses.entries()){
      const hi=j===0?y:y+q-p,d=j===0?-.48:j===1?-.18:-.23
      const near=at(u,y,d),far=at(v,hi,d),top=at(u,r,-.19),end=at(v,s,-.19)
      stone.quad(near,top,end,far,color)
      stone.quad(at(u,y,.23),at(v,hi,.23),at(v,s,.23),at(u,r,.23),color)
      if(j===2)stone.quad(top,at(u,r,.23),at(v,s,.23),end,color)
    }
    if(i%3===0)solid(middle,k,(base+p)/2,-.28,.46,p-base,.51,0x999487)
    wall(colliders,k,0,v-u+.035,.49,base,Math.max(p,q)+.83-base)
  }
}

function flight(w:Works,start:Point,end:Point,y:number,h:number,n:number,half:number,gate:boolean){
  const {middle,detail,colliders}=w,{len,at,wall,solid}=edge(start,end)
  const rnd=random(755265988),step=len/n,rise=h/n
  for(let i=0;i<n;i++){
    const t=(i+.5)*step,deck=y+(i+.5)*rise
    solid(middle,t,deck-.132,0,step+.009,.265,half*2,0x6e6359)
    solid(detail,t,deck+.009,0,step,.026,half*2,rnd()>.5?0x988a79:0xac9b87)
    solid(detail,i*step+.015,deck+.02,0,.04,.044,half*2,0xc4b398)
    for(const k of [-1,1])solid(detail,t,deck+.017,k*half*.45,step-.02,.021,.016,0x564d41)
  }
  for(const k of [-1,1]){
    const d=k*(half+.135)
    for(const s of [-1,1]){
      const t=d+s*.145
      middle.quad(at(0,y-.19,t),at(len,y+h-.19,t),at(len,y+h+.56,t),at(0,y+.56,t),lime)
    }
    for(const f of [0,len]){
      const z=y+h*f/len
      solid(middle,f,z+.27,d,.29,.68,.36,lime)
      solid(detail,f,z+.64,d,.36,.08,.39,coping)
    }
    for(let i=0;i<n;i++){
      const t=i*step,v=y+i*rise+.568
      middle.quad(at(t,v,d-.165),at(t,v,d+.165),at(t+step,v+rise,d+.165),at(t+step,v+rise,d-.165),coping,.82+.26*rnd())
    }
    const trim=gate?0:.6
    wall(colliders,(len+trim)*.5,d,len-trim,.29,y-.15,h+.87)
  }
  if(!gate){
    const [x,,z]=at(0,y,-half-.13)
    detail.pipe([x,y+.68,z],[x,y+1.42,z],.038,.034,iron,6)
    detail.column(x,z,[[y+1.37,.096],[y+1.41,.17],[y+1.66,.205],[y+1.73,.08]],0xd5c49f,5)
    detail.column(x,z,[[y+1.68,.24],[y+1.82,.025]],iron,5)
  }
}

export function fortress(w:Works){
  yard(w)
  for(let i=0;i<rampart.length;i++){
    const a=rampart[i],b=rampart[(i+1)%rampart.length]
    if(i===17)curtain(w,[5.61,-851],b)
    else curtain(w,a,b)
  }
  flight(w,[4.13,-857.99],[4.13,-851.06],skirt,court-skirt,21,1.36,true)
  flight(w,trails[755265988][0],trails[755265988][1],court,terrace-court,15,1.45,false)
}
