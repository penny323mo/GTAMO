import type {Point} from '../world/types.ts'
import {edge,edges,locate,type Edge} from './sightline-kit.ts'
import {at,rnd,Site,tone} from './west-kit.ts'
import {arch,door,podium} from './west-fronts.ts'
import {wynnPodium,wynnCourt} from './west-anchors.ts'

export type Source=(id:number)=>{points:Point[];top:number|null}

/** Continuous facade bands in the actual projected contour, with a separate crown.
 * Non-overlapping silhouette strips retain their thickness even under long-distance depth quantization. */
function curtain(s:Site,p:Point[],from:number,to:number,floors:number,glass:number,metal:number,light:number,interval:number,cap:number,piers=false){
  const step=(to-from-cap)/floors
  s.far.body.roof(p,to,tone(metal,.63))
  for(const f of edges(p)){
    const hue=tone(glass,.67+.34*Math.abs(f.u)+.27*rnd(Math.round(f.x*46+f.z*61)))
    const bays=Math.max(1,Math.round(f.l/3.51)),pitch=f.l/bays
    const seed=Math.round(f.x*37-f.z*11)
    const divisions=piers?Math.max(1,Math.round(f.l/10.92)):1
    const post=piers?.914:0
    if(piers)for(let j=0;j<=divisions;j++){
      const x=f.l*j/divisions
      s.far.body.face(f,Math.max(0,x-post),Math.min(f.l,x+post),from,to-cap,0,0xb49b7a)
    }
    for(let j=0;j<floors;j++){
      const y=from+j*step
      const line=(j+1)%interval===0
      const rib=line?Math.min(step*.21,.48):.115
      const grade=.71+.31*j/floors+.14*rnd(j+seed)
      for(let k=0;k<divisions;k++){
        const a=f.l*k/divisions+post,b=f.l*(k+1)/divisions-post
        s.far.glass.face(f,a,b,y,y+step-rib,0,tone(hue,grade))
        s.far.body.face(f,a,b,y+step-rib,y+step,0,line?metal:tone(hue,.58),line?light:0)
      }
      if(f.l<.45)continue
      for(let i=0;i<bays;i++){
        const a=i*pitch,b=a+pitch,n=rnd(seed+j*119+i*7)
        if(n>.899||n<.117){
          const low=y+.19,high=y+step-rib-.09
          s.mid.glass.face(f,a+.049,b-.049,low,high,.079,tone(hue,grade*(n>.82?1.105:.86)),n>.932?1:0)
        }
      }
    }
    s.far.body.face(f,0,f.l,to-cap,to,0,metal,light)
    if(f.l<.43)continue
    s.mid.body.trim(f,f.l/2,to-cap*.52,.43,f.l+.023,cap*.91,.456,tone(metal,1.04),light)
    for(let i=0;i<bays;i++){
      const x=i*pitch+.025
      s.mid.body.face(f,x-.032,x+.032,from,to-cap,.119,tone(metal,.54))
      s.near.body.face(f,x+pitch*.5-.026,x+pitch*.5+.026,from,to-cap,.094,tone(metal,.47))
    }
  }
}

export function mgm(get:Source){
  const s=new Site('mgm',-576,178,150)
  const base=get(192179915),tower=get(605485397),h=base.top!,height=tower.top!
  podium(s,base.points,h,0xbcab8f,0x354a53)
  // Three continuous but offset wave sections. The underlying two shoreline splines
  // come from the measured way, including the narrower return at either end.
  const steps=[h,52.4,85.8,height]
  for(let j=0;j<3;j++){
    const p=tower.points.map(([x,z]):Point=>[x+[0,1.04,-.64][j],z+[0,-.41,.37][j]])
    const skin=[0x9e5340,0x527d90,0xc39c51][j]
    curtain(s,p,steps[j],steps[j+1],j===2?10:9,skin,[0xba774a,0x9cb6bb,0xe3bd70][j],j===1?6:2,3,.57)
    if(j>0)for(const f of edges(p)){
      s.mid.body.trim(f,f.l/2,steps[j]+.19,.285,f.l,.376,.56,0x433731)
    }
  }
  // The Praceta face and the harbour drive have distinct hotel approaches.
  const front=edge(base.points.at(-1)!,base.points[0])
  const south=edge(base.points[7],base.points[8])
  for(const [f,u] of [[front,91],[south,81]] as [Edge,number][]){
    const w=36
    s.mid.body.trim(f,u,12.2,.71,w,13.9,.81,0xba9a67)
    for(let i=-7;i<=7;i++){
      const z=.79+1.41*Math.cos(i*.187)
      s.mid.body.trim(f,u+i*2.18,12.45,z,2.15,13.20,z-.69,tone(0xc1a171,.89+.16*Math.cos(i*.61)),[9,8])
      s.near.body.trim(f,u+i*2.18+1.061,12.45,z+.044,.053,13.13,.14,0x5e5141)
    }
    for(let i=-1;i<=1;i++)door(s,f,u+i*8.6,7.41,'round')
    // Champagne ribs follow the curved cladding above the city drive.
    for(let i=-31;i<=31;i++){
      const dx=i*.484
      const z=.97+1.51*Math.cos(i*.042)
      s.near.body.trim(f,u+dx,11.91,z,.088,12.47,.368,0xd7b975)
    }
    s.mid.body.trim(f,u,5.05,4.76,w,.408,4.82,0xc0a575)
    s.mid.body.trim(f,u,5.29,4.81,w+.19,.103,.48,0xf2dd9e,2)
  }
  for(const f of edges(base.points)){
    if(f.l<21)continue
    const count=Math.floor(f.l/13.7),w=f.l/count
    for(let i=0;i<count;i++){
      const x=(i+.5)*w
      s.mid.glass.face(f,x-w*.39,x+w*.39,6.78,h-.99,.086,i%3?0x7e6958:0x3e4e52)
      for(const k of [-1,1])s.mid.body.trim(f,x+k*w*.40,12.85,.298,.27,12.99,.31,0xac976d)
    }
  }
  return s
}

export function wynn(get:Source){
  const s=new Site('wynn',-615,-95,156)
  const w=get(192179929),e=get(192179934),annex=get(378721696)
  const deck=23.1
  podium(s,wynnPodium,deck,0xd5b68b,0x3b3434,wynnCourt)
  // The low Encore envelope overlaps the larger podium. Only its projecting collar is raised.
  s.far.body.solid(annex.points,deck,deck+1.14,0xc09d77)
  curtain(s,w.points,deck,w.top!,24,0x773c32,0xd6a770,2,3,.91)
  curtain(s,e.points,deck+1.14,e.top!,39,0x844535,0xd9a468,2,3,1.24)
  for(const b of [w,e]){
    for(const f of edges(b.points)){
      if(f.l<11||f.l>29)continue
      for(const side of [.013,.987]){
        s.mid.body.trim(f,f.l*side,(b.top!+deck)*.5,.28,.52,b.top!-deck,.34,0xd6b985,2)
      }
    }
  }
  // Long classical gallery around the real central court and lake-facing hotel drive.
  for(const f of edges(wynnPodium)){
    if(f.l<11)continue
    for(const y of [6.54,18.87,21.31]){
      s.mid.body.trim(f,f.l*.5,y,.54,f.l+.021,.39,.57,0xe3cdac)
      s.mid.body.face(f,0,f.l,y-.464,y-.184,.22,0x977044,1)
    }
    const count=Math.max(1,Math.round(f.l/12.46)),width=f.l/count
    for(let j=0;j<count;j++){
      const x=width*(j+.5),w=width*.36
      for(const k of [-1,1]){
        const u=x+(w-.173)*k
        s.mid.body.face(f,u-.173,u+.173,6.84,14.05,.116,0x85603d,[9,8])
      }
      s.mid.glass.face(f,x-w+.346,x+w-.346,6.84,14.05,.061,0x836346)
      for(const k of [-1,1])s.near.body.trim(f,x+k*(w+.15),11.71,.56,.47,10.28,.59,0xead4ae)
    }
  }
  for(const [i,centre] of [[28,67],[0,39],[5,114]]){
    const f=edges(wynnPodium)[i]
    const x=Math.min(f.l-12,centre)
    if(x<12)continue
    s.mid.body.trim(f,x,10.23,.572,27.7,14.93,.685,0xc2965d)
    s.mid.glass.face(f,x-6.28,x+6.28,1.63,10.01,.606,0x5a453a)
    arch(s.mid.body,f,x,9.467,6.25,.855,.913,0xefe1c5,2)
    for(const side of [-1,1])s.mid.body.trim(f,x+side*6.66,4.74,.94,.86,9.44,.98,0xe7d3a7,[8,9])
    for(let i=-1;i<=1;i++)door(s,edge(locate(f,0,.637),locate(f,f.l,.637)),x+i*5.72,4.9,'round',3)
  }
  return s
}

/** Historicist stone arcade under a much narrower, ribbed residential tower. */
export function arc(get:Source){
  const s=new Site('arc',-409,-78,74)
  const plinth=get(192179913),tower=get(192179994),h=plinth.top!,top=tower.top!
  podium(s,plinth.points,h,0xbe9b74,0x523934,undefined,'arc')
  curtain(s,tower.points,h,top,43,0x475461,0xb89a70,1,9,2.22,true)
  for(const f of edges(tower.points)){
    const n=Math.round(f.l/10.92)
    for(let j=0;j<=n;j++){
      const x=f.l*j/n
      s.mid.body.trim(f,x,(h+top)*.5,.71,1.28,top-h-2,.77,0xb89e82)
      for(const side of [-1,1])s.mid.body.face(f,x+side*.4-.065,x+side*.4+.065,h,top-1.9,.725,0xe5c993)
      s.mid.body.trim(f,x,top-3.19,1.1,1.92,2.01,1.14,0xe5ca9e)
    }
    for(const y of [h+1.12,92.31,top-4.16,top-1.04]){
      const lip=y>top-5?1.99:.94
      s.far.body.trim(f,f.l/2,y,lip,f.l+2*lip,1.06,lip+.04,0xd4b990,y>top-5?2:0)
      s.mid.body.trim(f,f.l/2,y-.69,lip-.13,f.l+1.46,.33,lip,0x836648)
    }
    for(let j=0;j<n;j++){
      const x=(j+.5)*f.l/n
      s.mid.body.trim(f,x,92.45,1.05,2.02,2.79,.41,0x7b5f43)
      arch(s.mid.body,f,x,92.07,.68,.23,1.19,0xbc9c65,4,8)
    }
  }
  const p=plinth.points
  const arcade=(f:Edge,n:number,main:boolean)=>{
    const pitch=(f.l-3.8)/n,r=pitch*.378
    const spring=29.17
    const b=s.mid.body
    for(const y of [14.09,41.69,49.74,51.63]){
      const lip=main?1.39:.65
      s.far.body.trim(f,f.l*.5,y,lip,f.l,.56,lip+.11,0xe9cf9a,y>40?2:0)
      b.face(f,0,f.l,y-.92,y-.36,.18,0x685341)
    }
    for(let j=0;j<n;j++){
      const x=1.9+(j+.5)*pitch
      s.far.glass.face(f,x-r,x+r,5.92,spring,.141,0x584842,[9,8])
      // Each piece of fan glazing terminates at the intrados of its own masonry arch.
      for(let m=0;m<14;m++){
        const a=m*Math.PI/14,c=(m+1)*Math.PI/14
        const u=x+r*Math.cos(a),v=x+r*Math.cos(c)
        s.far.glass.quad(at(f,v,spring-.021,.192),at(f,u,spring-.021,.192),
          at(f,u,spring+.042+Math.sin(a)*r,.192),at(f,v,spring+.042+Math.sin(c)*r,.192),0x75614c)
      }
      arch(s.far.body,f,x,spring,r,1.08,1.20,0xe1bd83,2,14)
      arch(b,f,x,spring,r+1.22,.52,1.57,0xcbb48f,0,14)
      arch(b,f,x,spring,r-.14,.16,.53,0x624f3b,1,14)
      for(let k=-3;k<=3;k++){
        const dx=r*k/4
        b.face(f,x+dx-.067,x+dx+.067,6.16,spring+Math.sqrt(r*r-dx*dx),.234,0xbe9f67)
      }
      for(let y=7.4;y<spring+r;y+=2.93){
        const w=y>spring?Math.sqrt(r*r-(y-spring)**2):r
        b.face(f,x-w,x+w,y,y+.112,.248,0xbb9663)
      }
      for(let k=-2;k<=2;k++){
        const u=x+k*2.14
        b.trim(f,u,45.99,.36,1.31,4.32,.39,0x524038)
        s.near.body.trim(f,u,45.99,.46,.26,4.41,.24,0xc8a56c)
      }
      if(main&&j>=2&&j<=4)door(s,edge(locate(f,0,.263),locate(f,f.l,.263)),x,7.36,'vault',5)
    }
    for(let j=0;j<=n;j++){
      const x=1.90+j*pitch
      s.far.body.trim(f,x,15.46,1.27,2.67,30.5,1.33,0xd4b482,[8,9])
      for(const offset of [-.73,.73]){
        b.trim(f,x+offset,15.6,1.64,.856,26.31,.83,0xe4ceac,[10,11])
        s.near.body.face(f,x+offset-.146,x+offset+.146,2.62,28.67,1.68,0xbc996e)
      }
      for(const y of [1.12,28.96,30.32,41.22]){
        b.trim(f,x,y,1.886,3.51,.77,1.95,0x856841,[8,9])
        b.trim(f,x,y+.48,1.99,3.81,.23,.73,0xf3cc8f,1)
      }
    }
  }
  arcade(edge(p[0],p[8]),7,true)
  arcade(edge(p[8],p[6]),3,false)
  arcade(edge(p[2],p[0]),3,false)
  return s
}

/** The mapped U-shaped upper plate is narrower than the red, horizontally banded plinth. */
export function star(get:Source){
  const s=new Site('star',-411,-214,61)
  const plinth=get(422413329),tower=get(422413327),h=plinth.top!,p=plinth.points
  podium(s,p,h,0x794238,0x314651,undefined,'star')
  curtain(s,tower.points,h,tower.top!,21,0x416079,0x9eaeb6,4,1,.38)
  for(const f of edges(p)){
    if(f.l<.27)continue
    const w=f.l
    for(let j=0;j<13;j++){
      const y=9.74+j*5.90
      s.mid.body.trim(f,w*.5,y+2.75,.49,w+.013,.32,.51,0x918982)
    }
    s.mid.glass.face(f,0,w,6.37,9.56,.091,0x9fa9a3,[12,13])
  }
  // The street-facing screen has a wave-shaped ceramic inlay behind articulated rails.
  const street=edge(p[6],p[3])
  const lo=10.06,hi=h-.58,width=street.l
  for(let j=0;j<45;j++){
    const y=lo+(hi-lo)*j/45,top=lo+(hi-lo)*(j+1)/45
    for(let i=0;i<40;i++){
      const a=width*i/40,b=width*(i+1)/40
      const curve=Math.hypot(a*.74+9,y*.73-11)*.61
      const strip=.68+.15*Math.sin(curve)+.11*Math.sin(i*.42)+.09*rnd(i*55+j)
      s.mid.body.face(street,a,b,y,top,.67,tone(0xb1b6a6,strip),j%3===0?[14,15]:[15,14])
    }
  }
  for(let j=0;j<=13;j++){
    const y=lo+j*(hi-lo)/13
    s.mid.body.trim(street,width*.5,y,.998,width+.047,.398,.651,0xd2cbbb,3)
  }
  for(let i=0;i<=36;i++){
    const x=i*width/36
    s.near.body.face(street,x-.043,x+.043,lo,hi,.719,0x877368)
  }
  for(let i=0;i<5;i++){
    const x=width*.5+(i-2)*9.27
    door(s,street,x,7.63,'linear',3)
    s.near.body.trim(street,x,7.48,.65,9.31,2.77,.68,i===2?0xb9b39a:0x839695,[12,13])
    for(let j=0;j<6;j++)s.near.body.face(street,x-4.42+j*1.54,x-4.34+j*1.54,6.21,8.79,.69,0xdadbcf)
  }
  const plaza=edge(p[2],p[0])
  door(s,plaza,plaza.l*.51,7.56,'linear',3)
  return s
}
