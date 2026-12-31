import {handles} from './curb-access.ts'
import type {Axles} from './curb-axles.ts'
import {
 type Point,Loft,pi,tau,clamp,mix,smooth,power,spline,sample,coat,glass,
 seal,dark,under,satin,metal,rubber,lens,smoked,alloy,silver,chrome,red,pulse,orange,reflect,bright
} from './parked-geometry.ts'
import {wheel} from './parked-wheels.ts'

export function fourWheeler(g:Loft,van:boolean,variant:number,rig?:Axles){
 // The two family vehicles share a wheelbase, but not a greenhouse.
 // The lower touring body keeps its rake and tail signature at every LOD.
 const touring=van&&variant===1
 const h=van?2.35:2.31,w=van?.884:.897,H=touring?1.712:van?1.89:1.455
 const axles=van?[-1.435,1.409]:[-1.322,1.371]
 const radius=van?.326:.317,arch=radius+.058
 const dz=(z:number)=>Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]))
 const high:[number,number][]=van?[[-h,1.021],[-2.07,1.036],[-1.49,1.031],[.1,1.016],[1.43,.99],[1.99,.898],[h,.799]]:
   [[-h,.897],[-1.99,.947],[-1.49,.981],[-.18,.946],[.8,.907],[1.34,.897],[1.88,.836],[h,.74]]
 const belt=(z:number)=>spline(high,z)
 const sill=(z:number)=>.174+.026*smooth((Math.abs(z)-1.74)/.52)
 const bottom=(z:number)=>{
   const d=dz(z)/arch
   return d>=1?sill(z):sill(z)+(radius*2+.052-sill(z))*Math.sqrt(Math.max(0,1-d*d))
 }
 const waist=(z:number)=>w-.038*smooth((Math.abs(z)-h+.66)/.66)
 const width=(y:number,z:number)=>{
   const t=clamp((y-sill(z))/(belt(z)-sill(z)))
   const fold=.011*Math.exp(-((t-.81)**2)/.0024)
   const swell=.009*Math.cos(Math.min(pi,dz(z)*3.87))
   return waist(z)-.061*(1-t)**4-.022*t**6+fold+swell
 }
 const face=(x:number,y:number,z:number)=>{
   const u=Math.abs(x)/w
   const fall=.103*u*u+.114*u**7+.074*(y-.5)**2+.076*smooth((.309-y)/.128)
   return z-Math.sign(z)*fall*smooth((Math.abs(z)-h+.52)/.52)
 }
 const side=(s:number,y:number,z:number,d=0):Point=>{
   const x=s*(width(y,z)+d)
   return [x,y,face(x,y,z)]
 }
 const nose=(s:number,x:number,y:number,d=0):Point=>[x,y,face(x,y,h*s)+d*s]
 const deck=(q:number,z:number,d=0):Point=>{
   const y=belt(z),x=q*width(y,z)
   const crown=(1-q*q)*(.046+.017*Math.cos(q*6))
   return [x,y+crown+d,face(x,y,z)]
 }
 // The lower shell follows the real opening of each arch. Nothing fills the tyre recess.
 const stations:number[]=[]
 const step=g.count(2,3,7),arc=g.count(7,10,22)
 let prev=-h
 for(const axle of axles){
   for(let i=0;i<step;i++)stations.push(mix(prev,axle-arch,i/step))
   for(let i=0;i<arc;i++)stations.push(axle-arch*Math.cos(i*pi/arc))
   prev=axle+arch
 }
 for(let i=0;i<=step;i++)stations.push(mix(prev,h,i/step))
 const ys=g.fine?[0,.035,.154,.31,.47,.61,.717,.772,.809,.856,.915,.97,1]:g.mid?[0,.13,.46,.79,.886,1]:[0,.58,1]
 for(const s of [-1,1]){
   g.grid(coat,stations.length-1,ys.length-1,(_u,_v,i,j)=>{
    const z=stations[i]
    return side(s,mix(bottom(z),belt(z),ys[j]),z)
   },false,(_u,v)=>.64+.36*v)
   for(const axle of axles){
     const count=g.count(7,12,22)
     const trace=(u:number,lip:number,inset:number):Point=>{
       const z=axle-(arch+lip*.82)*Math.cos(u*pi)
       const y=.174+(radius*2+.052+lip-.174)*Math.sin(u*pi)
       return side(s,y,z,inset)
     }
     g.grid(under,count,1,(u,v)=>trace(u,0,-.226*v-.008))
     g.grid(under,count,1,(u,v)=>{const p=trace(u,0,-.231);p[1]=mix(.151,p[1],v);return p})
     if(g.mid){
       g.grid(touring?rubber(0x323937):coat,count,g.fine?4:1,(u,v)=>trace(u,v*.031,.005+.008*Math.sin(pi*v)))
       g.path(seal,sample(count,t=>trace(t,0,.004)),.005,g.fine?6:4)
     }
     wheel(g,s*(w-.137),axle,radius,van?.207:.224,variant,false,rig)
   }
   if(g.mid){
     const sillZ=axles[0]+arch+.007,end=axles[1]-arch-.007
     g.path(seal,sample(9,t=>side(s,.205,mix(sillZ,end,t),.015)),.022,5)
     g.path(coat,sample(9,t=>side(s,.239,mix(sillZ,end,t),.012)),.023,6)
     g.path(variant?alloy:silver,sample(9,t=>side(s,.255,mix(sillZ+.051,end-.05,t),.025)),.006,4)
   }
 }
 // A rounded undertray and the lower half of the front and boot closures.
 g.pad(under,[0,.225,0],[1.326,.088,h*1.925],.11,g.count(8,12,20))
 for(const s of [-1,1]){
   g.grid(coat,g.count(8,12,24),ys.length-1,(u,_v,_i,j)=>{
     const v=ys[j],y=mix(sill(s*h),belt(s*h),v),q=u*2-1,x=q*width(y,s*h)
     const p=nose(s,x,y),edge=deck(q,s*h),cap=smooth((v-.58)/.42)
     p[1]+=cap*(edge[1]-belt(s*h))
     p[2]=mix(p[2],edge[2],cap*(1-q*q))
     return p
   },false,(_u,v)=>.66+.34*v)
 }
 const rearBase=touring?-2.074:van?-2.186:variant?-1.655:-1.536
 const frontBase=touring?1.304:van?1.501:1.324,rearRoof=touring?-1.492:van?-2.018:variant?-.83:-.735
 const frontRoof=touring?.414:van?.745:.443,roofW=touring?.723:van?.778:.687
 for(const [a,b] of [[-h,rearBase+.029],[frontBase-.029,h]]){
   g.grid(coat,g.count(8,12,24),g.count(3,5,12),(u,v)=>deck(2*u-1,mix(a,b,v)))
 }
 const flank=(s:number,u:number,v:number,d=0):Point=>{
   const z0=mix(rearBase,frontBase,u),z1=mix(rearRoof,frontRoof,u)
   const y0=belt(z0)-.004,y1=H-.048-.034*(2*u-1)**4
   const x=mix(width(y0,z0),roofW,v)+Math.sin(pi*v)*(van?.022:.042)+d
   return [x*s,mix(y0,y1,v),mix(face(x,y0,z0),z1,v)+Math.sin(pi*v)*(u-.5)*.078]
 }
 const pane=(s:number,u:number,v:number,d=0):Point=>{
   const p=flank(1,s>0?1:0,v),crown=1-u*u
   const y=p[1]+crown*mix(.061,.05,v)
   const offset=(van?.082:.115)*Math.sin(pi*v)+v*.055
   return [p[0]*u,y,p[2]+s*(crown*offset+d)]
 }
 const roof=(u:number,v:number,d=0):Point=>{
   const k=flank(1,v,1)
   return [u*k[0],k[1]+.05*(1-u*u)+d,k[2]+.055*(1-u*u)*(2*v-1)]
 }
 g.grid(coat,g.count(6,12,22),g.count(4,9,16),(u,v)=>roof(u*2-1,v))
 for(const s of [-1,1]){
   // Continuous window reveals, recessed panes, B and C pillars, and roof gutters.
   const cuts=touring?[[0,.107],[.281,.328],[.62,.667],[.94,1]]:van?[[0,.048],[.304,.335],[.641,.677],[.958,1]]:[[0,.097],[.484,.526],[.947,1]]
   const low=van?.065:.052,top=van?.915:.927
   const strip=(ink:number,from:number,to:number,a:number,b:number,n:number,m:number,offset=0)=>{
     g.grid(ink,n,m,(u,v)=>flank(s,mix(from,to,u),mix(a,b,v),offset),false,
       ink===glass?(u,v)=>.42+.73*v+.14*Math.sin(u*4.72)+.34*Math.exp(-((v-.72+.13*u)**2)/.018):undefined)
   }
   strip(coat,0,1,0,low,g.count(5,9,22),1)
   strip(coat,0,1,top,1,g.count(5,9,22),2)
   for(let k=0;k<cuts.length;k++){
     const [u0,u1]=cuts[k],outer=k===0 || k===cuts.length-1
     strip(outer?coat:smoked,u0,u1,low,top,outer?2:1,g.count(2,4,8),.001)
     const next=cuts[k+1]?.[0]
     if(!next)continue
     strip(glass,u1,next,low,top,g.count(2,4,8),g.count(2,4,7),-.001)
     if(g.mid){
       for(const b of [u1,next]){
         g.path(seal,sample(g.fine?8:4,t=>flank(s,b,mix(low,top,t),.007)),.009,5)
       }
       if(g.fine && k===0 && !van){
         g.path(seal,sample(6,t=>flank(s,.253-.04*t,mix(low,top,t),.008)),.007,5)
       }
     }
   }
   if(g.mid){
     g.path(dark,sample(16,t=>flank(s,t,low,.004)),.011,6)
     g.path(silver,sample(16,t=>flank(s,t,low-.016,.016)),.009,6)
     g.path(seal,sample(16,t=>flank(s,t,top,.004)),.011,5)
     g.path(variant?dark:alloy,sample(12,t=>roof(s*.939,t,.002)),.009,5)
     g.path(dark,sample(15,t=>flank(s,t,.011,.004)),.005,4)
   }
   // Windscreen and rear hatch adjoin the side panes in the same parametric frame.
   g.grid(glass,g.count(8,11,22),g.count(3,4,11),(u,v)=>pane(s,2*u-1,v),false,
      (u,v)=>.44+.77*v-.14*Math.cos(u*tau)+.29*Math.exp(-((v-.67-.16*u)**2)/.012))
   if(g.mid){
     for(const edge of [-1,1]){
       g.path(seal,sample(9,v=>pane(s,edge*.989,v,.007)),.012,6)
     }
     for(const v of [.019,.977]){
       g.path(dark,sample(13,t=>pane(s,2*t-1,v,.012)),v<.1?.015:.011,6)
     }
     if(s>0 || van){
       for(const x of s>0?[-.42,.415]:[.08]){
         g.path(seal,sample(5,t=>pane(s,x-.23+t*.56,.063+t*.063,.015)),.008,5)
         g.path(dark,sample(7,t=>pane(s,x-.222+t*.674,.091+t*.045,.023)),.009,5)
       }
     }
   }
 }
 if(g.fine){
   // The cabin is hollow. Seats, headrests, dashboard, rear shelf and steering wheel
   // remain visible through the individual, lightly tinted glass panels.
   // Keep the parked occluder out of both front footwells in the active
   // saloon. A continuous cushion supports the transfer between front seats.
   if(rig){
     g.pad(0x121b21,[0,.875,(rearBase+.053)*.5],[1.64,.123,.053-rearBase],.08)
     if(van){
       g.pad(0x121b21,[.421,.875,(frontBase+.045)*.5],[.803,.123,frontBase-.046],.08)
       g.pad(0x22272d,[-.394,.505,.707],[.465,.105,.485],.29)
     }else g.pad(0x22272d,[0,.377,.563],[1.253,.105,.485],.29)
   }else g.pad(0x121b21,[0,.875,(rearBase+frontBase)*.5],[1.64,.123,frontBase-rearBase+.035],.08)
   g.pad(0x28323b,[0,.962,frontBase-.154],[1.54,.087,.3],.29)
   for(const s of [-1,1]){
     for(const z of van?[.387,-.53,-1.51]:[.247,-.737]){
       const x=s*.393,y=van?1.278:1.103
       const hide=variant?0x56473a:0x1c222a
       g.shell(rubber(hide),'y',[[rig&&(!van||s<0)&&z>0?(van?.48:.379):.865,.216,.101,x,z],[y-.036,.209,.09,x,z-.058],[y,.173,.069,x,z-.065]],12,.45)
       for(const a of [-1,1])g.rod(alloy,[x+a*.063,y-.023,z-.063],[x+a*.063,y+.077,z-.074],.009)
       g.oval(rubber(hide),[x,y+.097,z-.066],[.132,.085,.072],11,.56)
       g.path(0x72706e,[[x-.139,y-.012,z+.008],[x+.139,y-.012,z+.008]],.004,4)
     }
   }
   const steering:Point=[-.394,van?1.134:1.073,frontBase-.439]
   const control=rig?.control??g
   if(rig)rig.pivot=steering
   control.torus(rubber(0x23272a),'z',steering,.168,.016,22)
   control.oval(satin(0x32383d),steering,[.07,.054,.039],10)
   for(const d of [-1,1])control.rod(0x181e23,steering,[steering[0]+d*.161,steering[1]+.018,steering[2]],.021,.012)
   const m=pane(1,0,.872,-.135)
   g.pad(dark,m,[.247,.067,.031],.26)
   g.rod(seal,pane(1,0,.94,-.02),m,.014)
   const ceiling=touring?(rearRoof+frontRoof)*.5:van?-.42:-.13
   g.pad(0x454747,[0,H-.063,ceiling],[roofW*1.84,.035,touring?(frontRoof-rearRoof)*.91:van?2.52:.96],.12)
 }
 const tailY=van?.631:.565
 // Lamps, grille aperture, return edges and recessed patterned air intake.
 const panel=(ink:number,end:number,x0:number,x1:number,lo:number,hi:number,offset:number,n:number,taper=0)=>{
   g.grid(ink,n,g.fine?4:2,(u,v)=>{
     const x=mix(x0,x1,u)*(1-taper*v)
     return nose(end,x,mix(lo,hi,v),offset+.006*Math.sin(pi*u))
   })
 }
 panel(dark,1,van?-.554:-.529,van?.554:.529,.249,van?.767:.52,.012,g.count(5,10,20),van?.19:.144)
 panel(0x1c232a,-1,-.714,.714,.208,.302,.012,g.count(5,10,18))
 if(!van)panel(smoked,1,-.412,.412,.563,.736,.013,g.count(5,12,20),.017)
 panel(metal(0x929ca4),-1,-.618,.618,tailY+.135,tailY+.166,.017,g.count(5,10,18))
 for(const s of [-1,1]){
   const front=(u:number,v:number,d=0)=>{
     const x=s*mix(van?.422:.397,.802,u)
     const y=van?mix(.633+.105*u,.806+.043*u,v):mix(.575+.079*u,.705+.052*u,v)
     return nose(1,x,y,d+.007*Math.sin(u*pi))
   }
   const lampRear=(u:number,v:number,d=0)=>{
     const x=s*mix(touring?.308:van?.638:.344,van?.827:.81,u)
     const y=touring?mix(.783+.018*u,.908+.069*u,v):van?mix(.612+.075*u,1.463-.096*u,v):mix(.657+.07*u,.834+.073*u,v)
     const p=nose(-1,x,y,d)
     if(van){
       const t=clamp((y-1.043)/.777)
       const wind=pane(-1,Math.min(.99,Math.abs(x)/flank(1,0,t)[0]),t,d)
       p[2]=mix(p[2],wind[2],smooth((y-1.053)/.161))
     }
     return p
   }
   g.grid(smoked,g.count(3,6,12),g.count(2,3,5),(u,v)=>front(u,v,.016))
   if(g.mid){
     for(const extent of [0,1]){
       g.grid(seal,g.fine?7:3,1,(u,v)=>front(extent,u,mix(-.002,.018,v)))
       if(van&&!touring)g.grid(seal,g.fine?17:7,1,(u,v)=>lampRear(extent,u,mix(-.047,.023,v)))
     }
   }
   g.grid(red,g.count(3,5,9),van?g.count(5,9,17):g.count(2,4,8),(u,v)=>lampRear(u,v,.019))
   g.path(reflect,sample(g.count(4,8,14),t=>front(t,.848,.028)),van?.009:.007,g.count(4,5,7))
   g.path(bright(0x91b4cb),sample(g.count(3,7,12),t=>front(t,.123,.026)),.0047,g.count(4,5,6))
   if(!g.mid&&(!van||touring))g.path(pulse,sample(g.count(4,7,10),t=>lampRear(t,.71,.037)),.014,g.count(4,5,6))
   const vent=(u:number,v:number,d=0)=>nose(1,s*mix(.591+.04*v,.782,u),mix(.268,.526-.024*u,v),d)
   g.grid(dark,g.count(3,5,8),2,(u,v)=>vent(u,v,.018))
   if(g.mid){
     g.path(alloy,sample(11,t=>front(t,.024,.023)),.007,5)
     g.path(seal,sample(10,t=>front(t,.992,.023)),.007,5)
     g.path(orange,sample(4,t=>front(.94,t,.023)),.007,5)
     for(const t of [.259,.578]){
       // Inset projectors and a narrow silver cut-off follow the curved lamp
       // housing, retaining a proper centre even on the strongly raked wing.
       const lensAt=(a:number,k:number,d:number)=>front(t+.103*k*Math.cos(a),.477+.283*k*Math.sin(a),d)
       g.grid(lens(0x597280),g.fine?15:9,2,(u,v)=>lensAt(tau*u,.054+.91*v,.028-.005*v*v),true,
         (u,v)=>.56+.42*v+.35*Math.cos(tau*u-1.6))
       if(g.fine)g.path(satin(0x92a6af),sample(15,u=>lensAt(tau*u,1,.024)),.0046,4)
       if(g.fine){
         g.path(chrome,sample(5,u=>lensAt(.51+1.38*u,.732,.029)),.0031,4)
         g.path(bright(0xc2dae2),sample(4,u=>front(t-.045+.09*u,.461,.031)),.0028,4)
       }
     }
     for(const a of [0,.98])g.path(seal,sample(van?17:7,t=>lampRear(a,t,.026)),.005,5)
     if(van&&!touring){
       // One tall lens: a slim light guide down the outer edge, then the
       // indicator and the reversing lamp let in flush under fine joints.
       const cell=(ink:number,u0:number,u1:number,v0:number,v1:number)=>g.grid(ink,4,4,(u,v)=>lampRear(mix(u0,u1,u),mix(v0,v1,v),.0215))
       cell(pulse,.8,.91,.43,.95)
       cell(orange,.09,.91,.235,.385)
       cell(lens(0xc3cacd),.09,.91,.06,.2)
       for(const v of [.217,.405])g.path(seal,sample(7,t=>lampRear(t,v,.022)),.004,4)
     }else{
       // A broad lens: one light guide along the top, amber outside, white within.
       const cell=(ink:number,u0:number,u1:number,v0:number,v1:number)=>g.grid(ink,6,2,(u,v)=>lampRear(mix(u0,u1,u),mix(v0,v1,v),.0215))
       cell(pulse,.05,.95,.76,.9);cell(orange,.7,.95,.12,.44);cell(lens(0xc3cacd),.05,.3,.12,.44)
       g.path(seal,sample(7,t=>lampRear(t,.52,.022)),.003,4)
     }
     g.path(satin(0xc2cbd2),[vent(1,1,.027),vent(.95,.15,.05),vent(.63,.05,.04),vent(0,0,.03)],.013,6)
     const fog=vent(.55,.354,.031)
     g.oval(lens(0x667781),fog,[.048,.031,.012],10)
     if(g.fine)g.rod(silver,[fog[0]-.029,fog[1]+.002,fog[2]+.01],[fog[0]+.029,fog[1]+.002,fog[2]+.01],.0036)
     g.path(coat,sample(14,t=>deck(s*mix(.63,.718,t),mix(frontBase+.016,h-.195,t),.006)),.004,4,.004,.42)
     g.path(coat,sample(14,t=>deck(s*mix(.51,.62,t),mix(frontBase+.021,h-.174,t),.001)),.013,5)
     g.path(coat,sample(12,t=>deck(s*mix(.72,.78,t),mix(rearBase-.02,-h+.03,t),.005)),.004,4,.004,.42)
     g.path(coat,sample(12,t=>nose(-1,s*mix(.037,.574,t),tailY-.13+.034*t,.019)),.005,5,.005,.42)
     g.path(red,sample(5,t=>nose(-1,s*mix(.592,.773,t),.352+.01*t,.022)),.013,5)
   }
   // The door cuts follow the same skin surface as the fender.
   const doors=van?[-1.276,.198,1.236]:[-1.042,-.069,1.063]
   // Keep the broad lines and two bright handle reveals as the
   // street-level silhouette recedes beyond the full hardware tier.
   if(!g.mid){
     for(const z of doors)g.grid(coat,1,2,(u,v)=>side(s,mix(.247,belt(z),v),z+.009*(2*u-1),.009),false,()=>.3)
     for(const z of van?handles.van:handles.car){
       g.grid(silver,2,1,(u,v)=>side(s,belt(z)-.104+.019*v,z-.093+.186*u,.019))
     }
     g.grid(satin(0x98a2ad),5,1,(u,v)=>flank(s,u,.042+.029*v,.013))
   }
   if(g.mid){
     for(const [j,z] of doors.entries()){
       const xz=(t:number)=>z+(1-t)**2*(j===0?.24:j===2?-.163:-.022)
       g.path(seal,sample(11,t=>{
         const b=xz(t)
         return side(s,mix(.247,belt(b),t),b,.006)
       }),.0044,5,.0044,.42)
     }
     for(const z of van?handles.van:handles.car){
       const y=belt(z)-.098
       const p=side(s,y,z,.009)
       g.oval(satin(0x47515a),p,[.007,.029,.106],10)
       g.path(variant?chrome:silver,sample(7,t=>side(s,y+.008,z-.094+.184*t,.016+.019*Math.sin(pi*t))),.014,6)
     }
     if(van&&!touring)g.path(under,sample(13,t=>side(s,.911,mix(-2.08,-1.165,t),.009)),.009,5)
     if(touring){
       if(!g.fine)g.path(alloy,sample(6,t=>roof(s*.822,.095+.81*t,.015+.031*Math.sin(pi*t))),.021,4)
       g.path(dark,sample(9,t=>side(s,.252,mix(-.94,.954,t),.019)),.036,6)
       g.path(alloy,sample(8,t=>side(s,.26,mix(-.831,.845,t),.052)),.012,5)
       // The hooded running lamps wrap down into the outer intakes.
       g.path(reflect,[front(.97,.841,.031),front(.97,.135,.031),vent(.91,.95,.031),vent(.89,.18,.034)],.012,5)
     }
     // Mirrors include a cast pedestal, shell, back glass and a separate indicator.
     const a=flank(s,.874,.154,.004),m:Point=[s*(w+.088),a[1]+.007,a[2]-.052]
     g.rod(dark,a,m,.033,.015)
     g.oval(seal,m,[.112,.071,.085],g.fine?14:9,.721)
     g.oval(coat,[m[0],m[1]+.017,m[2]+.01],[.117,.061,.084],g.fine?16:9,.721)
     g.oval(lens(0x6b848f),[m[0],m[1],m[2]-.067],[.096,.053,.019],g.fine?14:8,.765)
     if(g.fine)g.rod(reflect,[m[0]-.07,m[1]-.008,m[2]+.084],[m[0]+.07,m[1]-.008,m[2]+.084],.006)
   }
   if(g.fine){
     if(s>0){
       g.path(dark,sample(21,t=>side(s,.811+.065*power(Math.sin(tau*t),.37),-1.763+.092*power(Math.cos(tau*t),.37),.009)),.0041,5)
     }
     g.path(satin(0xc2cad0),sample(11,t=>side(s,.63+.084*t,mix(-.935,.956,t),.006)),.0041,4)
     g.path(satin(0x48545c),sample(11,t=>side(s,.645+.084*t,mix(-.935,.956,t),.006)),.0035,4)
     if(touring)g.path(satin(0x8c979b),sample(11,t=>roof(s*.822,.095+.81*t,.015+.031*Math.sin(pi*t))),.021,7)
     const exhaust=nose(-1,s*.505,.231,.034)
     if(!van||s<0){
       g.oval(metal(0xafb6bf),exhaust,[.082,.039,.034],10,.63)
       g.oval(dark,[exhaust[0],exhaust[1],exhaust[2]-.019],[.068,.029,.022],10,.63)
     }
   }
 }
 if(g.mid){
   // Follow the folded edge of the boot around the registration recess.
   if(!van){
     for(const s of [-1,1]){
       g.path(satin(0x343941),sample(6,t=>nose(-1,s*(.336-.043*t),.84-.387*t,.014)),.0048,4)
     }
     g.path(satin(0x424a51),sample(7,t=>nose(-1,(t*2-1)*.295,.452,.015)),.0045,4)
   }
   // Separate cast emblems, washer and release button on the hatch.
   // All shapes are original, with no manufacturer's marque.
   const pull=nose(-1,0,tailY+.103,.022)
   g.pad(dark,pull,[.135,.023,.018],.21,8)
   const badge=nose(-1,0,van?.915:.813,.028)
   g.path(chrome,[[badge[0]-.059,badge[1]+.012,badge[2]],[0,badge[1]-.014,badge[2]-.004],
     [.059,badge[1]+.012,badge[2]]],.007,5)
   if(van){
     g.path(satin(0xb6c0c5),sample(11,t=>nose(-1,(t*2-1)*.55,.326,.018)),.012,5)
     g.path(alloy,sample(10,t=>nose(-1,(t*2-1)*.264,.706,.024)),.008,5)
     if(touring){
       g.path(smoked,sample(9,t=>nose(-1,(t*2-1)*.339,.848,.015)),.036,6)
       g.path(red,sample(9,t=>nose(-1,(t*2-1)*.323,.857,.052)),.01,4)
       g.path(pulse,sample(8,t=>nose(-1,(t*2-1)*.314,.861,.059)),.005,4)
     }else{
       g.path(silver,sample(9,t=>nose(-1,(t*2-1)*.59,.993,.022)),.014,5)
     }
   }
   const count=touring?6:van?9:6
   for(let j=0;j<count;j++){
     const blend=(j+.45)/count
     const r=(van?.547:.519)*(1-(van?.252:.171)*blend)
     const y=mix(.254,van?.738:.506,blend)
     const ink=touring?satin(j%2?0x58636c:0x3c474e):van && j%2===0?alloy:satin(0x38444b)
     g.path(ink,sample(13,t=>nose(1,(2*t-1)*r,y,.032)),van?.012:.008,5)
   }
   if(touring){
     // Recessed vertical blades and an arched brushed-metal surround.
     for(let i=-5;i<=5;i++)g.path(satin(0x8e9b9d),sample(4,t=>nose(1,.083*i*(1-.18*t),.287+.449*t,.039)),.008,4)
     for(const s of [-1,1])g.path(silver,sample(7,t=>nose(1,s*(.544-.103*t),.265+.468*t,.04)),.015,5)
     g.path(silver,sample(9,t=>nose(1,(t*2-1)*.538,.264,.036)),.014,5)
     const centre=nose(1,0,.66,.053)
     g.oval(metal(0x9aa9ae),centre,[.077,.043,.018],10,.65)
     g.oval(smoked,[0,centre[1],centre[2]+.01],[.058,.028,.013],10,.65)
   }
   if(!van){
     for(const y of [.59,.649,.721])g.path(y>.67?chrome:alloy,sample(16,t=>nose(1,(2*t-1)*.405,y,.029)),.011,6)
   }
   g.path(variant?chrome:satin(0x535d65),sample(17,t=>nose(1,(2*t-1)*(van?.427:.409),van?.765:.743,.029)),.016,6)
   g.path(seal,sample(19,t=>nose(-1,(2*t-1)*.77,.387,.014)),.007,5)
   g.path(satin(0x677079),sample(18,t=>nose(1,(2*t-1)*.736,.224,.024)),.018,5)
   if(van||variant){
     g.path(coat,sample(16,t=>roof((t*2-1)*.984,0,.017)),.035,7)
     g.path(pulse,sample(6,t=>roof((t*2-1)*.267,0,.048)),.008,5)
   }
 }
 if(g.fine){
   for(const end of [-1,1])for(const x of [-.671,-.355,.355,.671]){
     const p=nose(end,x,end===1?.552:.417,.019)
     g.oval(under,p,[.012,.012,.006],7)
     g.oval(coat,[p[0],p[1],p[2]+end*.004],[.009,.009,.005],7)
   }
   g.oval(coat,[0,H-.003,touring?rearRoof+.21:van?-1.66:-.56],[.037,.051,.081],12,.69)
   g.path(dark,sample(16,t=>deck((2*t-1)*.95,h-.037,.005)),.004,5)
   const wires=van?9:7
   for(let i=1;i<=wires;i++){
     g.path(satin(van?0x65584b:0x555653),sample(12,t=>pane(-1,(2*t-1)*.894,.08+i*.79/(wires+1),.007)),van?.0017:.00145,4)
   }
 }
}
