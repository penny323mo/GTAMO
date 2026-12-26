import type {Axles} from './curb-axles.ts'
import {
 type Point,type Rail,Loft,pi,tau,sample,mix,metal,satin,rubber,lens,bright,coat,glass,seal,
 dark,under,alloy,silver,chrome,red,pulse,orange,reflect,smoked,
} from './parked-geometry.ts'
import {wheel} from './parked-wheels.ts'

/** A step-through city scooter. The loaded suspension is drawn in metres.
 * Positive Z is forward. Its rear plate is shared with parked-plates.ts. */
export function scooter(g:Loft,variant:number,rig?:Axles){
 if(!g.mid)return distant(g,variant)
 const f=.683,r=-.677,rf=.266,rr=.251,q=g.fine,n=g.count(8,10,21)
 const put=(ink:number,rails:Rail[],exp=.61,axis:'y'|'z'='y')=>g.shell(ink,axis,rails,n,exp)
 const lateral=(ink:number,x:number,y:number,z:number,w:number,a:number,b:number)=>{
   g.shell(ink,'x',[[x-w/2,a*.92,b*.92,y,z],[x-w*.34,a,b,y,z],[x+w*.34,a,b,y,z],[x+w/2,a*.91,b*.91,y,z]],g.count(7,a<.019?5:8,16),.81)
 }
 const front=(p:Point):Point=>{
   const a=variant?.146:-.078
   const [x,y,z]=p
   return [x*Math.cos(a)+(z-f)*Math.sin(a),y,f+(z-f)*Math.cos(a)-x*Math.sin(a)]
 }
 const body=g
 wheel(g,0,r,rr,.124,0,true,rig)
 if(rig)g=rig.fork
 else g.map(front)
 wheel(g,0,f,rf,.112,0,true,rig)
 // Bent metal forks, a rounded wing and a separate lower lip on each side.
 const mud=(u:number,v:number,d=0):Point=>{
   const a=mix(-1.19,1.02,u),m=rf+.044-.035*v*v+d
   return [v*.084,rf+m*Math.cos(a),f+m*Math.sin(a)]
 }
 g.grid(coat,g.count(7,11,18),g.count(2,4,8),(u,v)=>mud(u,2*v-1))
 for(const s of [-1,1]){
   g.path(dark,sample(g.count(5,9,14),u=>mud(u,s,-.006)),.01,g.count(4,5,6))
   g.rod(alloy,[s*.087,rf-.016,f+.009],[s*.087,.478,f-.073],.032,.026)
   g.rod(chrome,[s*.087,.425,f-.05],[s*.087,.687,f-.144],.021,.018)
   if(g.mid)lateral(chrome,s*.119,rf,f,.015,.015,.015)
 }
 g=body;g.map()
 // Engine cradle, cut-out floorboard, under-seat body and crease below the pillion.
 put(dark,[[-.764,.085,.065,0,.308],[-.488,.134,.112,0,.337],[-.242,.173,.107,0,.307],[.273,.172,.069,0,.236],[.456,.137,.085,0,.314]],.55,'z')
 put(coat,[[-.884,.091,.045,0,.639],[-.833,.159,.082,0,.632],[-.652,.206,.114,0,.62],[-.49,.225,.155,0,.586],
   [-.242,.223,.189,0,.521],[-.096,.196,.192,0,.475],[.017,.155,.115,0,.387],[.056,.131,.058,0,.332]],.65,'z')
 put(rubber(0x1c2227),[[.214,.163,.308,0,.142],[.234,.193,.335,0,.133],[.282,.194,.322,0,.131],[.29,.18,.317,0,.129]],.34)
 // A continuous saddle with a step and an undercut tail. Coaming is sewn into the upholstery.
 const seat:Rail[]=[[-.859,.108,.029,0,.76],[-.817,.171,.051,0,.787],[-.656,.201,.065,0,.803],
  [-.422,.204,.075,0,.787],[-.327,.195,.08,0,.765],[-.233,.183,.066,0,.729],[-.103,.156,.079,0,.704],
  [-.026,.127,.068,0,.688],[.026,.079,.047,0,.683]]
 put(rubber(variant?0x423b39:0x24272c),seat,.68,'z')
 if(g.mid){
   for(const s of [-1,1]){
     if(q)g.path(0x8b8379,seat.map(([z,x,,,_y])=>[s*(x+.001),_y!+.008,z]),.003,4)
     g.path(seal,seat.map(([z,x,,,_y])=>[s*x*.96,_y!-.026,z]),.007,4)
   }
   g.path(satin(0x949797),sample(16,t=>[.225*Math.cos(t*pi),.795+.011*Math.sin(pi*t),-.53-.362*Math.sin(pi*t)]),.017,6)
   for(const s of [-1,1]){
     g.rod(alloy,[s*.18,.69,-.651],[s*.217,.795,-.551],.024,.017)
     g.path(seal,[[s*.17,.601,-.834],[s*.21,.547,-.547],[s*.222,.422,-.235],[s*.19,.27,-.088]],.013,5)
     g.path(variant?silver:alloy,[[s*.164,.643,-.812],[s*.212,.624,-.642],[s*.228,.564,-.361],[s*.222,.517,-.269]],.007,5)
     g.rod(seal,[s*.185,.309,-.156],[s*.242,.34,-.291],.025,.024)
     if(q)for(let j=0;j<4;j++)g.rod(satin(0x4e5558),[s*.08,.289,.03+j*.084],[s*.178,.292,.08+j*.084],.004)
   }
 }
 // Leg shield widens above the wheel, then narrows into the headset.
 const deflector:Rail[]=[
  [.227,.149,.071,0,.348],[.284,.184,.103,0,.38],[.405,.205,.109,0,.443],[.538,.221,.099,0,.472],
  [.612,.226,.145,0,.506],[.749,.208,.17,0,.502],[.821,.196,.157,0,.479],[.922,.132,.122,0,.439],[.973,.103,.079,0,.407]]
 put(coat,deflector,.69)
 put(seal,[[.311,.156,.044,0,.288],[.479,.191,.046,0,.342],[.71,.203,.082,0,.357],[.888,.131,.067,0,.357],[.944,.103,.048,0,.375]],.59)
 put(smoked,[[.608,.022,.011,0,.656],[.721,.09,.025,0,.657],[.834,.119,.026,0,.614],[.958,.076,.013,0,.508]],.64)
 const vin=(s:number,u:number,v:number):Point=>[
   s*(.041+.141*u-.015*v),
   .683+.058*u+v*(.108-.036*u),
   .706-.046*u**2-.015*v-.016*v**2,
 ]
 for(const s of [-1,1]){
   g.grid(lens(0xb3c9d1),g.count(3,6,9),g.count(2,3,5),(u,v)=>vin(s,u,v))
   g.path(reflect,sample(g.count(4,6,9),t=>vin(s,t,.076)),.009,5)
   g.path(orange,sample(5,t=>vin(s,.953,t)),.011,5)
   g.path(seal,sample(6,t=>vin(s,t,1)),.006,4)
   if(g.mid){
     g.path(coat,sample(6,t=>vin(s,t,.989)),.014,5)
     g.path(seal,sample(6,t=>vin(s,t,.939)),.004,4)
     g.path(seal,deflector.slice(1,-1).map(([y,x,,,z])=>[s*x,y,z!]),.006,5)
     g.path(alloy,[[s*.192,.333,.433],[s*.225,.573,.56],[s*.2,.713,.635],[s*.151,.87,.562]],.007,5)
     if(q){
       g.oval(smoked,vin(s,.33,.545),[.036,.034,.018],10)
       g.oval(bright(0xeaf6ff),vin(s,.33,.545),[.025,.025,.021],10)
       g.oval(chrome,vin(s,.791,.584),[.022,.025,.012],9)
       for(let i=0;i<3;i++)g.rod(alloy,[s*.024,.815+i*.029,.643-i*.024],[s*.079,.822+i*.029,.635-i*.024],.004)
     }
   }
 }
 // Windscreen, cowling, stem and two independently splayed stalks.
 if(rig)g=rig.control
 put(alloy,[[rig?.849:.927,.043,.044,0,.399],[1.024,.036,.037,0,.357]])
 put(coat,[[.955,.118,.081,0,.407],[.996,.183,.108,0,.406],[1.046,.167,.115,0,.395],[1.086,.105,.078,0,.368]],.638)
 if(variant){
   const shield=(q:number,t:number):Point=>[q*(.142+.04*Math.sin(t*pi)),.921+t*(.253-.029*q*q),.547-.154*t-.055*q*q]
   g.grid(glass,g.count(5,9,15),g.count(2,5,7),(u,v)=>shield(2*u-1,v))
   if(g.mid)g.path(dark,sample(12,t=>shield(t*2-1,1)),.005,5)
 }
 for(const s of [-1,1]){
   const knob:Point=[s*.359,1.009,.263]
   g.path(satin(0x5e6872),[[s*.091,1.004,.401],[s*.198,1.035,.355],knob],.019,6)
   g.rod(seal,[s*.228,1.03,.333],knob,.027,.023)
   g.rod(alloy,knob,[s*.374,1.009,.256],.023,.019)
   if(q)g.oval(dark,[s*.374,1.009,.256],[.009,.02,.02],8)
   g.path(dark,[[s*.178,1.042,.375],[s*.221,1.151,.377],[s*.306,1.219,.354]],.009,6)
   g.oval(dark,[s*.327,1.231,.343],[.083,.055,.029],g.count(7,10,14),.771)
   g.oval(lens(0x8295a6),[s*.329,1.232,.32],[.073,.044,.012],g.count(7,9,12),.782)
   if(g.mid){
     g.path(alloy,[[s*.214,1.023,.382],[s*.262,.993,.379],[s*.354,.983,.327]],.006,6)
     g.oval(chrome,[s*.354,.983,.327],[.012,.01,.012],7)
     g.oval(seal,[s*.21,1.031,.349],[.037,.043,.048],8,.66)
     g.rod(red,[s*.212,1.045,.308],[s*.221,1.046,.307],.009)
     if(q)for(let i=0;i<5;i++)g.torus(satin(0x393c42),'x',[s*(.254+.017*i),1.026-i*.003,.322-.009*i],.025,.002,10,4)
   }
 }
 if(g.mid){
   g.oval(seal,[0,1.053,.312],[.103,.056,.063],11,.68)
   g.oval(lens(0x718d9b),[0,1.081,.274],[.081,.034,.034],11,.68)
 }
 g=body
 // Rear lamp stack, plate mount, transmission cover and kick stand.
 put(red,[[-.915,.082,.032,0,.694],[-.891,.141,.051,0,.687],[-.842,.155,.041,0,.679]],.63,'z')
 g.rod(pulse,[-.079,.704,-.92],[.079,.704,-.92],.01)
 g.pad(dark,[0,.55,-.885],[.126,.198,.036],.25,8)
 for(const s of [-1,1]){
   g.rod(under,[s*.042,.593,-.882],[s*.157,.596,-.869],.012)
   g.oval(orange,[s*.161,.592,-.87],[.043,.023,.022],g.count(7,9,12))
   g.rod(satin(0x474c4f),[s*.102,.263,r],[s*.104,.58,-.569],.024,.018)
   if(q)g.path(satin(variant?0xb13428:0x889399),sample(52,t=>[s*.106+.032*Math.sin(tau*t*7),.297+.22*t,r+.026+.087*t+.032*Math.cos(tau*t*7)]),.006,5)
 }
 lateral(satin(0x454d52),.12,.296,-.472,.071,.105,.312)
 lateral(satin(0x687179),.148,.284,r,.052,.089,.089)
 g.rod(metal(0x928788),[-.112,.222,-.277],[-.156,.292,-.559],.029)
 g.rod(satin(0x363940),[-.156,.292,-.495],[-.171,.376,-.858],.065,.079)
 g.rod(chrome,[-.168,.372,-.84],[-.17,.38,-.872],.064,.059)
 g.oval(under,[-.17,.382,-.881],[.049,.047,.016],g.count(7,11,14))
 const stand:Point=rig?[.179,.212,-.426]:[.248,.012,-.21]
 g.rod(seal,[.107,.217,-.187],stand,.012,.012)
 g.pad(dark,[stand[0],stand[1]-.004,stand[2]],[.058,.014,.062],.22,8)
 if(g.mid){
   g.path(alloy,[[-.195,.27,-.486],[-.227,.306,-.622],[-.246,.37,-.81]],.031,7,.041)
   if(q)for(const z of [-.728,-.616,-.492,-.301])lateral(chrome,.165,.299,z,.014,.009,.009)
 }
 if(variant){
   // Rounded locking top box, with a hinge and an uninterrupted reflector band.
   put(alloy,[[.775,.137,.128,0,-.812],[.848,.148,.139,0,-.812]],.39)
   put(rubber(0x26292d),[[.825,.154,.109,0,-.795],[.849,.202,.169,0,-.795],[.986,.222,.182,0,-.795],
     [1.057,.211,.167,0,-.795],[1.092,.169,.143,0,-.793],[1.101,.142,.124,0,-.793]],.565)
   put(coat,[[.983,.222,.186,0,-.795],[.999,.222,.187,0,-.795],[1.008,.219,.184,0,-.795]],.55)
   g.path(red,sample(g.count(5,9,16),t=>[.211*Math.cos(t*pi),1.027+.018*Math.sin(pi*t),-.887-.094*Math.sin(pi*t)**.55]),.016,5)
   if(g.mid){
     g.pad(dark,[0,.987,-.981],[.07,.065,.012],.18,8)
     g.oval(chrome,[0,.982,-.992],[.009,.009,.006],7)
   }
 }
}

/** Retain the step, front shield, saddle rise, luggage box, mirror span and
 * both tyre contacts when a scooter recedes down the street. */
function distant(g:Loft,variant:number){
 wheel(g,0,-.677,.251,.124,0,true)
 wheel(g,0,.683,.266,.112,0,true)
 g.shell(dark,'z',[[-.824,.092,.073,0,.332],[-.342,.159,.102,0,.311],[.338,.169,.062,0,.247],[.473,.118,.085,0,.417]],6,.59)
 g.shell(coat,'z',[[-.883,.118,.057,0,.664],[-.59,.22,.164,0,.589],[-.17,.199,.184,0,.506],[.033,.145,.111,0,.389]],8)
 g.shell(rubber(variant?0x423b39:0x24272c),'z',[[-.855,.145,.045,0,.777],[-.58,.205,.068,0,.796],[-.208,.179,.071,0,.725],[.022,.109,.051,0,.685]],7)
 g.shell(coat,'y',[[.267,.172,.092,0,.34],[.562,.222,.147,0,.467],[.745,.209,.166,0,.514],[.943,.111,.071,0,.407]],8)
 g.shell(coat,'y',[[.932,.121,.079,0,.413],[1.031,.194,.108,0,.391],[1.089,.114,.079,0,.371]],6)
 g.shell(coat,'z',[[.421,.042,.041,0,.401],[.599,.087,.064,0,.529],[.823,.067,.049,0,.527],[.928,.039,.021,0,.441]],6)
 g.rod(alloy,[0,.252,.686],[0,.638,.543],.066,.071,5)
 g.rod(dark,[-.363,1.01,.281],[.363,1.01,.281],.023,.023,4)
 g.rod(red,[-.124,.71,-.891],[.124,.71,-.891],.044,.044,4)
 g.rod(seal,[0,.704,-.866],[0,.476,-.912],.046,.048,4)
 for(const s of [-1,1]){
   g.rod(dark,[s*.187,1.013,.362],[s*.334,1.233,.345],.01,.015,3)
   g.oval(seal,[s*.327,1.231,.343],[.085,.058,.039],5)
   g.rod(lens(0xa7c2d8),[s*.04,.731,.682],[s*.167,.769,.638],.048,.032,4)
 }
 if(variant){
   g.shell(dark,'y',[[.808,.134,.099,0,-.8],[.956,.222,.184,0,-.795],[1.092,.177,.149,0,-.795]],7,.56)
   g.rod(red,[-.192,.988,-.968],[.192,.988,-.968],.016,.017,4)
 }
}
