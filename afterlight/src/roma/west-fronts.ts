import {edges,type Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Site,type Sheet} from './west-kit.ts'
import type {Point} from '../world/types.ts'

/** Raised, radial archivolt with a visible intrados and a second projecting fillet. */
export function arch(b:Sheet,f:Edge,x:number,y:number,r:number,border:number,d:number,colour:number,lamp:number,steps=16){
  const p=(i:number,radius:number,z:number)=>{
    const t=Math.PI*i/steps
    return at(f,x+Math.cos(t)*radius,y+Math.sin(t)*radius,z)
  }
  for(let j=0;j<steps;j++){
    const a=p(j,r,d),c=p(j+1,r,d),k=p(j,r+border,d),m=p(j+1,r+border,d)
    b.quad(a,k,m,c,tone(colour,j%3===0?.94:1),lamp)
    b.quad(p(j,r,d-border*.68),a,c,p(j+1,r,d-border*.68),tone(colour,.57))
    b.quad(k,p(j,r+border,d-border*.68),p(j+1,r+border,d-border*.68),m,tone(colour,.75))
  }
}

/** A barrel-vaulted glazed canopy. Sloped sheets follow each supporting rib. */
function awning(s:Site,f:Edge,x:number,h:number,r:number,depth:number,light:number){
  const trim=s.near.body
  const a=(i:number,d:number)=>at(f,x+r*Math.cos(i*Math.PI/14),h+r*.51*Math.sin(i*Math.PI/14),d)
  for(let i=0;i<14;i++){
    const q=a(i,depth),p=a(i+1,depth)
    const low=(j:number)=>{const v=a(j,depth);v[1]-=.139;return v}
    s.near.glass.quad(a(i,.24),q,p,a(i+1,.24),0x37625e)
    trim.quad(q,p,low(i+1),low(i),0xb49a68,light)
    trim.quad(a(i+1,.24),low(i+1),low(i),a(i,.24),0x4d4b3c,[8,9])
  }
  for(const side of [-1,1]){
    trim.trim(f,x+side*r,h-.15,depth,.148,.28,depth-.1,0x6e644e)
    trim.trim(f,x+side*(r-.08),h-.23,depth-.10,.133,.099,depth-.36,0xedcb84,light)
  }
}

/** Deep door jambs, paired leaves, gold handles and warm clerestory over a shaded vestibule. */
export function door(s:Site,f:Edge,x:number,width:number,style:'vault'|'round'|'linear',light=2,underCanopy=false){
  const b=s.near.body,g=s.near.glass
  const h=4.51,w=width*.5,tint=style==='linear'?0xbabbb8:0xb8945d
  b.trim(f,x,h*.5,.128,width,h,.117,0x241f1b)
  const pitch=width/4
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*pitch
    const cobalt=style==='linear'&&(!underCanopy||i%3===0)
    const pane=underCanopy?(i===1||i===2?0x394249:0x4d5a58):(i%3?0x293a40:0x354d51)
    g.face(f,u-pitch*.5+.02,u+pitch*.5-.02,.16,3.48,.19,pane,cobalt?[14,15]:i%3?[8,9]:[10,11])
    if(underCanopy){
      // Satin privacy inlay sits on the door leaf below eye level.
      b.face(f,u-pitch*.5+.048,u+pitch*.5-.048,1.019,1.073,.206,0x9d9988)
      b.face(f,u-pitch*.5+.048,u+pitch*.5-.048,1.106,1.119,.206,0xd6b674)
      b.face(f,u-pitch*.5+.079,u+pitch*.5-.079,2.916,2.946,.214,0x898374)
    }
    g.face(f,u-pitch*.5+.02,u+pitch*.5-.02,3.56,h-.14,.176,0x5c5645,i%2?1:style==='linear'?13:11)
    b.trim(f,u,.191,.23,pitch-.035,.175,.06,tint)
    const hand=u+(i%2?-.36:.36)*pitch
    for(const y of [1.01,1.71])b.trim(f,hand,y,.319,.045,.037,.142,tint)
    b.trim(f,hand,1.36,.339,.041,.738,.041,tint)
  }
  for(let i=0;i<=4;i++)b.trim(f,x-w+i*pitch,2.22,.254,.077,4.41,.129,tint)
  b.trim(f,x,3.522,.298,width,.089,.131,tint)
  for(const side of [-1,1]){
    b.trim(f,x+side*(w+.18),h*.5,.517,.34,h,.502,0x988062,[8,9])
    b.trim(f,x+side*(w+.18),h*.49,.54,.147,h-.39,.058,tint)
  }
  if(underCanopy)return
  if(style==='vault')awning(s,f,x,h+.13,w+.47,3.24,light)
  else{
    const depth=style==='round'?4.22:3.61
    for(const [dy,lip,span,col] of [[-.14,-.23,.28,0x544833],[.07,.05,.122,tint],[.22,0,.08,0xefcf93],[.35,.16,.154,tint]]){
      b.trim(f,x,h+dy,depth+lip,width+1.46+lip,span,depth+lip-.05,col,dy===.22?light:0)
    }
    for(let k=0;k<6;k++)b.trim(f,x+(k-2.5)*width/6,h-.301,depth-.5,.14,.037,.33,0xffddab,3)
  }
}

/** Primary street approaches have projecting jambs and a second plane of window mullions. */
export function podium(s:Site,ring:Point[],top:number,body:number,glass:number,holes?:Point[],skin?:'star'|'arc',open:readonly number[]=[]){
  const faces=edges(ring).filter((_,i)=>!open.includes(i))
  s.far.body.roof(ring,top,tone(body,.81),holes)
  if(holes)for(const f of edges(holes))s.far.body.face(f,f.l,0,0,top,0,tone(body,.59))
  if(!skin)for(const f of faces)s.far.body.face(f,0,f.l,0,top,0,body)
  else{
    // Divide the actual wall at each storey instead of drawing two surfaces a centimetre
    // apart. This also survives the coarser depth values at the far end of the frustum.
    for(const f of faces){
      if(skin==='arc'&&f.v>-.95){s.far.body.face(f,0,f.l,0,top,0,body);continue}
      const star=skin==='star',levels=star?13:7,rise=star?5.90:5.38,base=star?9.74:8.18
      s.far.body.face(f,0,f.l,0,base,0,body)
      for(let j=0;j<levels;j++){
        const y=base+rise*j
        s.far.glass.face(f,0,f.l,y,y+2.46,0,star?0x45383a:0x655546)
        s.far.body.face(f,0,f.l,y+2.46,y+2.92,0,star?0xbb8971:0xbba587,j%3===0?1:0)
        s.far.body.face(f,0,f.l,y+2.92,y+rise,0,body)
      }
      s.far.body.face(f,0,f.l,base+rise*levels,top,0,body)
    }
  }
  s.boundary(ring,top)
  if(holes)s.boundary(holes,top,true)
  for(const f of faces){
    if(f.l<.33)continue
    s.far.body.face(f,0,f.l,top-.97,top-.24,.083,tone(body,.69))
    s.mid.body.trim(f,f.l*.5,top-.16,.392,f.l,.296,.408,tone(body,1.1))
    s.mid.body.face(f,0,f.l,.082,.46,.108,tone(body,.42))
    if(f.l<2.3)continue
    const count=Math.max(1,Math.round(f.l/6.34)),w=f.l/count
    for(let i=0;i<count;i++){
      const u=(i+.5)*w,lo=i*w+.34,hi=(i+1)*w-.34
      const c=tone(glass,.65+.52*rnd(9661+i+Math.round(f.x)))
      s.mid.glass.face(f,lo,hi,.46,5.87,.049,c)
      s.mid.body.face(f,lo-.09,hi+.09,5.89,6.34,.111,tone(body,.64))
      s.near.body.trim(f,u,5.91,.365,w-.34,.19,.324,tone(body,1.09))
      s.near.body.trim(f,lo-.16,3.12,.257,.25,5.97,.242,tone(body,.82))
      for(const k of [1,2,3])s.near.body.face(f,lo+(hi-lo)*k/4-.039,lo+(hi-lo)*k/4+.039,.44,5.9,.082,0x928872)
      s.near.body.face(f,lo,hi,3.577,3.662,.082,0x937f63)
      s.near.body.face(f,lo+.032,hi-.032,5.61,5.78,.109,0xa87942,i%3?1:0)
    }
  }
}
