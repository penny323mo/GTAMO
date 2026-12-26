import type {Form,V} from './furnish-form.ts'
import type {Plot} from './promenade-kit.ts'

/** Raised strokes for a small facility-code plaque. No external font, atlas or emblem. */
function plate(p:Plot){
 const b=p.facing,l=p.lamps
 b.casting(0,.087,[[2.519,2.56,.236,.05],[2.557,2.68,.269,.054],[3.071,2.68,.269,.054],[3.11,2.56,.236,.05]],0xd2ccc0)
 b.block(0,2.816,.229,2.594,.513,.041,0x15435a)
 const paths=[
  [[0,0],[0,1],[.5,.46],[1,1],[1,0]],
  [[.76,0],[.76,1],[0,.31],[1,.31]],
  [[.76,0],[.76,1],[0,.31],[1,.31]],
  [[0,1],[.17,0],[.5,.56],[.83,0],[1,1]],
  [[1,.84],[.81,1],[.16,1],[0,.8],[0,.18],[.16,0],[.81,0],[1,.15]],
 ]
 for(let i=0;i<paths.length;i++){
  const x=[-1.12,-.697,-.279,.41,.911][i],w=i===3?.363:.277
  const points=paths[i].map(([u,v]):V=>[x+u*w,2.665+.30*v,.258])
  l.line(points,.021,0xe9f2ec,7)
 }
 l.block(.193,2.813,.253,.021,.39,.026,0xf0c373)
}

/** Angled louvre blades cast actual shadows above a dark recessed vent. */
function grille(f:Form,x:number,z:number,side:number,width:number){
 f.block(x,2.557,z,.069,.60,width,0x243535)
 for(let i=0;i<6;i++){
  const y=2.298+i*.095
  const a=x+side*.049,b=x+side*.129,lo=z-width/2,hi=z+width/2
  const p:V[]=[[a,y+.071,lo],[b,y,lo],[b,y,hi],[a,y+.071,hi]]
  if(side<0)p.reverse()
  f.quad(p[0],p[1],p[2],p[3],0x749499)
  f.block(b,y-.012,z,.024,.027,width,0x668389)
 }
 for(const out of [z-width/2,z+width/2])f.block(x+side*.058,2.556,out,.159,.73,.071,0xa6b8b8)
}

export function civic(p:Plot){
 const {shell:s,facing:f,metal:m,lamps:l,width:w,depth:d}=p
 const h=w/2
 // The WC footpath reaches the public walk rather than ending in the grass.
 s.block(0,-.036,-d/2+1.27,w+.405,.078,d+5.73,0xa99e88)
 for(let j=0;j<7;j++)for(let k=0;k<13;k++){
  const x=(k-6)*.496,z=.972+j*.48
  const stone=[0xbeb39f,0xb9ac97,0xada695,0xb5ae9e][(k*7+j*3+k*j)%4]
  f.block(x,.002,z,.485,.032,.465,stone)
 }
 for(const side of [-1,1]){
  f.block(side*(h+.112),.029,2.46,.158,.059,3.19,0x81765f)
  f.block(side*(h+.083),.131,-d+.154,.187,.22,2.48,0xb7b7ae)
 }
 // Ground-level concrete apron, a drained threshold and a continuous recessed porch.
 s.block(0,.003,-d/2+.26,w+.43,.095,d+.91,0xa7a79e)
 s.block(0,1.532,-d/2-.587,w-.06,3.06,d-1.183,0xe4dbb8)
 s.block(0,.282,-d/2-.58,w,.44,d-1.16,0x447783)
 p.solid(0,-d/2-.58,w-.04,d-1.16,3.26)
 s.block(0,3.103,-d/2,w+.29,.31,d+.34,0xe8e3d2)
 s.block(0,3.272,-d/2,w+.331,.068,d+.385,0x5f7171)
 s.block(0,3.314,-d/2,w+.173,.072,d+.238,0x7d8178)
 for(const side of [-1,1]){
  s.block((h-.189)*side,1.52,-.615,.385,2.991,1.298,0xe0d3af)
  p.solid((h-.189)*side,-.62,.38,1.24,3.09)
  s.block((h-.091)*side,3.394,-d/2,.116,.156,d+.192,0xc4c2b3)
  s.block(0,3.394,-d/2+side*(d/2+.034),w-.103,.156,.122,0xc4c2b3)
  const front=side*1.463
  f.block(front,1.225,-1.134,1.514,2.368,.089,0x273c43)
  f.block(front,1.195,-1.079,1.32,2.26,.068,0x3a737c)
  f.block(front,1.462,-1.036,1.172,1.55,.029,0x57858c)
  f.block(front,.359,-1.032,1.177,.429,.035,0x466166)
  for(let j=0;j<5;j++)m.block(front,.215+.063*j,-.989,1.066,.032,.083,0x8b9ea0)
  const pull=front-side*.478
  m.line([[pull,.871,-1.038],[pull,.871,-.95],[pull,1.28,-.95],[pull,1.28,-1.038]],.024,0xbac1b9,8)
  m.block(front,2.059,-1.004,.30,.195,.038,0xe7e5cf)
  m.block(front,2.061,-.976,.213,.034,.018,0x256683)
  l.block(front,2.892,-.68,1.04,.061,.139,0xfce5b4)
  const chamfer=side*(h-.09)
  for(let j=0;j<5;j++){
   const out=-2.156-1.73*j
   grille(m,side*(h-.014),out,side,1.37)
   f.block(side*(h-.005),1.401,out+ .82,.069,1.839,.057,0xc9c2a5)
  }
  f.block(side*(h-.021),.735,-d/2,.049,.238,d-.092,0x71abb0)
  f.block(side*h,2.08,-d/2-.32,.094,.086,d-.71,0x7d867c)
  m.line([[chamfer,3.35,-d+.31],[side*(h+.17),3.19,-d+.31],[side*(h+.17),.32,-d+.31],[side*(h+.207),.2,-d+.17]],.051,0x788888,9)
  for(let j=0;j<7;j++)m.block((h-.397-.051*j)*side,1.46,-.018,.034,2.77,.11,0x557777)
  l.block(side*(h-.225),2.472,.063,.127,.418,.074,0xf9efc5)
 }
 // Centre privacy spine set back from the two approach lanes.
 f.block(0,1.233,-.717,.193,2.361,1.01,0xcfc3a5)
 p.solid(0,-.717,.193,1.01,2.42)
 f.block(0,2.754,-.065,w-.381,.435,.159,0xe3ddc9)
 m.block(0,.055,.49,w-.59,.016,.147,0x4d615d)
 for(let i=0;i<26;i++)m.block((i-12.5)*.214,.066,.49,.068,.008,.128,0x83908e)
 for(const u of [-1.94,1.77]){
  m.pipe([u,3.34,-d*.69],[u,3.677,-d*.69],.122,.122,0x84918e,12)
  m.pipe([u,3.65,-d*.69],[u,3.734,-d*.69],.245,.159,0x455e62,14)
 }
 for(let j=0;j<7;j++)m.block(0,3.352,-.74-1.46*j,w-.42,.015,.027,0x8b9086)
 plate(p)
}
