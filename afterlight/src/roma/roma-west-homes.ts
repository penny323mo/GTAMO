import {at,rnd,tone} from './west-kit.ts'
import type {Front} from './roma-west-corners.ts'

// Walk away from the street corner. Narrow casements, grouped bays, recessed
// balconies and utility slots recur vertically, but their occupancy does not.
const southA=[2.55,2.86,4.31,1.98,3.85,2.22,4.28,2.38,3.42]
const northA=[2.56,2.59,4.86,2.34,3.49,2.36,4.12,3.32]
const southR=[2.47,2.82,3.96,2.4,4.23,2.42,2.26,4.27,2.27,3.82,2.38,4.18,2.55,3.84,2.63,4.94]
const northR=[2.45,2.59,4.25,2.52,4.33,2.08,3.97,2.66,2.26,4.33,2.54,3.98,2.68,4.28,2.4,4.12,1.96]
const panes=[0x242c31,0x394647,0x2c383e,0x1c2527,0x42615d,0x455a60,0x4c6966]
const iron=0x686663

function ac(s:Front,x:number,y:number,seed:number){
  const {f,b,metal,fine}=s
  const colour=seed%4?0xb9b7ac:0x9d9b8f
  const u=x-.092
  b.panel(f,x,y,.587,.826,.545,.451,colour,'alloy')
  metal.trim(f,x,y-.314,.899,.919,.076,.727,0x585758)
  const circle=(i:number,r:number)=>at(f,u+Math.cos(i*Math.PI/6)*r,y+Math.sin(i*Math.PI/6)*r,.823)
  for(let j=0;j<12;j+=2)fine.quad(circle(j,.22),circle(j+1,.22),circle(j+2,.22),at(f,u,y,.823),0x414845)
  for(let j=-2;j<=2;j++){
    const v=Math.sqrt(.047-.0064*j*j)
    fine.face(f,u-v,u+v,y+.08*j-.012,y+.08*j+.012,.835,0x858780)
  }
  fine.face(f,x+.183,x+.351,y+.143,y+.206,.829,seed%2?0x466d77:0x965245)
  for(const sign of [-1,1]){
    const p=x+sign*.32
    fine.trim(f,p,y-.457,.448,.047,.413,.191,iron)
    bracket(s,p,y-.317,y-.648)
  }
}
function bracket({f,fine}:Front,x:number,top:number,bottom:number){
  fine.quad(at(f,x-.023,bottom,.38),at(f,x+.023,bottom,.38),at(f,x+.023,top,.851),at(f,x-.023,top,.851),iron)
}

function cage({f,b,metal,fine}:Front,a:number,y:number,w:number,shade:boolean){
  const n=Math.round(w/.149),depth=shade?.886:.727
  const low=y-.784,high=y+(shade?.85:.181)
  b.panel(f,a,low,(depth+.13)*.5,w+.224,.124,depth-.103,0x726b65)
  for(let i=0;i<=n;i++){
    const x=a-w/2+i*w/n
    fine.face(f,x-.014,x+.014,low,high,depth,0x95948c)
  }
  for(const h of [low+.122,high]){
    metal.trim(f,a,h,depth+.016,w+.087,.057,.062,iron)
    for(const side of [-1,1])metal.trim(f,a+w*.5*side,h,depth,.037,.054,depth-.173,iron)
  }
  if(shade)b.panel(f,a,high+.067,depth*.64,w+.26,.091,depth-.037,0x7c766d,'alloy')
}

function cheek(s:Front,a:number,y:number,w:number,height:number,paint:number){
  const {f,wall,metal}=s
  const lo=y-height/2,hi=y+height/2
  // A folded bow, with faceted glazed side returns and projecting slab ends.
  for(const sign of [-1,1]){
    const x=a+sign*w*.5
    const p=(h:number,t:number)=>at(f,x+sign*t*.296,h,.599-.41*t)
    const a0=sign<0?1:0,a1=1-a0
    metal.quad(p(lo,a0),p(lo,a1),p(hi,a1),p(hi,a0),0x344746)
    wall.quad(p(hi,a0),p(hi,a1),p(hi+.13,a1),p(hi+.13,a0),paint)
    wall.quad(p(lo-.14,a0),p(lo-.14,a1),p(lo,a1),p(lo,a0),paint)
  }
}

function opening(s:Front,x:number,pitch:number,floor:number,row:number,column:number,broad:boolean){
  const {f,b,pink,wall,metal,fine}=s
  const seed=217*column+317*row+71*Number(pink)+101*Number(s.avenue)
  const r=rnd(seed),aux=rnd(seed+11),recess=broad&&(column===4||column===9||r<.24)
  const balcony=recess&&aux<.67,bow=broad&&!recess
  const tint=pink?0xd4a9a5:0x9fa9ab
  const paint=pink?0xded9d0:0xb3b6bc
  const surround=broad&&pink?tint:paint
  const w=bow?pitch-.94:recess?pitch-.63:pitch*(column%3===1?.555:.613)
  const y=floor+1.622,wh=broad?1.62:1.403,z=bow?.58:recess?.041:.125
  const frame=column%3===0?0x686862:aux>.5?0xd0cfbf:0x989789
  const pane=balcony?0x151b21:panes[broad?3+seed%4:seed%5]
  if(broad){
    wall.trim(f,x,floor+.403,.269,pitch-.027,.816,.281,tint)
    wall.trim(f,x,floor+2.806,.266,pitch-.027,.728,.28,tint)
  }
  const margin=(pitch-w)/2-(bow?.267:0)
  for(const direction of [-1,1]){
    const u=x+direction*(pitch-margin)/2
    wall.trim(f,u,y,.245,margin+.006,wh+.162,.283,tone(surround,.87+rnd(seed+4)*.14))
  }
  // The opening sits behind the masonry, with separate head, reveal and sill.
  const ll=x-w/2,rr=x+w/2,low=y-wh*.5,hi=y+wh*.5
  if(bow)cheek(s,x,y,w,wh,surround)
  const outside=bow?.686:recess?.458:.348
  b.panel(f,x,y,z,w,wh,.04,pane,!balcony&&rnd(seed+746)<.112?'lit':'window')
  b.panel(f,x,low-.046,outside*.5,w+.213,.12,outside,pink?0x978d87:0x837e73)
  wall.trim(f,x,hi+.034,outside,w+.169,.115,outside+.012,tone(surround,.77))
  metal.face(f,ll,rr,hi-.134,hi,z+.024,0x1c2224)
  metal.face(f,ll,ll+.086,low,hi,z+.025,0x222825)
  const n=broad?(bow?4:3):2
  if(!balcony){
    for(let i=0;i<=n;i++){
      const u=ll+w*i/n
      fine.face(f,u-.026,u+.026,low,hi,z+.04,frame)
    }
    if(r>.27)fine.face(f,ll,rr,hi-.428,hi-.378,z+.041,frame)
    if(aux<.21)fine.face(f,ll+.049,ll+w/n-.053,hi-.863,hi-.452,z+.031,aux<.08?0x91877a:0x7b8a87)
  }else{
    // Open balcony below the main window. A solid curb and thin handrail
    // stay visible when the close-range ironwork is culled.
    b.panel(f,x,low+.157,.484,w+.146,.42,.247,tint)
    metal.trim(f,x,y+.003,.634,w+.08,.054,.082,iron)
    for(let j=0;j<=12;j++){
      const u=ll+j*w/12
      fine.face(f,u-.018,u+.018,low+.356,y+.015,.605,0x8d8f86)
    }
    if(r<.27)fine.face(f,ll+w*.19,ll+w*.43,y-.17,y+.103,.643,aux<.3?0xa48075:0x78887e)
  }
  if(!recess&&!bow&&r<.231)ac(s,x+w*.31,low-.39,seed)
  else if(!bow&&!balcony&&aux>.762)cage(s,x,y,w+.044,r<.51)
  else if(bow&&aux<.32)ac(s,x+w*.424,low-.408,seed)
}

export function apartments(s:Front,start:number,height:number,rows:number){
  const {b,f,wall,metal,avenue,pink,along}=s
  const widths=avenue?(pink?southA:northA):(pink?southR:northR)
  const scale=f.l/widths.reduce((a,c)=>a+c,0),rise=(height-start-.42)/rows
  const paint=pink?0xe1ded6:0xb2b6bd,band=pink?0x965859:0xdecfab
  const mid=f.l/2
  // Independent top and bottom courses, not a taller collision box.
  wall.trim(f,mid,height-.279,.461,f.l+.768,.34,.539,band)
  metal.trim(f,mid,height-.067,.544,f.l+.898,.134,.61,pink?0xa49c8d:0x9d9485)
  for(let j=0;j<rows;j++){
    const floor=start+j*rise
    const accent=pink?j===4||j===9:j%2===1
    // Ceramic facing softened below windows and between the two red
    // stringcourses. The northern block has pairs of floors in each band.
    wall.trim(f,mid,floor+.406,.179,f.l+.282,.825,.26,tone(paint,.975-rnd(j)*.069))
    wall.trim(f,mid,floor+2.759,.174,f.l+.284,.82,.253,paint)
    let x=0
    for(const [k,width] of widths.entries()){
      const pitch=width*scale
      opening(s,along(x+pitch*.5),pitch,floor,j,k,width>3.47)
      x+=pitch
    }
    if(accent){
      const h=pink?.35:.697
      b.panel(f,mid,floor+.067,.182,f.l+.793,h,.475,band)
      wall.trim(f,mid,floor+.069-h/2,.493,f.l+.922,.095,.511,tone(band,.58))
      wall.trim(f,mid,floor+.105+h/2,.467,f.l+.892,.084,.461,tone(band,1.13))
    }
  }
  // Vertical stacks climb the wall, with wall collars between every other floor.
  let x=0
  for(const [k,w] of widths.entries()){
    x+=w*scale
    if(k!==2&&k!==6&&k!==10)continue
    const at=along(x),h=height-start-.58
    metal.trim(f,at,start+h/2,.511,.096,h,.114,0x8b8883)
    for(let j=0;j<rows;j+=2)metal.trim(f,at,start+j*rise+1,.539,.174,.061,.309,0x565555)
  }
}
