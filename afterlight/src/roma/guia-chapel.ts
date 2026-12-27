import type {Point} from '../world/types.ts'
import {tau,type Form,type V} from './furnish-form.ts'
import {terrace as y} from './guia-profile.ts'
import {footprint} from './guia-survey.ts'
import {coping,cornice,edge,face,iron,lime,ochre,shadow,type Works} from './guia-stone.ts'

type Frame=ReturnType<typeof edge>
function pediment(f:Form,frame:Frame,h:number,rise:number,w:number,d:number,t:number){
  const {at,len}=frame,c=len/2
  const a=at(c-w/2,h,d),b=at(c+w/2,h,d),v=at(c,h+rise,d)
  face(f,[a,b,v],lime)
  const p=at(c-w/2,h,d+.08),q=at(c+w/2,h,d+.08),r=at(c,h+rise,d+.08)
  for(const [u,v]of [[p,q],[p,r],[r,q]]){
    cornice(f,u,v,t,ochre)
    cornice(f,[u[0],u[1]+t,u[2]],[v[0],v[1]+t,v[2]],t*.52,0xc99745)
  }
}
function roof({stone,middle,detail}:Works,frame:Frame,len:number,h:number,rise:number){
  const {at}=frame,c=frame.len/2
  for(const k of [-1,1]){
    const ridge=(t:number)=>at(c,h+rise,-t),eave=(t:number)=>at(c+k*(c+.18),h,-t)
    stone.quad(ridge(0),ridge(len),eave(len),eave(0),coping)
    cornice(middle,eave(0),eave(len),.105,0x975034)
    const n=Math.ceil(len/.27)
    for(let i=0;i<=n;i++){
      const t=i*len/n
      cornice(detail,eave(t),ridge(t),.054,i%3?0xbe7154:0xa75f3f)
    }
  }
  cornice(stone,at(c,h+rise,.035),at(c,h+rise,-len-.035),.127,0xad6845)
  for(const d of [0,-len])face(stone,[at(0,h,d),at(c,h+rise,d),at(2*c,h,d)],lime)
}
function quatrefoil({middle,detail}:Works,front:Frame){
  const cx=front.len/2,cy=y+4.61,p=(a:number,r:number,d:number)=>{
    const t=r*(.742+.411*Math.sqrt(Math.abs(Math.sin(2*a))))
    return front.at(cx+Math.cos(a)*t,cy+Math.sin(a)*t,d)
  }
  for(let i=0;i<40;i++){
    const a=tau*i/40,b=tau*(i+1)/40
    face(middle,[front.at(cx,cy,.082),p(a,.49,.082),p(b,.49,.082)],0x393530)
    middle.quad(p(a,.46,.145),p(b,.46,.145),p(b,.643,.145),p(a,.643,.145),ochre)
    detail.quad(p(a,.46,.08),p(b,.46,.08),p(b,.46,.145),p(a,.46,.145),iron)
    cornice(detail,p(a,.434,.142),p(b,.434,.142),.051,iron)
  }
  for(const k of [-1,1])cornice(middle,front.at(cx-.333,cy+k*.333,.135),front.at(cx+.333,cy-k*.333,.135),.039,iron)
}
export function chapel(w:Works){
  const {stone,middle,detail,colliders}=w,plan=footprint[230576209]
  const front=edge(plan[2],plan[3]),{solid,wall,at}=front,c=front.len/2
  const wing=edge(plan[9],plan[0]),length=17.96
  solid(stone,c,y+2.42,-length/2,2*c,4.84,length,lime)
  wall(colliders,c,-length*.5,2*c,length,y,7.28)
  wing.solid(stone,wing.len*.5,y+1.88,-8.66,wing.len,3.76,17.32,0xece9df)
  wing.wall(colliders,wing.len*.5,-8.66,wing.len,17.32,y,5.04)
  roof(w,wing,17.34,y+3.76,1.49)
  roof(w,front,length,y+4.84,2.40)
  solid(stone,c,y+5.18,-.215,2*c,.83,.43,lime)
  pediment(stone,front,y+5.58,1.73,2*c+.24,.069,.156)
  for(const sign of [-1,1]){
    const s=c+sign*(c-.52)
    solid(stone,s,y+2.73,.105,.84,5.46,.26,ochre)
    for(const [level,width,h]of [[.17,1,.34],[.43,.92,.15],[5.04,.95,.19],[5.21,1.1,.16],[5.38,1.25,.17]])
      solid(middle,s,y+level,.16,width,h,.27,level===.17?0xb39b74:ochre)
    solid(stone,c+sign*1.18,y+1.53,.187,.39,3.06,.39,ochre)
    solid(middle,c+sign, y+1.55,.23,.12,3.09,.22,0xefdaa3)
    solid(detail,c+sign*1.16,y+.14,.204,.51,.28,.43,0xbda481)
    for(const d of [-2.6,-8,-13.6]){
      const foot=at(c+sign*(c+.5),y,d),top=at(c+sign*(c+.13),y+3.96,d)
      const p=(v:V,q:number):V=>[v[0]+q*.99,v[1],v[2]-q*.136]
      middle.quad(p(foot,-.42),p(foot,.42),p(top,.42),p(top,-.42),0xdedbcd)
      for(const k of [-1,1]){
        const a=k*.42
        middle.quad(p(foot,a),p(top,a),p(at(c+sign*c,y+3.96,d),a),p(at(c+sign*c,y,d),a),lime)
      }
    }
  }
  solid(stone,c,y+1.55,.043,2.11,3.1,.14,shadow)
  solid(middle,c,y+1.48,.13,1.85,2.96,.084,0x18212a)
  solid(middle,c,y+2.51,.194,1.89,.085,.125,0x433f3b)
  solid(detail,c,y+1.22,.183,.036,2.43,.027,iron)
  for(const d of [-.15,.15]){
    const v=at(c+d,y+1.04,.218)
    detail.pipe(v,[v[0],v[1]+.23,v[2]],.025,.025,0xab955f,6,false)
  }
  for(const [h,n]of [[3.04,2.67],[3.18,2.94],[5.59,8.30]])solid(middle,c,y+h,.18,n,.14,.45,ochre)
  pediment(middle,front,y+3.22,.64,3.02,.32,.113)
  quatrefoil(w,front)
  solid(stone,c,y+7.52,0,.49,.32,.41,0xb38547)
  cornice(stone,at(c,y+7.55,0),at(c,y+8.54,0),.041,iron)
  cornice(stone,at(c-.29,y+8.2,0),at(c+.29,y+8.2,0),.044,iron)
}

export function quarters(w:Works,plan:Point[],base:number,h:number,flat:boolean){
  const {stone,middle,detail,colliders}=w,y=base+h
  for(let i=0;i<plan.length;i++){
    const frame=edge(plan[i],plan[(i+1)%plan.length]),{solid,len,wall}=frame
    solid(stone,len*.5,base+h*.5,0,len+.04,h,.16,lime)
    solid(middle,len*.5,y+.037,0,len+.13,.105,.28,flat?0xb67c64:0xac6e47)
    wall(colliders,len*.5,0,len,.19,base,h)
    const count=Math.floor(len/2.58)
    for(let j=0;j<count;j++){
      const s=len*(j+.5)/count,door=i===0&&j===0&&h>2.9
      solid(middle,s,base+(door?1.14:h*.49),.092,.97,door?2.28:1.33,.09,iron)
      if(!door)for(let k=-1;k<=1;k++)solid(detail,s+k*.26,base+h*.49,.162,.032,1.34,.034,0x857b6d)
    }
  }
}
