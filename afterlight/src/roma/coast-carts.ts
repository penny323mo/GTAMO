import type {Forms,XYZ} from './coast-kit.ts'
import type {Point} from '../world/types.ts'

// IAM 003/DGF/2024, §2.1.1 gives the two themes. Pitches, colours, silhouettes
// and orientation are original estimates. See design/roma-cabo-da-estrela.md.
const x=223.7,lizard=311,bus=326
const jade=0x138577,lime=0xa3ce5e,teal=0x12564c,coral=0xdc4933,red=0xa52f28
const orangeGlass=0xf59f39,cream=0xffe7b8,brass=0xe7ae57,ink=0x17272d,glass=0x294653,tyre=0x25292c

/** Rounded plan with a flat counter face, in the existing stone batch. */
function deck(b:Forms,z:number,y:number,top:number,w:number,d:number,r:number,c:number){
  const p:Point[]=[]
  for(let k=0;k<4;k++){
    const cx=x+(k===0||k===3?w-r:r-w),cz=z+(k<2?d-r:r-d)
    for(let j=0;j<=2;j++){
      const a=(k+j/2)*Math.PI/2
      p.push([cx+r*Math.cos(a),cz+r*Math.sin(a)])
    }
  }
  b.slab(p,y,top,c)
}

// Painted trim has no back or sides. Keep the structure, roof, lamps and sills volumetric.
function onSide(b:Forms,d:number,offset:number,y:number,z:number,h:number,length:number,c:number){
  const a=x+d*offset,w=length/2
  b.quad([a,y-h/2,z-w],[a,y-h/2,z+w],[a,y+h/2,z+w],[a,y+h/2,z-w],c)
}
function onEnd(b:Forms,z:number,y:number,w:number,h:number,c:number){
  b.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],c)
}

// Raised enamel faces use a bevel and a closed front. No hidden spheres inside the tyre.
function boss(b:Forms,d:number,z:number,y:number,h:number,w:number,back:number,front:number,
  n:number,paint:number,centre=paint){
  const edge=(u:number,v:number):XYZ=>{
    const a=u*2*Math.PI,r=1-v*.54
    return [x+d*(back+(front-back)*v),y+r*h*Math.sin(a),z+r*w*Math.cos(a)]
  }
  b.patch(n,1,edge,paint,'stone',true)
  const start=edge(0,1)
  for(let j=1;j<n-1;j+=2)b.quad(start,edge(j/n,1),edge((j+1)/n,1),edge((j+2)/n,1),centre)
}

const sidewall=[.39,.39,.325,.194],offset=[1.08,1.31,1.355,1.369]
function underframe(b:Forms,z:number){
  b.box(x,.39,z,2.22,.24,5.35,ink)
  for(const d of [-1,1])for(const a of [-1,1]){
    const axle=z+a*1.73
    b.patch(12,3,(u,v)=>{
      const j=Math.round(3*v),angle=u*2*Math.PI,r=sidewall[j]
      return [x+d*offset[j],.421+r*Math.sin(angle),axle+r*Math.cos(angle)]
    },tyre,'stone',true)
    boss(b,d,axle,.421,.194,.194,1.369,1.415,12,cream,ink)
  }
}

// Both stalls have a recessed hatch, timber counter and small enamel canisters.
function hatch(b:Forms,z:number,d:number,w:number,c:number){
  b.box(x+d*1.23,1.75,z,.082,1.12,w,ink)
  b.box(x+d*1.45,1.174,z,.66,.11,w+.21,0xa45c33)
  b.box(x+d*1.45,1.236,z,.68,.033,w+.24,cream)
  b.box(x+d*1.45,2.295,z,.69,.078,w+.24,c)
  b.box(x+d*1.75,2.214,z,.053,.093,w+.23,brass)
  b.box(x+d*1.745,2.15,z,.052,.042,w-.14,0xffcb72,'lamp')
  for(const s of [-1,1]){
    const end=z+s*w/2
    b.box(x+d*1.311,1.72,end,.115,1.14,.068,c)
    b.rod([x+d*1.305,1.92,end],[x+d*1.704,2.252,end],.018,brass,'stone',5)
  }
  for(let j=0;j<4;j++){
    const zz=z-.7+j*.243,h=1.464+.061*(j%2)
    b.rod([x+d*1.43,1.246,zz],[x+d*1.43,h,zz],.086,[jade,cream,coral,brass][j],'stone',8,.104)
    b.disc(x+d*1.43,zz,h,.105,cream,'stone',8)
  }
  b.box(x+d*1.305,1.789,z+.77,.05,.77,.55,0x674635)
  for(let j=0;j<4;j++)onSide(b,d,1.337,1.99-j*.118,z+.77,.025,.39-j*.043,cream)
}

function chameleon(b:Forms){
  const z=lizard
  underframe(b,z)
  deck(b,z,.474,1.087,1.238,2.725,.36,jade)
  deck(b,z,1.087,1.174,1.262,2.752,.38,lime)
  deck(b,z+.157,1.174,2.33,1.19,2.502,.33,teal)
  // The ridge tapers toward the tail, leaving a broad brow at the head.
  b.patch(16,8,(u,v)=>{
    const a=u*2*Math.PI,r=Math.sin(Math.PI*(.1+v*.9))**.48
    return [x+Math.cos(a)*1.34*r,2.391-.133*v+Math.sin(a)*.638*r,z-2.34+v*4.95]
  },jade,'stone',true)
  b.oval(x,2.652,z-1.84,1.33,.573,.968,lime,'stone',16,8)
  b.oval(x,2.274,z-2.116,1.16,.288,.704,0xf0ce63,'stone',12,5)
  for(let j=0;j<7;j++){
    const zz=z-1.09+j*.484,h=3.31-j*.069
    b.rod([x,h-.48,zz],[x,h,zz+.12],.216,j%2?0xf4933e:brass,'stone',7,.013)
  }
  for(const d of [-1,1]){
    hatch(b,z-.16,d,2.76,jade)
    // A projecting eye on either side reads from both the promenade and the lawn.
    b.oval(x+d*.952,2.993,z-1.939,.429,.45,.47,jade,'stone',12,7)
    b.oval(x+d*1.18,3.043,z-2.103,.261,.297,.36,cream,'stone',12,6)
    b.oval(x+d*1.35,3.07,z-2.247,.123,.195,.186,ink,'stone',10,5)
    b.oval(x+d*1.444,3.15,z-2.289,.035,.052,.052,0xffffff,'stone',6,3)
    // A continuous tubular spiral, with a diminishing section towards its tip.
    b.patch(6,27,(u,v)=>{
      const a=v*2.61*Math.PI-.58,r=.674-.598*v,t=u*2*Math.PI,s=v===1?.006:.11-.055*v
      return [x+d*((v===0?1.16:1.318)+s*Math.sin(t)),1.752+(r+s*Math.cos(t))*Math.cos(a),
        z+1.951+(r+s*Math.cos(t))*Math.sin(a)]
    },lime,'stone',true)
    for(let j=0;j<5;j++)boss(b,d,z-.89+j*.446,.883,.095,.132,1.235,1.28,6,j%2?lime:cream)
  }
  b.solid(x,z,3.6,5.68,3.45)
}

function doubleDecker(b:Forms){
  const z=bus
  underframe(b,z)
  deck(b,z,.481,1.115,1.252,2.735,.283,red)
  deck(b,z,1.115,1.197,1.269,2.75,.284,cream)
  deck(b,z,1.197,2.337,1.19,2.691,.316,glass)
  deck(b,z,2.337,2.716,1.255,2.747,.3,coral)
  deck(b,z,2.716,2.776,1.268,2.751,.298,cream)
  deck(b,z,2.776,3.854,1.211,2.694,.307,glass)
  deck(b,z,3.854,4.033,1.258,2.745,.315,coral)
  deck(b,z,4.033,4.151,1.178,2.665,.35,cream)
  for(const d of [-1,1]){
    const end=z+d*2.706
    for(const [y,h] of [[1.77,1.121],[3.312,1.067]]){
      onEnd(b,end,y,.07,h,red)
      onEnd(b,end+d*.006,y+h*.34,1.97,.049,ink)
      for(const side of [-1,1]){
        b.box(x+side*.971,y,z+d*2.665,.101,h,.076,coral)
        b.box(x+side*1.19,y,z+d*2.382,.101,h,.101,coral)
      }
    }
    b.box(x,2.513,z+d*2.757,1.61,.266,.042,ink)
    b.box(x,2.513,z+d*2.782,1.25,.048,.02,0xffb15e,'lamp')
    b.box(x,.562,z+d*2.759,2.139,.153,.125,ink)
    for(let i=0;i<4;i++)onEnd(b,z+d*2.744,.729+.069*i,1.06,.034,ink)
    for(const s of [-1,1]){
      b.oval(x+s*.841,.874,z+d*2.751,.167,.14,.074,d<0?cream:coral,'lamp',9,4)
      b.box(x+s*1.075,.909,z+d*2.69,.14,.081,.062,orangeGlass,'lamp')
    }
    for(let j=0;j<=5;j++){
      const zz=z-2.315+j*.926
      b.box(x+d*1.218,3.317,zz,.071,1.082,.073,coral)
      if(j<5){
        onSide(b,d,1.222,3.612,zz+.463,.049,.86,ink)
        onSide(b,d,1.222,2.873,zz+.463,.078,.79,0x3e6470)
      }
    }
    hatch(b,z+.376,d,3.148,red)
    b.box(x+d*1.228,1.491,z-1.815,.091,1.64,1.018,coral)
    for(const s of [-1,1]){
      onSide(b,d,1.285,1.723,z-1.815+s*.211,1.004,.366,ink)
      onSide(b,d,1.293,1.203,z-1.815+s*.211,.04,.366,brass)
    }
    onSide(b,d,1.275,.927,z-.012,.052,2.45,brass)
  }
  b.solid(x,z,3.6,5.68,4.15)
}

export function themedCarts(b:Forms){
  chameleon(b)
  doubleDecker(b)
}

// Kept inside the existing single-material shoreline proxy. No second set of solids.
export function cartOutlines(b:Forms){
  b.box(x,1.348,lizard,2.48,2.15,5.4,jade)
  b.patch(6,2,(u,v)=>{
    const a=2*Math.PI*u,r=v===1?.033:1-v*.3
    return [x+1.31*r*Math.cos(a),2.325+1.11*v,lizard-v*1.51+2.724*r*Math.sin(a)]
  },lime,'stone',true)
  b.box(x,2.209,bus,2.51,3.882,5.49,coral)
  for(const d of [-1,1]){
    onSide(b,d,1.26,3.304,bus,1.09,5.08,glass)
    onSide(b,d,1.26,1.738,bus,1.077,5.08,ink)
  }
}
