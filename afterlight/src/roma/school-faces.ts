import {Face,localGrade as g} from './hang-kei-kit.ts'
import {sample,tint} from './hang-kei-surfaces.ts'
import {block,clay,dampCourse,drain,fins,graphite,joints,nameplate,rail,sill,slab,slate,slot,terra,warm,windows} from './school-detail.ts'
import {internationalDoor,mainDoor,westCornerDoor} from './school-portals.ts'

const podium=6.44,roofline=22.94,step=(roofline-podium)/4
const half=Math.PI/2
const white=0xebeae6
const stripe=0x4d5251

/** A continuous framed elevation, with alternating two-storey ventilation towers. */
function lecture(f:Face,a:number,b:number,cap:number,key:number,main=false){
  const k=key%4
  const recess=k===1||k===3
  const shade=k===0||k===3
  const u=(a+b)/2
  const width=b-a
  const frame=recess?.47:.32
  const side=key%2?1:-1
  const rack=recess&&!main?1.19:0
  const first=a+frame+(side<0?rack:0),last=b-frame-(side>0?rack:0)
  const dark=main?0x827e77:0x606163
  const sillFace=shade?0xc3764b:0x716e67
  const count=Math.max(4,Math.round((last-first)/.91))
  const bias=sample(key*91)
  for(const sign of [-1,1]){
    const x=sign>0?b-frame/2:a+frame/2
    const hue=main?tint(slate,.96):white
    block(f,x-frame*.5,x+frame*.5,podium,roofline+.38,.343,.94,hue)
    for(const h of [podium+step*2,roofline-.27]){
      rail(f,x-frame*.5,x+frame*.5,h,.345,.017,.012,0x8b8884,62)
    }
  }
  for(let i=0;i<4;i++){
    const foot=podium+step*i
    const head=foot+step
    const raised=shade&&(i===1||i===3)
    const low=foot+(raised?1.19:.926),high=head-.633
    const depth=main?-.142:recess?-.412:-.215
    const face=main?0:recess?-.052:.091
    const underneath=main?slate:raised?sillFace:k===2?0xa35d3d:dark
    if(raised&&!main){
      clay(f,first,last,foot,low,face,terra)
      sill(f,first-.014,last+.014,low-.02,face+.11,0xb16f4c,.129)
    }else block(f,first,last,foot,low,face,.68,underneath)
    block(f,first,last,high,head,face,.68,main?slate:i%2?0x756d63:dark)
    f.reveal(first,last,low,high,face,depth-.021,main?0x7f7a70:0x645e55)
    windows(f,first+.057,last-.057,low+.047,high-.037,depth,count,813+key*11+i,main?'blue':'class')
    if(main){
      const x=side>0?last-.769:first+.769
      fins(f,x-.724,x+.724,low-.07,high+.061,.357,.134,.584)
      f.wash(first,last,foot,low,face+.012,'minerals')
    }else{
      if(raised){
        const edge=face+.539
        fins(f,first+.044,last-.044,foot+.276,low+.327,edge,.147,.166,false)
        for(const x of [first+.069,last-.069]){
          f.part('metal',x,foot+.917,edge-.251,.068,1.347,.566,0x9b9e98)
          f.part('metal',x,foot+.393,edge-.249,.074,.052,.662,0x636766)
        }
        f.wash(first,last,foot,low,face+.022,'shadow')
      }else if(!recess&&i%2===0){
        // Black stone spandrels retain their two horizontal reveal lines.
        for(const y of [foot+.051,low-.06])rail(f,first,last,y,face+.009,.024,.024,0x363a39,62)
        rail(f,first,last,foot+.482,face+.01,.013,.023,0x3e4141,50)
      }
      if((i===0||i===2)&&recess){
        block(f,first-.017,last+.017,head-.33,head+.161,.318,.749,0x625f5c)
        rail(f,first,last,head-.312,.328,.045,.041,stripe)
        f.wash(first,last,high-.692,high,depth+.041,'shadow')
      }
      if(i%2===1||k===2||bias>.38){
        // Recessed cantilever shade with hollow support brackets and separate rails.
        for(let j=0;j<4;j++)f.part('metal',(first+last)/2,high-.086+j*.021,.129+j*.171,last-first-.054,.053,.135,j%2?0x979c99:0xb3b7b2)
        const n=Math.max(3,Math.round((last-first)/1.18))
        for(let j=0;j<=n;j++){
          const x=first+.087+(last-first-.174)*j/n
          f.part('metal',x,high-.016,.25,.038,.073,.932,0x686d68,50)
          f.part('metal',x,high-.185,.092,.026,.027,.598,0x777c78,41,0,-.52)
        }
      }
    }
    if(!main&&recess){
      const x=side>0?last+.5*rack:first-.5*rack
      block(f,x-rack*.5,x+rack*.5,foot,head,-.402,.269,0x464646)
      const lo=i%2?foot:foot+.162,hi=i%2?head-.174:head
      fins(f,x-rack*.5+.036,x+rack*.5-.036,lo,hi,.266,.16,.251)
    }
  }
  const ridge=cap-.607
  if(main)block(f,a,b,roofline,ridge,0,.544,slate)
  else clay(f,a,b,roofline,ridge,0)
  block(f,a,b,roofline-.142,roofline+.451,.346,.878,main?0xa19c91:white)
  rail(f,a,b,roofline-.133,.351,.034,.043,0x8e8d84)
  clay(f,a,b,ridge,cap,0)
  f.wash(a,b,cap-.54,cap,.015,'minerals')
  f.part('metal',u,cap-.037,.024,width,.072,.151,tint(joints,1.37))
}

/** The granite plinth is cut around clerestories rather than covered with a flat strip. */
function podiumBand(f:Face,a:number,b:number,key:number){
  const w=b-a
  const low=1.812+(key%3===0?.074:0)
  const high=low+.806
  const left=a+w*.121,right=b-w*.132
  const utility=key===4||key===15||key===23
  const tone=key%3===2?0x8b8781:slate
  if(utility){
    const x=a+.981,y=b-2.083
    slab(f,a,x,g,podium,0,tone)
    slab(f,y,b,g,podium,0,tone)
    slab(f,x,y,3.092,podium,0,tone)
    f.reveal(x,y,g,3.092,0,-.418,0x7a746d)
    block(f,x,y,g,3.092,-.36,.068,0x646660)
    for(let i=0;i<4;i++){
      const p=x+(y-x)*i/4,q=p+(y-x)*.25
      fins(f,p+.043,q-.043,.301,2.878,-.244,.084,.094)
      f.part('metal',p,1.582,-.276,.074,2.95,.144,0x8b8984)
    }
    block(f,x,y,g,g+.078,0,.368,0x68645f)
    drain(f,b-.183,g,6.282,.082)
  }else{
    slab(f,a,b,g,low,0,tone,.921)
    slab(f,a,left,low,high,0,tone,.921)
    slab(f,right,b,low,high,0,tone,.921)
    slab(f,a,b,high,podium,0,tone,.921)
    f.reveal(left,right,low,high,.006,-.224,0x77736a)
    windows(f,left+.032,right-.032,low+.029,high-.029,-.199,Math.max(3,Math.ceil(w*.843)),402+key,'slot')
    f.surround((left+right)/2,(low+high)/2,.067,right-left+.154,high-low+.154,.101,.082,.125,0x989186)
    sill(f,left-.089,right+.089,low-.037,.041,0xaba398,.083)
    rail(f,left-.075,right+.075,high-.014,.034,.036,.061,0x44463f)
    f.wash(left-.064,right+.064,low-.274,low-.073,.013,'shadow')
    f.wash(left-.121,right+.121,low-.414,low,.012,'minerals')
    if(key%3===1){
      const p=a+.166,q=left-.19
      f.part('metal',(p+q)/2,.818,.014,q-p,.945,.042,0x969892,34)
      for(let j=0;j<4;j++)rail(f,p+.06,q-.06,1.058+.045*j,.043,.019,.037,0x484e50,27)
      f.part('metal',q-.057,.773,.046,.022,.087,.031,0x383d3c,15)
    }
  }
  f.wash(a,b,podium-.877,podium,.012,'shadow')
  dampCourse(f,a,b)
  f.obstacle((a+b)/2,-1.5,b-a,3)
}
function whiteSpine(f:Face,a:number,b:number,cap:number){
  const projection=.61,vent=b-.597
  slab(f,a,b,g,3.793,0,0x9a9690)
  block(f,a,vent,3.793,cap,projection,.831,0xf6f5f2)
  block(f,vent,b,3.793,cap,projection-.446,.443,0x303937)
  for(let i=0;i<9;i++){
    const min=3.823+i*(cap-3.889)/9
    const max=min+(cap-3.889)/9
    windows(f,vent+.043,b-.043,min+.071,max-.041,projection-.309,1,2562+i,'back')
    rail(f,vent,b,min+.068,projection-.22,.107,.212,0xd5d0ba)
  }
  block(f,b-.071,b,3.793,cap,projection,.773,warm)
  block(f,vent,b,cap-.304,cap,projection,.831,warm)
  for(const y of [6.412,14.364,21.303]){
    rail(f,a,vent,y,projection+.004,.022,.012,0x9f9b95)
    rail(f,a,vent,y-.022,projection+.005,.017,.013,0xf3f3ea)
  }
  const x=(a+vent)/2
  // A shadow gap closes the underside of the full-height porcelain fin.
  block(f,a,b,3.744,3.799,projection-.024,.628,0x635f58)
  rail(f,a,b,3.789,projection-.015,.061,.053,0xdfdbcf)
  f.part('sash',x,(cap+3.793)/2,projection+.002,.014,cap-3.793,.021,0xabaaa8)
  f.wash(a,b,2.576,3.792,.012,'shadow')
  f.obstacle((a+b)/2,-1.5,b-a,3)
  f.part('metal',x,.618,.016,.623,.343,.088,0x6c6863)
  fins(f,x-.287,x+.287,.463,.762,.035,.066,.087)
  dampCourse(f,a,b)
}
function terminal(f:Face,a:number,b:number,cap:number,west:boolean){
  const left=west?a+.25:a+1.267,right=west?a+2.227:b-1.918
  if(west)westCornerDoor(f,a,b,podium)
  else{
    const x=a+1.208,y=b-1.344
    clay(f,a,x,g,podium);clay(f,y,b,g,podium)
    clay(f,x,y,g,1.958);clay(f,x,y,2.837,podium)
    f.reveal(x,y,1.958,2.837,0,-.294,0x9e6244)
    windows(f,x+.042,y-.042,1.996,2.787,-.217,6,831,'slot')
    f.obstacle((a+b)/2,-1.5,b-a,3)
    dampCourse(f,a,b)
  }
  for(let i=0;i<4;i++){
    const floor=podium+i*step,low=floor+.874,high=low+2.121
    clay(f,a,left,floor,floor+step)
    clay(f,right,b,floor,floor+step)
    clay(f,left,right,floor,low)
    clay(f,left,right,high,floor+step)
    f.reveal(left,right,low,high,.029,-.251,0xa86344)
    // The tile turns into the opening. A fired bullnose catches the sky
    // on its outer slope while the rebate stays darker than the facade.
    f.surround((left+right)/2,(low+high)/2,.081,right-left+.188,high-low+.188,.119,.099,.136,0xd98554)
    windows(f,left+.02,right-.02,low+.042,high-.033,-.19,west?2:5,i+624,'corner')
    sill(f,left-.095,right+.095,low-.052,.102,0xd88b59,.113)
    rail(f,left-.024,right+.024,high,.027,.058,.082,0x9f5736)
    f.wash(left-.094,right+.094,low-.361,low-.084,.009,'shadow')
    f.wash(left-.12,right+.099,low-.57,low,.012,'minerals')
  }
  clay(f,a,b,roofline,cap)
  for(const y of [podium,podium+2*step,roofline]){
    rail(f,a,b,y,.009,.032,.026,joints)
  }
  if(west)nameplate(f,(a+b)/2,cap-.837,0,b-a-1.066,1.134,'教業中學','ESCOLA KAO YIP',0xe8e8da)
  f.wash(a,b,cap-.874,cap,.019,'minerals')
}
export function roma(f:Face,cap:number){
  const L=f.length
  const end=9.25,spine=10.61,orange=L-8.86,flank=L-6.313
  const arc=127.32-65.45,finish=127.32-44.42
  const gap=127.32-51.6
  terminal(f,0,end,cap,false)
  whiteSpine(f,end,spine,cap)
  for(const [a,b,n,id] of [[spine,arc,6,11],[arc,finish,2,17],[finish,orange,3,1]]){
    const step=(b-a)/n
    for(let i=0;i<n;i++){
      const p=a+i*step,q=a+(i+1)*step
      lecture(f,p,q,cap,id+i)
      if(a!==arc)podiumBand(f,p,q,id+i)
    }
  }
  internationalDoor(f,arc,finish,gap,podium)
  whiteSpine(f,orange,flank,cap)
  terminal(f,flank,L,cap,true)
}
/** What fifteen metres of tile show from across the road: the joints that let
 * it move, fields laid from other batches, and the runs of rain below them. */
function weathered(f:Face,end:number,cap:number){
  const n=4,w=end/n,levels=[g+.95,podium*.5+.5,podium,podium+step,podium+step*2,podium+step*3,roofline]
  for(let i=1;i<n;i++)f.plane('trim',i*w-.022,i*w+.022,g+.25,cap-.2,.008,0x6d3f28)
  for(const y of levels.slice(1))f.plane('trim',0,end,y-.024,y+.024,.0085,0x7a472d)
  for(let i=0;i<n;i++)for(let j=1;j<levels.length;j++){
    const key=i*13+j*7,lo=levels[j-1]!,hi=levels[j]!
    if(sample(key)>.52)f.wash(i*w+.03,(i+1)*w-.03,lo,hi,.0055,sample(key+3)>.5?'minerals':'shadow',.16+.2*sample(key+5))
    // Below a joint the rain leaves its dirt in runs of unequal length.
    for(let k=0;k<2;k++){
      const u=i*w+w*(.12+.76*sample(key*5+k)),half=.16+.34*sample(key*3+k)
      f.wash(Math.max(.02,u-half),Math.min(end-.02,u+half),hi-(hi-lo)*(.35+.6*sample(key+k*11)),hi-.03,.0065+.0004*k,'shadow',.13+.17*sample(key+k))
    }
  }
}
export function jaime(f:Face,cap:number,worn=false){
  const L=f.length
  const left=L-5.017,right=L-1.607,post=L-1.401
  clay(f,0,L,g,podium)
  clay(f,0,left,podium,roofline)
  clay(f,right,L,podium,roofline)
  clay(f,0,L,roofline,cap)
  for(const y of [podium,podium+2*step,roofline])rail(f,0,L,y,.011,.031,.029,joints)
  for(let i=0;i<4;i++){
    const floor=podium+i*step,low=floor+.796,top=low+2.283
    clay(f,left,right,floor,low)
    clay(f,left,right,top,floor+step)
    f.reveal(left,right,low,top,.641,-.191,graphite)
    windows(f,left+.038,right-.038,low+.034,top-.033,.357,3,627+3*i,'corner')
    for(const x of [left,right])block(f,x-.088,x+.088,low-.093,top+.093,.647,.699,0x57585b)
    for(const y of [low,top])block(f,left-.081,right+.081,y-.083,y+.083,.647,.699,0x5d5f60)
    // Keep the four projecting boxes, but finish them with a folded
    // graphite rim, separate lower drip and a dark joint against the wall.
    f.surround((left+right)/2,(low+top)/2,.714,right-left+.212,top-low+.212,.135,.112,.145,0x666969)
    rail(f,left-.087,right+.087,low-.096,.595,.031,.105,0x303337)
    rail(f,left-.079,right+.079,low-.074,.668,.024,.073,0x949691)
    f.wash(left-.158,right+.172,low-.816,low,.013,'shadow')
    f.wash(left-.083,right+.101,low-1.419,low,.009,'minerals')
    fins(f,post,L-.114,floor-.173,floor+step-.173,.418,.142,.46)
  }
  fins(f,post,L-.114,5.435,podium-.173,.418,.142,.46)
  block(f,post-.126,post-.027,5.276,roofline-.115,.662,.733,0x585a5b)
  f.wash(0,L,cap-1.453,cap,.014,'minerals')
  if(worn)weathered(f,left,cap)
  dampCourse(f,0,L)
  f.obstacle(L*.5,-1.306,L,2.612)
  f.part('pipe',1.821,3.974,.184,.047,.363,.047,0xc4c3b7,34,0,half)
  f.part('metal',1.821,4.053,.354,.163,.133,.297,0xc0c1b2,36,0,.21)
  f.part('metal',1.821,4.03,.503,.119,.083,.021,slot,32,0,.21)
}
export function xian(f:Face,cap:number){
  const c=f.length*.5+.971
  const left=c-9.424,right=c+9.424
  const last=f.length-6.905
  for(const [a,b,n,id] of [[0,left,2,21],[left,right,2,26],[right,last,2,28]]){
    for(let i=0;i<n;i++){
      const p=a+(b-a)*i/n,q=a+(b-a)*(i+1)/n
      lecture(f,p,q,cap,id+i,a===left)
      if(a!==left)podiumBand(f,p,q,id+i)
    }
  }
  mainDoor(f,left,right,c,podium)
  whiteSpine(f,last,last+1.61,cap)
  terminal(f,last+1.61,f.length,cap,false)
}
