import {type Point} from '../world/types.ts'
import {type V,tau} from './furnish-form.ts'
import {Panels,rise,lerp,len,cap,roundPlan,bronze,silver,iron} from './yoho-profile.ts'

function pool(q:Panels,plan:[number,number,number][],tone:number){
  const points=roundPlan(plan,2)
  cap(q.glass,points,18.94,tone)
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    q.shell.quad(rise(a,18.53),rise(b,18.53),rise(b,18.98),rise(a,18.98),0xb0dbd8)
    q.terrace.pipe(rise(a,18.99),rise(b,18.99),.089,.089,silver,4,false)
    if(i%2===1)q.lamps.pipe(rise(a,18.84),rise(b,18.84),.034,.034,0x4cf5fd,4,false)
  }
}
function palm(q:Panels,u:number,v:number,h:number){
  const f=q.terrace
  const deck=v<31?23.38:18.54
  f.casting(u,v,[[deck+.01,1.6,1.6,.48],[deck+.74,2.1,2.1,.72]],0xd8cbbc)
  const top:V=[u+.22,deck+.69+h,v-.14]
  f.pipe([u,deck+.7,v],top,.19,.113,0x7e5e42,7,false)
  for(let j=0;j<12;j++){
    const a=j*tau/12+.38*u,r=1.86+.31*Math.cos(j*1.2),d=.93+.28*Math.cos(j*2.8)
    const blade=(t:number,l:number):V=>[top[0]+r*t*Math.cos(a)-l*Math.sin(a),
      top[1]+t*(3.62*d-4.08*t)-Math.abs(l)*.35,top[2]+r*t*Math.sin(a)+l*Math.cos(a)]
    const tone=j%2?0x4b6838:0x6b823e
    for(let k=0;k<4;k++){
      const width=(x:number)=>.014+.205*Math.sin(x*Math.PI)
      const t=k*.25,m=t+.25
      f.quad(blade(t,width(t)),blade(t,-width(t)),blade(m,-width(m)),blade(m,width(m)),tone,1.18-.12*k)
    }
  }
}
export function terrace(q:Panels){
  pool(q,[[-35.2,55.8,2],[-29,51.2,3],[-12.4,52.6,3],[-11.45,66.4,1.8],[-26,65,2],[-37.8,61.9,2]],0x3bb6c8)
  pool(q,[[-8.8,55.5,2],[.65,53.9,2],[5.3,55.3,2],[15.1,53.8,2],[25,49.4,2],[29.1,61.1,2],
    [8.24,65.97,2.3],[-8.4,66.66,1.2]],0x43cdd9)
  const tile=0x7e6f65
  for(let j=0;j<24;j++){
    const u=-31+j*2.43
    q.terrace.block(u,18.559,43.07,.055,.026,19.68,tile)
  }
  for(let j=0;j<9;j++)q.terrace.block(-3,18.562,33.78+j*2.38,56,.027,.059,tile)
  for(const [u,v,h] of [[-31,42,4.9],[-16,47,5.65],[-10.7,51.4,3.8],[-2.2,50.3,4.92],[10.9,50.3,5.27],[22,45.8,5.7],
    [-26.9,26.55,3.48],[-18,26.7,3.5],[-10,26.8,3.2],[7.5,26.7,3.72],[15,26.7,3.36]])palm(q,u,v,h)
  for(let i=0;i<18;i++){
    const u=-28.25+i*3,v=47.45-3.85*Math.sin(i*1.2)**2
    if([-16,-10.7,-2.2,10.9,22].some(t=>Math.abs(t-u)<1.45))continue
    q.terrace.block(u,18.84,v,1.09,.23,2.26,0xe9d6b3)
    q.terrace.block(u,19.06,v-.79,1.07,.32,.71,0xaf8b64)
    for(const side of [-1,1])q.terrace.block(u+.44*side,18.65,v,.092,.22,2,iron)
  }
  for(let i=0;i<9;i++){
    const u=-25+i*5.7,v=38.5
    q.terrace.pipe([u,18.54,v],[u,21.62,v],.064,.064,bronze,6,false)
    q.terrace.pipe([u,21.43,v],[u,22.13,v],2.12,.085,0xf5e2c3,8)
  }
  for(const [u,v] of [[-11.12,56.2],[-10.39,61.7],[.8,54.61],[14.6,53.4],[27.1,46.9]]){
    q.terrace.casting(u,v,[[18.56,1.5,2.1,.39],[19.53,1.7,2.19,.43]],0x9c7b53)
    q.terrace.casting(u,v,[[19.53,1.55,2,.43],[20.07,1.88,2.34,.54],[20.22,1.7,2.16,.37]],0x586d3a)
  }
  // Shallow entry shelf and submerged divider in the larger pool.
  q.terrace.block(-4.86,18.95,60.23,7.05,.045,8.1,0x7cd4d8)
  for(let i=0;i<4;i++)q.terrace.block(-4.85,18.99+i*.041,57.24+i*.54,3.6,.049,.47,0xaee1da)
  q.terrace.block(-1.24,19.011,60.31,.19,.13,8.1,silver)
  for(const [u,v] of [[-32,48.75],[25.2,42.88]]){
    for(const side of [-1,1])q.terrace.block(u+1.73*side,20.17,v,.12,3.22,4.7,0xb38658)
    for(let k=0;k<9;k++)q.terrace.block(u,21.82,v-2.4+.58*k,3.91,.18,.43,0xd7bc92)
  }
  // Slender safety rail follows the lake edge rather than bridging the pool.
  const railing:Point[]=[[-29,64.9],[-19,66.94],[-1,67.53],[12,66.27],[26,62.85]]
  for(let j=1;j<railing.length;j++){
    const a=railing[j-1],b=railing[j],n=Math.ceil(len(a,b)/2.1)
    q.terrace.pipe(rise(a,19.82),rise(b,19.82),.039,.039,silver,5,false)
    for(let k=0;k<=n;k++){
      const p=lerp(a,b,k/n)
      q.terrace.pipe(rise(p,18.55),rise(p,19.82),.025,.025,iron,4,false)
    }
  }
}
