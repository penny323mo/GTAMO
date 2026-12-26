import {
  Color,DoubleSide,FrontSide,Matrix4,Mesh,MeshStandardMaterial,Vector3,
} from 'three'
import {Form,tau,type V} from '../roma/furnish-form.ts'
import {enamelTexture,enamelUV,hardware} from '../roma/furnish-hardware.ts'

export type ThrowKind='bin'|'crate'|'can'
const rubber=0x222b2a,steel=0x94a4a0,edge=0x859657
const cream=0xeadab1,teal=0x1e635f,red=0xbb482c,yellow=0xeea63f
function wheelie(){
  // Retain the silhouette of the original street fixture, including its two
  // wheels, axle, moulded lip, trailing handle and reinforcing ribs.
  const f=new Form(),frame=hardware('bin'),unit=new Matrix4(),white=new Color(0xffffff)
  for(const g of [frame.body,frame.detail]){
    f.place(g,unit,white);g.dispose()
  }
  const green=0x394f30
  f.pipe([-.228,.096,-.209],[.228,.096,-.209],.024,.024,steel,12)
  for(const side of [-1,1]){
    const x=side*.273
    for(const [r,colour] of [[.068,0x354038],[.049,steel],[.023,0x576156]] as const){
      const h=(.069-r)*.067
      f.pipe([x-side*.011,.097,-.209],[x+side*h,.097,-.209],r,r,colour,16)
    }
    for(let j=0;j<10;j++){
      const a=j*tau/10
      f.pipe([x-side*.006,.097+.054*Math.cos(a),-.209+.054*Math.sin(a)],
        [x+side*.002,.097+.054*Math.cos(a),-.209+.054*Math.sin(a)],.006,.006,rubber,5)
    }
    for(let k=0;k<3;k++){
      const z=-.161+.167*k
      f.line([[side*.216,.135,z],[side*.242,.394,z],[side*.273,.834,z]],.009,green,7)
    }
    f.block(side*.278,.814,.016,.014,.11,.21,0x38592e)
    f.block(side*.285,.825,.016,.014,.035,.135,0x1b351c)
    f.block(side*.287,.857,.016,.023,.024,.182,edge)
    f.pipe([side*.214,.942,-.37],[side*.242,.942,-.37],.023,.023,steel,10)
    f.block(side*.19,.646,.267,.022,.103,.011,cream)
    f.block(side*.19,.661,.274,.019,.037,.007,0xc96a38)
    f.block(side*.141,.313,-.242,.014,.258,.039,green)
  }
  // Moulded nose and an original sprouting-leaf badge. Raised geometry only.
  f.casting(0,.271,[[.584,.176,.014,.006],[.595,.189,.016,.006],[.698,.187,.016,.006],[.708,.17,.013,.006]],green)
  f.line([[-.052,.609,.28],[-.014,.627,.282],[.013,.677,.282],[.045,.686,.282]],.006,edge,6)
  f.line([[-.014,.627,.282],[-.034,.658,.282],[-.056,.661,.282]],.006,edge,6)
  f.line([[-.034,.658,.282],[-.032,.679,.282],[-.056,.661,.282]],.005,edge,6)
  f.line([[.013,.677,.282],[.035,.661,.282],[.045,.686,.282]],.005,edge,6)
  // Rounded pivots, rubber grip, manufacturer ribs and registration tab.
  f.pipe([-.114,.94,-.371],[.114,.94,-.371],.023,.023,rubber,12)
  for(let i=0;i<9;i++){
    const x=-.099+.024*i
    f.pipe([x,.94,-.371],[x+.004,.94,-.371],.024,.024,0x3b463c,9,false)
  }
  for(const side of [-1,1]){
    f.pipe([side*.146,.939,-.349],[side*.196,.939,-.349],.034,.034,0x364a28,10)
    f.pipe([side*.196,.939,-.349],[side*.2,.939,-.349],.022,.022,steel,8)
    f.line([[side*.21,.156,.194],[side*.182,.216,.233],[side*.184,.541,.255]],.008,0x4b6b35,5)
    f.line([[side*.164,.208,-.225],[side*.166,.794,-.274],[side*.168,.868,-.308]],.01,0x3d6634,6)
  }
  f.block(.096,.781,-.275,.102,.049,.008,0xa0ac80)
  for(let i=0;i<11;i++)f.block(.055+i*.008,.781,-.28,i%3?.003:.006,i%4?.022:.031,.003,green)
  f.block(0,.051,-.04,.107,.025,.273,rubber)
  for(let i=0;i<4;i++)f.block(0,.072,.05-i*.031,.104,.019,.009,0x464f48)
  return f
}
function crate(){
  const f=new Form(),a=0x973923,b=0xce5932,c=0xdf7841
  // Vented delivery carrier with open floor slots and a through grip on
  // both narrow walls. No solids behind the holes.
  for(let i=0;i<11;i++)f.block(-.263+i*.0526,.015,0,.043,.026,.365,a)
  for(const side of [-1,1]){
    const x=side*.284,z=side*.187
    for(const h of [.022,.21,.292]){
      const lip=h===.292
      f.block(0,h,z,lip?.615:.59,lip?.027:.035,lip?.037:.025,lip?c:a)
      f.block(x,h,0,lip?.046:.034,lip?.027:.035,.373,lip?c:a)
    }
    for(const sx of [-1,1]){
      f.casting(sx*.28,z,[[.008,.042,.04,.009],[.03,.047,.043,.008],[.29,.047,.043,.007]],b)
      f.block(x,.252,sx*.139,.029,.054,.09,b)
    }
    for(let i=0;i<12;i++){
      const u=-.252+i*.0458
      f.block(u,.115,z,.014,.174,.021,b)
    }
    for(let i=0;i<7;i++)f.block(x,.117,-.142+i*.0473,.019,.169,.014,b)
    f.block(0,.25,z,.55,.072,.023,b)
    f.block(0,.25,z+side*.013,.175,.05,.006,cream)
    for(let i=0;i<5;i++)f.block(-.064+i*.032,.249,z+side*.017,.013,.019,.003,i%2?red:teal)
    for(const h of [.083,.155]){
      f.block(0,h,z,.562,.012,.025,a)
      f.block(x,h,0,.022,.012,.368,a)
    }
    f.line([[x,.257,-.09],[x,.268,-.079],[x,.268,.079],[x,.257,.09]],.007,0xf19a65,7)
    for(const h of [.031,.296])f.pipe([-.286,h,z+side*.019],[.286,h,z+side*.019],.0045,.0045,0xc45735,6)
    for(const j of [-1,1]){
      f.pipe([j*.268,.269,z+side*.013],[j*.268,.269,z+side*.022],.009,.008,a,10)
      f.block(j*.258,.048,z+side*.012,.041,.046,.01,0x99402b)
    }
    f.block(x,.22,0,.043,.021,.192,c)
    f.block(x,.273,0,.043,.014,.192,c)
  }
  return f
}
function drink(){
  const f=new Form(),n=48
  f.column(0,0,[[.001,.032],[.004,.033],[.008,.036],[.014,.038],[.154,.038],[.164,.033],[.169,.032]],teal,n)
  f.column(0,0,[[0,.029],[.003,.033],[.006,.033]],steel,n)
  f.column(0,0,[[.164,.032],[.167,.034],[.172,.034],[.173,.032]],0xccd0c5,n)
  f.column(0,0,[[.173,.029],[.174,.029]],0x99a7a4,n)
  f.column(0,-.011,[[.174,.012],[.175,.012]],rubber,18)
  f.pipe([-.004,.175,.003],[.004,.175,.003],.002,.002,cream,8)
  const tab:V[]=[]
  for(let i=0;i<=12;i++)tab.push([.008*Math.cos(i*tau/12),.176,.011+.012*Math.sin(i*tau/12)])
  f.line(tab,.00175,0xd6d6cb,6)
  // Two enamel swells and a gold sun on the aluminium, all drawn here.
  for(let i=0;i<n;i++){
    const a=tau*i/n,b=tau*(i+1)/n
    for(let k=0;k<3;k++){
      const at=(t:number,l:number):V=>[.03834*Math.sin(t),.044+k*.015+l+.013*Math.sin(t*2+k*.24),.03834*Math.cos(t)]
      f.quad(at(a,0),at(b,0),at(b,.011),at(a,.011),[cream,red,yellow][k])
    }
  }
  // Conform both arcs of ink to the cylinder instead of sticking a disk
  // through its side. The interrupted lower edge echoes the coloured waves.
  for(const centre of [0,Math.PI]){
    const point=(a:number,h:number):V=>[.03842*Math.sin(a+centre),h,.03842*Math.cos(a+centre)]
    const bottom=(x:number)=>Math.sqrt(1-x*x)*.0176
    for(let i=0;i<20;i++){
      const a=(i/10-1)*.999,b=((i+1)/10-1)*.999,lo=bottom(a),hi=bottom(b)
      const line=(u:number,v:number)=>point(u*.469,.117+v)
      f.quad(line(a,0),line(b,0),line(b,hi),line(a,lo),yellow)
      for(let j=0;j<3;j++){
        const t=-j/3-.038,l=t-.259
        f.quad(line(a,l*lo),line(b,l*hi),line(b,t*hi),line(a,t*lo),[yellow,0xe2762e,red][j])
      }
    }
    for(let i=-2;i<=2;i++){
      const a=i*.183,l=Math.cos(i*.431)*.0038
      f.quad(point(a-.025,.145-l),point(a+.025,.145-l),point(a+.025,.145+l),point(a-.025,.145+l),cream)
    }
  }
  const rim:V[]=[]
  for(let i=0;i<=36;i++)rim.push([.03291*Math.cos(i*tau/36),.173,.03291*Math.sin(i*tau/36)])
  f.line(rim,.00096,0xe1ded1,6)
  f.column(0,.002,[[.174,.0038],[.177,.0036]],0x868f8d,10)
  return f
}
export function propModels(){
  const map=enamelTexture()
  const specs={
    bin:{f:wheelie(),mass:8.9,label:'有轆垃圾桶',roughness:.51,metalness:.07},
    crate:{f:crate(),mass:1.72,label:'膠筐',roughness:.48,metalness:.075},
    can:{f:drink(),mass:.34,label:'汽水罐',roughness:.275,metalness:.59},
  }
  function build(kind:ThrowKind){
    const {f,mass,label,roughness,metalness}=specs[kind],g=f.geometry()
    const center=g.boundingBox!.getCenter(new Vector3())
    const half=g.boundingBox!.getSize(new Vector3()).multiplyScalar(.5)
    g.translate(-center.x,-center.y,-center.z)
    enamelUV(g)
    const coat=new MeshStandardMaterial({vertexColors:true,roughness,metalness,bumpMap:map,roughnessMap:map,
      bumpScale:kind==='can'?.00021:.0017,side:kind==='can'?DoubleSide:FrontSide})
    coat.name='throwable:'+kind
    return {mass,label,half,g,coat}
  }
  const models={bin:build('bin'),can:build('can'),crate:build('crate')}
  return {
    create(kind:ThrowKind,id:string,size:number){
      const {g,coat,half,mass,label}=models[kind]
      const mesh=new Mesh(g,coat)
      mesh.name=id;mesh.receiveShadow=true;mesh.castShadow=true;mesh.scale.setScalar(size)
      return {mesh,half:half.clone().multiplyScalar(size),mass,label}
    },
    dispose(){
      for(const {g,coat} of Object.values(models)){g.dispose();coat.dispose()}
      map.dispose()
    },
  }
}
