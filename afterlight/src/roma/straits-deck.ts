import {alignedCarvalho,carvalhoSection} from './straits-carvalho.ts'
import {marinePart} from '../world/marine-roads.ts'
import type {Elevations} from '../world/street.ts'
import {clamp,distance,type Road} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {band,member,sides,type Station,type Run} from './straits-frames.ts'

const outer=0xd7d6cd,dark=0x565f63,rail=0x829091,iron=0x9ba8ac
export type Trims=Map<number,Form>
function trim(fine:Trims,z:number){
  const key=Math.floor(z/250)
  let form=fine.get(key)
  if(!form){form=new Form();fine.set(key,form)}
  return form
}
// Keep the paved surface in the renderer's WASM ribbon. This is the recessed
// girder cap, belly and coping, including real openings at merge ramps.
function section(b:Form,fine:Form,lights:Form,run:Run,a:Station,c:Station){
  const {id}=run,gov=id==='carvalho',sai=id==='saiVan',mac=id==='macau'
  const z=(a.z+c.z)/2,thick=mac?2.52:1.74
  const cover=sai&&z>180&&z<1750
  const slot=sai&&!cover
  const lower=cover?7.15:0
  const lip=gov?.16:.72
  const sidewall=(u:number,v:number,h:number,d:number,color:number,gain=1)=>{
    b.quad(a.p(a.w*u,h),c.p(c.w*u,h),c.p(c.w*v,d),a.p(a.w*v,d),color,gain)
  }
  if(cover){
    sidewall(-.76,.76,-lower-.12,-lower-.12,0x636b6d)
    sidewall(-.67,.67,-lower-1.25,-lower-1.25,0x545c5c)
  }
  for(const k of sides){
    const edge=(u:number,v:number,h:number,j:number,color:number)=>{
      b.quad(a.p(k*(a.w-u),h),c.p(k*(c.w-u),h),c.p(k*(c.w-v),j),a.p(k*(a.w-v),j),color)
    }
    const open=sai&&(k>0?z>360&&z<545:z>406&&z<550)||mac&&(k>0?z>425&&z<606:z>743&&z<925)
    // The four ramps pass through the would-be edge of a full-width
    // extrusion. Recess the structural flange as well as the railing.
    const half=(s:Station)=>{
      const cut=(from:number,to:number,width:number)=>s.w-(s.w-width)*clamp(Math.min(s.z-from,to-s.z)/28,0,1)
      if(sai)return k>0?cut(380,507,9.62):cut(399,537,9.13)
      if(mac)return k>0?cut(448,586,12.94):cut(719,905,13.12)
      return s.w
    }
    const wa=k*half(a),wc=k*half(c)
    const sectionBand=(u:number,v:number,h:number,j:number,clr:number)=>
      b.quad(a.p(wa*u,h),c.p(wc*u,h),c.p(wc*v,j),a.p(wa*v,j),clr)
    if(!gov){
      sectionBand(1,slot?.48:0,-.25,-.25,0x828584)
      sectionBand(1,1,-.42,-.25,outer)
      sectionBand(1,.81,-.42,-thick,0x909899)
      sectionBand(.81,slot?.48:0,-thick,-thick,dark)
    }
    if(cover){
      sidewall(k*.76,k*.67,-lower-.12,-lower-1.25,0x969b99)
      // The lower weather lanes occupy the inside of the concrete box.
      // Its external folded web is pale. Only the vents expose a deep reveal.
      const h=-lower
      sidewall(k*.474,k*.474,h-.11,-thick,0x8a8f8d,.9)
      sidewall(k*.733,k*.789,h-.08,-thick,0xc8c8be)
      sidewall(k*.789,k*.81,-thick,-thick,0xa6aba7)
      sidewall(k*.768,k*.768,h-.38,h+.28,outer)
      sidewall(k*.771,k*.771,h+.26,h+.45,0x858885)
      const u=k*10.34
      member(b,a.p(u,h),a.p(k*11.12,-thick+.09),.29,0xdfdfd5)
      b.quad(a.p(k*10.92,h+3.91,1.9),a.p(k*10.92,h+3.91,4.15),
        a.p(k*11.01,h+4.48,4.15),a.p(k*11.01,h+4.48,1.9),0x657177)
      // Small spans are resident in the local 250 m trim batch.
      const w=k*6.59
      band(fine,a,c,w,w,h+.23,h+1.67,0xb9c5bf)
      band(fine,a,c,w,w,h+1.68,h+1.92,0x39787e)
      band(fine,a,c,w,w,h+1.93,h+4.22,0xc6d0cb)
      band(fine,a,c,w,k*5.85,h+4.22,h+5.34,0x909da1)
      member(fine,a.p(w,h+.15),a.p(w,h+4.28),.095,0x627177)
      band(fine,a,c,k*4.67,k*4.95,h+.31,h+.31,0xb6bcb8)
      band(fine,a,c,k*4.67,k*4.67,h-.12,h+.31,0x989f9b)
      band(fine,a,c,k*4.95,w,h+.19,h+.19,0x798481)
      member(fine,a.p(k*3.94,h+5.28),c.p(k*3.94,h+5.28),.098,0x555d5b)
      member(fine,a.p(k*3.94,h+5.15,2),a.p(k*3.94,h+5.15,6.5),.108,0xffedd0)
      member(lights,a.p(k*3.94,h+5.03,2),a.p(k*3.94,h+5.03,6.5),.085,0xffdfb0)
      fine.quad(a.p(w-k*.035,h+.57,1.4),a.p(w-k*.035,h+.57,2.2),
        a.p(w-k*.035,h+1.55,2.2),a.p(w-k*.035,h+1.55,1.4),0xb5674b)
    }
    if(open)continue
    const bright=mac?0x7ecde3:sai?0xb8d9ee:0xffc68b
    const low=mac?.32:-.18
    lights.quad(a.p(k*(a.w+.024),low),c.p(k*(c.w+.024),low),
      c.p(k*(c.w+.024),low+.225),a.p(k*(a.w+.024),low+.225),bright)
    // Dark drainage recess, inner rubble strip and a lipped metal guard.
    if(!gov){
      const inset=(u:number,v:number,h:number,j:number,color:number)=>
        fine.quad(a.p(k*(a.w-u),h),c.p(k*(c.w-u),h),c.p(k*(c.w-v),j),a.p(k*(a.w-v),j),color)
      inset(.36,.62,.31,.068,0x9fa7a6)
      inset(.62,.74,.068,.068,0x686f71)
      inset(.74,.74,.068,-.26,0x6b7371)
      inset(.361,.361,.55,.62,0x7b8181)
      const u=k*(a.w-.37)
      fine.quad(a.p(u,.43,.4),a.p(u,.43,.86),a.p(u,.61,.86),a.p(u,.61,.4),0xc79b50)
    }
    if(!gov){
      edge(0,0,-.25,lip,outer)
      edge(0,.36,lip,lip,0xe5e1d3)
      edge(.36,.36,lip,-.24,0xb9bcb5)
    }
    if(mac){
      edge(.08,.08,.73,2.24,0x507c99)
      edge(.08,.08,2.24,2.4,0xc4d3d9)
    }
    const h=gov?1.27:mac?2.43:1.18
    member(fine,a.p(k*(a.w-.13),h),c.p(k*(c.w-.13),h),.061,id==='amizade'?0xb34439:iron)
    if(gov)member(fine,a.p(k*(a.w-.13),.78),c.p(k*(c.w-.13),.78),.042,rail)
    const n=gov?6:3
    for(let j=0;j<n;j++){
      const s=run.at(a.z+(c.z-a.z)*j/n)
      const u=k*(s.w-.13)
      member(fine,s.p(u,lip),s.p(u,h),mac?.094:.055,id==='amizade'?0xae4940:iron)
    }
  }
  if(gov)band(fine,a,c,-.052,.052,.015,.015,0xf2e7c3)
  // Separate opposing bus/carriageways without blocking the two motorcycle
  // paths running in the gap on the fourth crossing.
  if(!gov&&z>0&&(!sai||z>132)){
    const w=sai?.94:mac?.28:.31
    for(const k of sides){
      band(fine,a,c,k*w,k*w*.68,-.24,.34,0x959b9b)
      band(fine,a,c,k*w*.68,k*w*.52,.34,.76,0xc3c5c0)
      band(fine,a,c,k*w*.52,k*w*.52,.73,.84,0x88918e)
      if(mac&&z>965&&z<2640){
        const u=k*6.03
        band(fine,a,c,u,u,-.25,.43,0x9aa2a5)
        band(fine,a,c,u,u-k*.22,.43,.43,0xc4ccca)
        band(fine,a,c,u-k*.22,u-k*.22,.43,-.25,0x969e9f)
        member(fine,a.p(u,.43),a.p(u,1),.078,iron)
        member(fine,a.p(u,.95),c.p(u,.95),.113,0xb4c3c5)
      }
    }
    band(fine,a,c,-w*.52,w*.52,.84,.84,0xdddcd2)
    const u=w*.54
    fine.quad(a.p(u,.56,.19),a.p(u,.56,.65),a.p(u,.73,.65),a.p(u,.73,.19),0xe1ae54)
  }
  if(cover)band(fine,a,c,-.35,-.26,-7.115,-7.115,0xf6ebcf)
}
function lantern(b:Form,lights:Form,run:Run,s:Station,k:number){
  const gov=run.id==='carvalho',o=k*(s.w-.19),h=gov?6.8:9.2
  // Reach across the wider verges on the two newest spans. The light,
  // its housing and the pool share the very same point above the outer lane.
  const span=run.id==='macau'?6.94:run.id==='saiVan'?4.76:2.355
  const over=(extra:number,y:number)=>s.p(o-k*(span+extra),h+y)
  const foot=s.p(o,.13),cap=s.p(o,gov?h-.52:h),head=over(-.595,.76)
  member(b,foot,cap,gov?.104:.127,gov?0xb5bcb8:0x8a979b,.083)
  if(gov){
    const bend=over(-1.91,.28),arm=over(-1.37,.59)
    member(b,cap,bend,.086,0xb5bcb8,.079)
    member(b,bend,arm,.079,0xb5bcb8,.071)
    member(b,arm,head,.071,0xb5bcb8,.065)
  }else member(b,cap,head,.091,0x9fa7a5,.077)
  if(span>4)member(b,s.p(o,h-1.19),over(-span*.32,.54),.065,0x8c9291,.05)
  member(b,head,over(.565,.74),.212,0x747f80,.123)
  member(lights,over(-.525,.6),over(.525,.58),.148,0xffd291,.114)
  const [x,level,z]=s.p(o-k*span,0)
  return {x,y:level+h+.59,z,dx:s.dx,dz:s.dz,level}
}
export function deck(b:Form,lights:Form,fine:Trims,run:Run){
  const {id,start,end,at}=run
  const sections=id==='saiVan'?[start,180,1750,end]:[start,end]
  for(let j=1;j<sections.length;j++){
    const first=sections[j-1],length=sections[j]-first
    const steps=Math.ceil(length/15)
    let a=at(first),shell=a
    for(let i=1;i<=steps;i++){
      const c=at(i===steps?sections[j]:first+length*i/steps)
      if(id==='carvalho'&&!alignedCarvalho(shell,a,c)){
        carvalhoSection(b,shell,a)
        shell=a
      }
      section(b,trim(fine,(a.z+c.z)*.5),lights,run,a,c)
      a=c
    }
    if(id==='carvalho')carvalhoSection(b,shell,a)
  }
  const fixtures=[]
  const interval=id==='carvalho'?34:39
  for(let z=start+12,i=0;z<end;z+=interval,i++){
    if(id==='saiVan'&&z>338&&z<550||id==='macau'&&z>410&&z<915)continue
    // The old bridge has a single line of curved masts on the east walk.
    fixtures.push(lantern(b,lights,run,at(z),id==='carvalho'||i%2===1?1:-1))
  }
  return fixtures
}

// Shorter split ramps are not monotone in station. Their sidewalls, beams
// and local lane markings use the original road order and graded levels.
export function extensions(b:Form,fine:Trims,run:Run,roads:Road[],alt:Elevations){
  for(const r of roads){
    const role=marinePart(r)!.role
    let walked=0,next=24
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],c=r.points[i],len=distance(a,c)
      if(len<.002)continue
      const u=(c[0]-a[0])/len,v=(c[1]-a[1])/len
      const ha=alt.get(r.nodes[i-1])!,hc=alt.get(r.nodes[i])!
      const p=(t:number,w:number,h:number):V=>[a[0]+t*u+w*v,ha+(hc-ha)*t/len+h,a[1]+t*v-w*u]
      const z=(a[1]+c[1])/2,half=r.width*.5
      const outer=role==='links'||z<run.start||z>run.end
      const near=trim(fine,z)
      if(outer){
        const w=half+.57
        b.quad(p(0,-w,-1.17),p(len,-w,-1.17),p(len,w,-1.17),p(0,w,-1.17),0x717776)
        for(const k of sides){
          b.quad(p(0,k*w,-1.17),p(len,k*w,-1.17),p(len,k*w,-.11),p(0,k*w,-.11),0xb1b3ac)
          b.quad(p(0,k*w,-.11),p(len,k*w,-.11),p(len,k*half,-.11),p(0,k*half,-.11),0xb7b7b0)
        }
        if(walked+len>next&&ha>3.45){
          const [x,y,s]=p(Math.max(0,next-walked),0,-1.15)
          b.block(x,(y-2.3)/2,s,1.88,y+2.3,2.04,0xa6aaa8,3.6,2.9)
          next=walked+len+38
        }
      }
      if(role==='main'&&!outer){
        // The edge lines follow the measured carriageway, not the approximated
        // bridge width. Leave the mouth of every slip road unobstructed.
        const merge=run.id==='saiVan'&&z>358&&z<552||run.id==='macau'&&z>401&&z<924
        if(!merge)for(const k of sides){
          const edge=k*(half-.18)
          near.quad(p(0,edge-.064,.014),p(len,edge-.064,.014),p(len,edge+.064,.014),p(0,edge+.064,.014),0xe5e0cc)
        }
      }
      if(r.oneway&&r.lanes>=2){
        for(let lane=1;lane<r.lanes;lane++){
          const j=r.width*lane/r.lanes-half
          for(let start=Math.floor(walked/12)*12-walked;start<len;start+=12){
            const from=Math.max(0,start),to=Math.min(start+5,len)
            if(to-from<.04)continue
            near.quad(p(from,j-.066,.018),p(to,j-.066,.018),p(to,j+.066,.018),p(from,j+.066,.018),0xf3eeda)
          }
        }
      }
      walked+=len
    }
  }
}
