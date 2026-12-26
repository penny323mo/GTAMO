import {Face,localGrade as g} from './hang-kei-kit.ts'
import {block,clay,dampCourse,drain,fins,nameplate,rail,windows} from './school-detail.ts'

/** Quieter courtyard returns. The opaque shell follows the concavity, not an envelope over the pitch. */
export function court(f:Face,cap:number,door:boolean,outer=false){
  const bays=Math.round(f.length/7.6),span=f.length/bays
  const head=6.44,deck=22.94,step=(deck-head)/4
  for(let i=0;i<bays;i++){
    const a=i*span,b=(i+1)*span,x=a+1.037,y=b-.951
    const key=i+Math.floor(f.x)
    if(door&&i===1){
      const p=a+1.656,q=b-1.647
      clay(f,a,p,g,head);clay(f,q,b,g,head);clay(f,p,q,3.25,head)
      f.reveal(p,q,g,3.25,0,-1.318,0xcdac85)
      const c=(p+q)*.5,w=q-p
      nameplate(f,c,3.848,.002,w*.932,.586,'尹君樂運動場','',0xf0e8d3)
      const room=-4.617
      f.reveal(p,q,g+.395,3.25,-1.318,room,0xba9a74)
      f.plane('trim',p,q,g+.395,3.25,room,0x493d32)
      f.part('life',c,1.76,room+.081,w*.478,2.477,.042,0x574e39)
      for(let j=0;j<3;j++){
        const d=-1.83-j*1.037
        for(const side of [-1,1])f.part('stone',c+side*(w*.5-.197),1.835,d,.378,2.873,.214,0x857764)
        f.part('lantern',c,3.157,d,.789,.047,.16,0xffebc4)
      }
      for(const side of [-1,1]){
        const x=c+side*(w*.5-.162)
        f.part('pipe',x,1.211,-.685,.042,1.51,.042,0xabb1a2,46,0,-1.284)
        for(let j=0;j<3;j++)f.part('pipe',x,.692+j*.127,-.205-j*.44,.026,.893,.026,0xa2a399,38)
      }
      for(let j=0;j<4;j++){
        const p0=p+w*j/4,x=p0+w/8
        f.pane(x,1.817,-1.221,w/4-.019,2.611,0xb1b2a5)
        f.part('metal',p0,1.817,-1.213,.041,2.655,.073,0x8e8b7d)
        if(j===1||j===2)f.part('pipe',c+(j===1?-.151:.151),1.727,-1.104,.026,1.186,.026,0xb6aa88,36)
      }
      rail(f,p,q,3.122,-1.221,.068,.117,0xb1a996)
      rail(f,p,q,.536,-1.221,.062,.128,0x867c69)
      for(let j=0;j<5;j++)block(f,p,q,g,g+.079*(j+1),-j*.242,.33,0x9b9486)
      f.part('lantern',(p+q)/2,3.175,-.731,.85,.069,.195,0xf7dec0)
    }else{
      clay(f,a,b,g,head)
      fins(f,a+.87,a+2.176,1.847,2.962,.13,.172,.21)
      if(i%2===0){
        const x=b-1.744
        block(f,x-.644,x+.644,g,2.654,.074,.092,0x929590)
        rail(f,x-.644,x+.644,.19,.079,.074,.08,0x747570,45)
        for(const d of [-1,1])f.part('metal',x+d*.633,1.38,.092,.045,2.549,.078,0x66665f,42)
        f.part('pipe',x+.52,1.116,.144,.073,.113,.073,0x8b938d,34,0,Math.PI/2)
        f.part('pipe',x+.46,1.116,.201,.026,.145,.026,0xbcc0b3,34,Math.PI/2)
        fins(f,x-.641,x+.635,2.693,3.194,.144,.125,.214)
      }
    }
    const breakPoint=(x+y)/2+(key%3-1)*.54
    if(key%4===0)fins(f,x,y,4.471,5.724,.171,.181,.244)
    else{
      fins(f,x,breakPoint-.212,4.471,5.724,.171,.181,.244)
      fins(f,breakPoint+.217,y,4.471,5.724,.171,.181,.244)
    }
    if(key%3===2){
      const e=b-.689
      block(f,e-.415,e+.415,3.321,4.07,.396,.448,0xb8afa1)
      fins(f,e-.441,e+.441,3.289,4.102,.561,.128,.099)
      for(const x0 of [e-.412,e+.412])f.part('metal',x0,3.661,.269,.056,.811,.53,0xa99e8b,38)
      f.part('pipe',e-.477,4.824,.061,.039,2.425,.039,0x9b9a95,39)
    }
    block(f,a,b,6.207,head,.996,1.124,0xe8e4d6)
    block(f,a+span*.52,a+span*.52+.229,5.968,head,.963,1.162,0xece8db)
    block(f,a,a+.389,5.904,head+.174,.846,1.149,0xe6e5d9)
    f.wash(a,b,5.27,head,.012,'shadow')
    dampCourse(f,a,b)
    for(let j=0;j<4;j++){
      const floor=head+j*step,l=floor+.916,h=floor+3.286
      clay(f,a,x,floor,floor+step);clay(f,y,b,floor,floor+step)
      clay(f,x,y,floor,l);clay(f,x,y,h,floor+step)
      f.reveal(x,y,l,h,0,-.316,0xad714e)
      windows(f,x+.042,y-.042,l+.037,h-.046,-.244,6,key*3+j,'back')
      block(f,x-.084,y+.084,l-.069,l+.048,.112,.407,0xb47655)
      if(!outer&&(i+j)%3!==0){
        rail(f,x-.081,y+.081,h-.146,.239,.064,.65,0xbec0b6)
        for(const u of [x,y])f.part('metal',u,h-.201,.143,.061,.137,.537,0x807d77,42)
      }
    }
    clay(f,a,b,deck,cap)
    if(i%3===0)drain(f,a+.217,g,cap-.183,.113)
    rail(f,a,b,deck,.011,.027,.028,0x894927)
    f.obstacle((a+b)/2,-1.21,b-a,2.42)
  }
}

/** Two solid inland strips cover the inside without filling either ambulatory or outdoor ground. */
export function interiors(f:Face,bend:number,back:number){
  // 3 m from the front boundary, leaving space for the cut-away public entrances.
  const minX=11.46,maxX=124.68,top=9.174,mid=bend-.22
  const owner=f.owner
  for(const [a,b,p,q] of [[minX,maxX,top,mid],[73.122,maxX,mid-.03,back-.182]]){
    owner.colliders.push({x:(a+b)*.5,z:(p+q)*.5,yaw:0,width:b-a,depth:q-p,base:0,height:6.44})
  }
}
