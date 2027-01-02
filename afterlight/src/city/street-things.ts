import {atOnce} from '../render/steps.ts'
import {dishIndex,drawGoods} from './cart-goods.ts'
import {BoxGeometry,Color,CylinderGeometry,DodecahedronGeometry,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Quaternion,Vector3} from 'three'
import {bushForm,bushMaterial,leafy} from './bush.ts'

/** Everyday fittings along the kerb. Sizes are metres: u along the kerb, v out
 * of the road, h the height that stops a walker. */
export const things={
  hedge:{u:2.3,v:.72,h:.95},rail:{u:2.36,v:.1,h:1.06},quay:{u:2.4,v:.3,h:1.12},bollard:{u:.2,v:.2,h:.86},
  bin:{u:.62,v:.5,h:1.14},mail:{u:.52,v:.44,h:1.42},cabinet:{u:1.24,v:.42,h:1.38},
  hydrant:{u:.36,v:.36,h:.84},meter:{u:.2,v:.2,h:1.45},sign:{u:.16,v:.16,h:2.6},
  // What back walls collect.
  bins:{u:1.36,v:.66,h:1.08},crates:{u:1.5,v:.56,h:.95},gas:{u:1.2,v:.38,h:1.28},units:{u:1.9,v:.46,h:1.36},
  // Seats, trees and trade on the squares.
  bench:{u:1.8,v:.62,h:.86},planter:{u:2.6,v:2.6,h:.62},stall:{u:2.3,v:1.5,h:2.35},
  // What shops put out in front of their own wall.
  cartons:{u:1.3,v:.62,h:1.2},easel:{u:.62,v:.56,h:1.06},table:{u:1.36,v:.62,h:.98},stools:{u:1.5,v:.66,h:.78},pots:{u:1.4,v:.6,h:.9},
} as const
export type ThingKind=keyof typeof things
export type Thing={kind:ThingKind;x:number;z:number;yaw:number;seed:number}

const leaves=[0x3f6d36,0x4e7d3c,0x5d8a45,0x37602f],blooms=[0xd9527a,0xe8b23a,0xf0eee4,0xc8413a]
export interface Pen{
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number):void
  pole(x:number,y:number,z:number,r:number,h:number,color:number):void
  leaf(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number):void
}
/** Draws one fitting. Yaw follows the road, so +u runs along the kerb and +v
 * points back to the buildings. */
export function drawThing(p:Pen,t:Thing){
  const c=Math.cos(t.yaw),s=Math.sin(t.yaw),n=t.seed>>>0,r=(k:number)=>((Math.imul(n+k*7919,0x45d9f3b)>>>8)%1000)/1000
  const X=(u:number,v:number)=>t.x+u*c+v*s,Z=(u:number,v:number)=>t.z-u*s+v*c
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,color:number)=>p.box(X(u,v),y,Z(u,v),w,h,d,color,t.yaw)
  const pole=(u:number,y:number,v:number,radius:number,h:number,color:number)=>p.pole(X(u,v),y,Z(u,v),radius,h,color)
  const g=.0
  switch(t.kind){
    case 'hedge':{
      // Granite trough, clipped hedge and a few flowers.
      const stone=[0xa59d92,0x8d8780,0xb3a48f][n%3]!
      box(0,g+.24,0,2.3,.48,.72,stone);box(0,g+.5,0,2.36,.07,.78,0xc3bbae);box(0,g+.05,0,2.34,.1,.76,0x6d6862)
      box(0,g+.66,0,2.06,.3,.4,0x26401f)
      // Clipped, not solid: overlapping sprays cover the core on every side.
      for(let i=0;i<16;i++){const u=-.98+(i%8)*.28+(r(i)-.5)*.07,v=(i<8?-.16:.16)+(r(i+30)-.5)*.05;p.leaf(X(u,v),g+.72+r(i+9)*.05,Z(u,v),.23+r(i+4)*.04,.21+r(i+3)*.05,.22+r(i+6)*.03,leaves[(n+i*7)%4]!,i*1.3)}
      if(n%2)for(let i=0;i<7;i++)p.leaf(X(-.95+i*.31,-.33+r(i)*.1),g+.8+r(i+5)*.15,Z(-.95+i*.31,-.33+r(i)*.1),.055,.055,.055,blooms[(n>>>2)%4]!,i)
      break
    }
    case 'rail':{
      const green=0x2f6b50
      for(const u of [-1.16,0,1.16])box(u,g+.53,0,.06,1.06,.06,green)
      box(0,g+1.04,0,2.36,.05,.07,green);box(0,g+.16,0,2.36,.04,.04,green)
      for(let i=0;i<14;i++)if(i!==0)box(-1.16+i*.166,g+.6,0,.018,.84,.018,0x37775a)
      break
    }
    case 'quay':{
      // Granite curb at the water's edge, painted posts and three rails.
      const steel=0x8f9ca0
      box(0,g+.09,0,2.42,.18,.3,0xaaa399);box(0,g+.185,0,2.42,.02,.24,0xc0b9ad)
      for(const u of [-1.14,.06]){box(u,g+.65,0,.07,.94,.09,0x55656b);box(u,g+1.13,0,.1,.03,.12,0x3f4c51)}
      box(0,g+1.07,0,2.42,.055,.075,steel);for(const y of [.42,.63,.84])box(0,g+y,0,2.42,.028,.028,steel)
      break
    }
    case 'bollard':
      pole(0,g+.4,0,.085,.8,0x2f3b3d);pole(0,g+.62,0,.09,.16,0xe9e4d4);pole(0,g+.83,0,.1,.07,0x2f3b3d);pole(0,g+.04,0,.12,.08,0x4b5253)
      break
    case 'bin':
      box(0,g+.5,0,.6,.92,.46,[0x2f7a4b,0x47555c,0x2c6f8f][n%3]!);box(0,g+1.03,0,.66,.12,.52,0x263034);box(0,g+.84,-.235,.36,.13,.02,0x15191b)
      box(0,g+1.1,0,.56,.04,.42,0x303b40);box(0,g+1.125,0,.2,.02,.14,0x6f787a);box(0,g+.12,0,.62,.08,.48,0x2a3033);for(const u of [-.285,.285])box(u,g+.5,-.215,.04,.86,.04,0x2a3033);box(0,g+.755,-.24,.42,.025,.03,0x8b9396)
      box(0,g+.52,-.235,.26,.26,.012,0xe7ebe4);for(const u of [-.24,.24])box(u,g+.03,0,.06,.06,.36,0x22282a)
      break
    case 'mail':
      box(0,g+.72,0,.5,1.16,.42,0xb7241f);box(0,g+1.34,0,.56,.09,.48,0x8f1915);box(0,g+1.1,-.215,.32,.05,.02,0x17100f)
      box(0,g+.86,-.215,.28,.2,.012,0xf2ead2);box(0,g+.07,0,.4,.14,.34,0x34302e)
      break
    case 'cabinet':
      box(0,g+.74,0,1.2,1.24,.38,[0x8f9b8d,0x9aa0a2,0xa59f8d][n%3]!);box(0,g+1.38,0,1.28,.05,.46,0x6e7571);box(0,g+.06,0,1.24,.12,.42,0x77726a)
      box(0,g+.74,-.195,.02,1.14,.012,0x555c58);for(const u of [-.3,.3])for(let i=0;i<3;i++)box(u,g+1.1+i*.05,-.195,.34,.018,.012,0x555c58)
      if(n%2)box(.3,g+.7,-.197,.26,.36,.008,[0xf0e8cf,0xe9b7c4,0xf0cf3e][(n>>>3)%3]!);box(-.08,g+.8,-.2,.03,.14,.02,0x3d4240)
      break
    case 'hydrant':
      // A cast barrel on a bolted foot, a stepped dome with its nut, and capped outlets that grow out of it.
      pole(0,g+.025,0,.165,.05,0x6f1a15);pole(0,g+.07,0,.125,.05,0x8f231b);pole(0,g+.34,0,.1,.56,0xb52c24)
      pole(0,g+.41,0,.112,.03,0x9c251d);pole(0,g+.63,0,.135,.045,0x8f231b);pole(0,g+.675,0,.112,.05,0xb52c24);pole(0,g+.715,0,.08,.04,0xb52c24);pole(0,g+.755,0,.035,.06,0xc3a04a)
      box(0,g+.52,0,.3,.12,.12,0xa3281f);box(0,g+.52,0,.33,.085,.085,0xc3a04a);box(0,g+.5,.1,.15,.15,.08,0xa3281f);box(0,g+.5,.145,.11,.11,.03,0xc3a04a);break
    case 'meter':
      pole(0,g+.55,0,.03,1.1,0x6b7276);box(0,g+1.25,0,.18,.34,.13,0x3b5f79);box(0,g+1.31,-.068,.12,.09,.01,0xc6d3c9);break
    case 'bins':
      for(const [i,u] of [-.35,.35].entries()){
        const color=[0x2d6a43,0x3e4a4f,0x2f5f86,0x6b6f45][(n>>>i*2)%4]!,lean=(r(i)-.5)*.08
        const k=(q:number)=>((color>>16&255)*q<<16)|((color>>8&255)*q<<8)|((color&255)*q|0),deep=k(.72)
        // A tapered tub, ribbed in front, with grime where it is kicked and dragged.
        box(u,g+.15,lean+.01,.44,.12,.46,0x23292a);box(u,g+.34,lean,.49,.28,.5,deep);box(u,g+.6,lean,.53,.26,.54,color);box(u,g+.8,lean,.56,.16,.57,color)
        for(const e of [-.15,0,.15])box(u+e,g+.55,lean-.272,.035,.5,.02,deep)
        box(u,g+.885,lean,.61,.045,.63,deep)
        // The lid slopes to the front in steps; a raised panel, a lip to lift it by, and a hinge bar.
        box(u,g+.925,lean-.01,.6,.04,.62,color);box(u,g+.95,lean+.07,.56,.035,.44,color);box(u,g+.972,lean+.12,.47,.022,.28,k(.86));box(u,g+.975,lean+.09,.3,.02,.05,deep)
        box(u,g+.905,lean-.335,.26,.035,.05,deep);box(u,g+.955,lean+.315,.5,.035,.035,0x22292a);for(const e of [-.22,.22])box(u+e,g+.93,lean+.3,.04,.08,.07,0x22292a)
        box(u+.02,g+.68,lean-.285,.2,.15,.008,0xdfe3d8);box(u+.02,g+.7,lean-.29,.1,.07,.006,0x2d6a43)
        for(const e of [-.25,.25]){box(u+e,g+.1,lean+.22,.05,.2,.13,0x15181a);box(u+e,g+.1,lean+.22,.05,.13,.2,0x15181a);box(u+e*1.11,g+.1,lean+.22,.012,.07,.07,0x8b9092)}
      }
      if(n%3===0){p.leaf(X(.35,-.02),g+1.09,Z(.35,-.02),.24,.15,.2,0x23262a,1);p.leaf(X(-.62,-.2),g+.17,Z(-.62,-.2),.2,.19,.19,0x2c2f35,2)}
      break
    case 'crates':
      for(let i=0;i<3;i++){
        const u=-.48+i*.49,foam=(n>>>i*3)%3>0,high=1+((n>>>i*2+4)%3)
        for(let k=0;k<high;k++){
          const y=g+.14+k*.285,skew=(r(i*4+k)-.5)*.07
          if(foam){box(u+skew,y,skew,.44,.24,.4,0xe9e9e1);box(u+skew,y+.13,skew,.46,.035,.42,0xd9dad2)}
          else{const c=[0x2f63a0,0xb4392c,0xd39a2b][(n>>>i)%3]!;box(u+skew,y,skew,.42,.03,.38,c);for(const e of [-.2,.2])box(u+skew,y+.07,skew+e*.92,.44,.15,.025,c);for(const e of [-.21,.21])box(u+skew+e,y+.07,skew,.025,.15,.38,c)}
        }
      }
      break
    case 'gas':
      for(let i=0;i<4;i++){const u=-.42+i*.28,c=[0xb9bdb8,0xa8322a,0xb9bdb8,0x8d9a9d][(n>>>i)%4]!;pole(u,g+.5,0,.128,.9,c)
        // Shoulders drawn in by steps, the collar round the valve, and a hose to the next one.
        for(const [y,q] of [[.965,.122],[.995,.108],[1.02,.088],[1.042,.062]] as const)pole(u,g+y,0,q,.032,c)
        pole(u,g+.1,0,.133,.05,0x5d615e);pole(u,g+.66,0,.1295,.16,0xe9e6da)
        pole(u,g+1.08,0,.03,.07,0xb08a3a);box(u,g+1.12,-.03,.05,.04,.09,0xb08a3a);pole(u,g+1.15,0,.042,.018,0x8f2a22)
        if(i<3)box(u+.14,g+1.1,-.075,.28,.018,.018,0x23262a)}
      box(0,g+.72,-.16,1.14,.035,.03,0x59625f);box(0,g+.03,0,1.18,.06,.36,0x77756c)
      break
    case 'units':
      for(const [i,u] of [-.48,.48].entries()){
        box(u,g+.72,0,.88,.98,.36,i&&n%2?0xc9c8bd:0xd9dad3);box(u,g+.1,0,.8,.2,.32,0x5a5f5d)
        for(const y of [.5,.94]){p.box(X(u-.14,-.185),g+y,Z(u-.14,-.185),.4,.4,.012,0x2a2f31,t.yaw);for(let k=0;k<4;k++)box(u-.14,g+y-.15+k*.1,-.195,.42,.016,.01,0xb9bcb6)}
      }
      box(0,g+1.28,.12,1.86,.07,.07,0xe4e3d8)
      break
    case 'bench':{
      const wood=[0x8a5b38,0x7a5034][n%2]!
      for(const u of [-.68,.68]){box(u,.21,0,.08,.42,.46,0x39444a);box(u,.62,.25,.06,.5,.06,0x39444a)}
      for(const v of [-.17,-.02,.13])box(0,.44,v,1.76,.045,.12,wood)
      for(const y of [.62,.78])box(0,y,.24,1.76,.11,.04,wood)
      break
    }
    case 'planter':{
      // A granite ring to sit on, soil, low shrubs and one spreading tree.
      const stone=[0xb0a798,0x9d968c][n%2]!
      for(const e of [-1.12,1.12]){box(0,.24,e,2.5,.48,.28,stone);box(e,.24,0,.28,.48,1.98,stone);box(0,.51,e,2.6,.07,.38,0xcac2b4);box(e,.51,0,.38,.07,1.9,0xcac2b4)}
      box(0,.4,0,2,.1,2,0x4a3a2b)
      for(let i=0;i<14;i++){const a=i*2.4,d=.45+r(i)*.45;p.leaf(X(Math.sin(a)*d,Math.cos(a)*d),.56+r(i+7)*.1,Z(Math.sin(a)*d,Math.cos(a)*d),.2+r(i+3)*.09,.15+r(i+5)*.1,.2,leaves[(n+i)%4]!,i)}
      if(n%3===0)for(let i=0;i<8;i++){const a=i*.8;p.leaf(X(Math.sin(a)*.8,Math.cos(a)*.8),.74,Z(Math.sin(a)*.8,Math.cos(a)*.8),.07,.07,.07,blooms[(n>>>3)%4]!,i)}
      break
    }
    case 'stall':{
      // A hawker's cart: counter, goods, and a striped cloth on four poles.
      const cloth=[0xc23b2e,0x2f7a57,0x2d6296,0xd08a24][(n>>>2)%4]!
      box(0,.5,0,1.9,.8,.8,[0x9c6b43,0xd8d3c4,0x5d7f86][n%3]!);box(0,.93,0,2.02,.06,.94,0xe6e0d2)
      for(const u of [-.98,.98])for(const v of [-.6,.6])pole(u,1.08,v,.022,2.16,0x8b9296)
      for(let i=0;i<8;i++)box(-1.0+i*.286,2.22,0,.286,.05,1.46,i%2?0xf1ece0:cloth)
      for(let i=0;i<8;i++)box(-1.0+i*.286,2.1,-.72,.286,.2,.03,i%2?0xf1ece0:cloth)
      box(0,1.86,.6,1.7,.26,.03,0xf3e4b6);box(0,1.86,.58,1.2,.08,.012,0xa8301f)
      drawGoods(dishIndex(t.seed),box,pole,(u,y,v,w,h,d,color)=>p.leaf(X(u,v),y,Z(u,v),w,h,d,color,t.yaw))
      break
    }
    case 'cartons':{
      // A delivery not yet carried in: taped boxes, some on a folding trolley.
      const brown=[0xb58a5a,0xa67a4c,0xc39c6c,0x9c7347],trolley=n%2===0
      if(trolley){box(-.3,.1,0,.6,.03,.5,0x2c5c8f);for(const e of [-.24,.24])for(const k of [-.52,-.08])pole(k,.04,e,.045,.05,0x1c1f21);pole(-.58,.6,-.18,.014,1,0x9aa2a5);pole(-.58,.6,.18,.014,1,0x9aa2a5);box(-.58,1.09,0,.028,.028,.38,0x9aa2a5)}
      for(const [i,u] of [-.3,.32].entries()){
        let y=i||!trolley?0:.115
        for(let k=0,high=1+((n>>>i*3+2)%3);k<high&&y<.95;k++){
          const h=.22+r(i*5+k)*.13,w=.46+r(i*7+k)*.1,d=.38+r(i*3+k)*.12,c=brown[(n+i*3+k)%4]!,du=(r(i+k*9)-.5)*.05
          box(u+du,y+h/2,0,w,h,d,c);box(u+du,y+h+.001,0,w+.002,.004,.05,0xd9c49a);box(u+du,y+h*.55,-d/2-.002,.05,h*.9,.004,0xd9c49a)
          if(k%2)box(u+du+.12,y+h*.45,-d/2-.003,.14,.09,.004,0xefe9da)
          y+=h+.004
        }
      }
      break
    }
    case 'easel':{
      const wood=[0x6b4226,0x2b2f31,0xa3271f][n%3]!,face=[0x22312b,0xf3ead2,0xf2c53d][(n>>>2)%3]!,ink=face===0x22312b?0xe9e4d2:0x8d231c
      for(const v of [-.13,.13]){box(0,.52,v,.56,.98,.03,wood);box(0,.56,v*1.14,.47,.8,.012,face)}
      for(let i=0;i<5;i++)box(-.02+(r(i)-.5)*.06,.86-i*.14,-.158,.34-(i?r(i+5)*.14:0),i?.035:.075,.004,i===2?0xd08a24:ink)
      box(0,1.02,0,.5,.03,.22,wood)
      break
    }
    case 'table':{
      // Folded bargains in piles on a trestle with a price card.
      const cloth=[0xa3271f,0x2d5f8a,0xe4ddcc][n%3]!
      box(0,.66,0,1.3,.04,.58,0xe6e0d2);box(0,.44,-.28,1.3,.42,.012,cloth);for(const u of [-.58,.58])for(const v of [-.24,.24])pole(u,.32,v,.016,.64,0x7c8488)
      const dye=[0x3c5a78,0xc9b79a,0x8f3a35,0x56695a,0xd9d4c8,0x2c2f35,0xc97f8d,0xd3a13b]
      for(let i=0;i<8;i++){const u=-.48+(i%4)*.32,v=i<4?-.14:.14;for(let k=0,m=2+Math.floor(r(i)*4);k<m;k++)box(u+(r(i+k*8)-.5)*.02,.7+k*.034,v,.25,.03,.23,dye[(n+i*3+k)%8]!)}
      box(.12,.88,.26,.34,.22,.012,0xf6e04b);box(.12,.9,.252,.22,.07,.006,0xb4231c)
      break
    }
    case 'stools':{
      // Somewhere to eat outside: a small folding table and plastic stools, two of them stacked.
      const red=[0xb92c24,0xc9382c,0x2b6aa0][n%3]!
      pole(0,.7,0,.3,.03,0xe9e5da);pole(0,.35,0,.022,.68,0x8b9296);pole(0,.02,0,.17,.03,0x6b7276)
      for(const [u,v,m] of [[-.56,-.08,1],[.56,.06,1+n%3]] as const)for(let k=0;k<m;k++){
        const y=.43+k*.08;box(u,y,v,.29,.03,.29,red);if(!k)for(const a of [-.12,.12])for(const e of [-.12,.12])box(u+a*1.1,.21,v+e*1.1,.03,.42,.03,red)
      }
      box(.05,.76,.06,.07,.1,.07,0xc43a2c);box(-.07,.745,.08,.05,.07,.05,0xe8dfc9)
      break
    }
    case 'pots':{
      // Buckets and crates of whatever is fresh, stepped up towards the wall.
      box(0,.17,.16,1.34,.34,.26,0x8a5b38)
      for(let i=0;i<8;i++){const back=i>3,u=-.5+(i%4)*.335,y=back?.34:0,v=back?.15:-.15,c=blooms[(n+i)%4]!
        pole(u,y+.11,v,.11,.22,[0x3d4a45,0x8d5a3b,0xd6d1c2][(n+i)%3]!)
        p.leaf(X(u,v),y+.3,Z(u,v),.15,.13,.13,leaves[(n+i)%4]!,i);for(let k=0;k<4;k++)p.leaf(X(u+(r(i*4+k)-.5)*.2,v+(r(i*4+k+40)-.5)*.16),y+.4+r(i+k)*.07,Z(u+(r(i*4+k)-.5)*.2,v+(r(i*4+k+40)-.5)*.16),.045,.045,.045,c,k)}
      break
    }
    case 'sign':{
      pole(0,g+1.3,0,.032,2.6,0x858b8d)
      const blue=n%3>0
      box(0,g+2.36,-.045,.48,.48,.03,blue?0x1f4fa0:0xf2f0e8);box(0,g+2.36,-.063,.3,.07,.012,blue?0xffffff:0xc4302a);if(blue)box(.09,g+2.4,-.063,.07,.22,.012,0xffffff)
      if(n%2)box(0,g+1.92,-.045,.46,.2,.02,0xf2f0e8)
    }
  }
}
/** What stands where along one clear stretch of pavement, kept off the corners. */
export function kerbPattern(start:number,end:number,seed:number,corners:readonly [boolean,boolean],put:(along:number,setback:number,kind:ThingKind,seed:number)=>void){
  const room=end-start,mix=(k:number)=>(Math.imul(seed+k*131,0x2c1b3c6d)>>>10)
  if(room<9)return
  // Railings guard the corner where people would step out.
  const rails=room>26?3:1,front=corners[0]&&mix(1)%4<3?rails:0,back=corners[1]&&mix(2)%4<3?rails:0
  for(let i=0;i<front;i++)put(start+1.7+i*2.4,.34,'rail',i)
  for(let i=0;i<back;i++)put(end-1.7-i*2.4,.34,'rail',i)
  const from=start+1.7+front*2.4,to=end-1.7-back*2.4,scheme=mix(3)%3
  const set=(a:number,b:number,k:ThingKind,n:number)=>{const u=things[k].u/2;if(a-u>=from&&a+u<=to)put(a,b,k,n)}
  for(let a=from+1;a<to;a+=10.5){
    const n=mix(Math.round(a)+9),pick=(n>>>3)%10
    if(scheme===0||pick<2)set(a+1.6,.66,'hedge',n)
    else if(scheme===1)for(let i=0;i<4;i++)set(a+i*1.55,.32,'bollard',n+i)
    else set(a+.6,.4,pick<5?'sign':'meter',n)
    if(pick===3)set(a+5.2,.62,'mail',n);else if(pick===4||pick===8)set(a+5.4,.62,'cabinet',n);else if(pick===5)set(a+5,.46,'hydrant',n);else if(pick>5)set(a+5.2,.6,'bin',n)
  }
}

type Shape='box'|'pole'|'leaf'|'bush'
type Stock={thing:Thing;x:number;z:number;at:Record<Shape,[from:number,to:number]>}
const shapes:Shape[]=['box','pole','leaf','bush'],reach=75
/** Three meshes for every fitting in a district. Only those near the viewer
 * are in them, chosen again after each few steps. */
export class KerbFittings extends Group{
  private readonly stock:Stock[]=[]
  private readonly matrices:Record<Shape,number[]>={box:[],pole:[],leaf:[],bush:[]}
  private readonly colors:Record<Shape,number[]>={box:[],pole:[],leaf:[],bush:[]}
  private readonly meshes={} as Record<Shape,InstancedMesh>
  private lastX=Infinity
  private lastZ=Infinity
  shown=0
  constructor(list?:readonly Thing[]){
    super();this.name='Kerbside fittings'
    if(list)atOnce(this.fill(list))
  }
  /** The same in short steps, for a street put together while driving. */
  static *making(list:readonly Thing[]):Generator<void,KerbFittings>{const k=new KerbFittings();yield* k.fill(list);return k}
  private *fill(list:readonly Thing[]):Generator<void,void>{
    const m=new Matrix4(),q=new Quaternion(),up=new Vector3(0,1,0),at=new Vector3(),size=new Vector3(),color=new Color()
    const add=(s:Shape,x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0)=>{
      m.compose(at.set(x,y,z),q.setFromAxisAngle(up,yaw),size.set(w,h,d)).toArray(this.matrices[s],this.matrices[s].length)
      color.setHex(c).toArray(this.colors[s],this.colors[s].length)
    }
    const pen:Pen={box:(...a)=>add('box',...a),pole:(x,y,z,r,h,c)=>add('pole',x,y,z,r,h,r,c),leaf:(...a)=>add(leafy(a[6])?'bush':'leaf',...a)}
    const count=(s:Shape)=>this.matrices[s].length/16
    yield
    for(const [i,t] of list.entries()){
      if(i%40===39)yield
      const from=shapes.map(count);drawThing(pen,t)
      this.stock.push({thing:t,x:t.x,z:t.z,at:Object.fromEntries(shapes.map((s,i)=>[s,[from[i],count(s)]])) as Stock['at']})
    }
    for(const s of shapes){
      yield
      const g=s==='box'?new BoxGeometry():s==='pole'?new CylinderGeometry(1,1,1,8):s==='bush'?bushForm():new DodecahedronGeometry(1,0)
      const mesh=new InstancedMesh(g,s==='bush'?bushMaterial():new MeshStandardMaterial({roughness:s==='leaf'?.94:.6,metalness:s==='pole'?.25:.05,flatShading:s==='leaf'}),Math.max(1,count(s)))
      mesh.setColorAt(0,color);mesh.count=0
      // The set follows the viewer, so its bounds would always be out of date.
      mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.name='kerbside-'+s
      this.meshes[s]=mesh;this.add(mesh)
    }
  }
  private readonly flying:{stock:Stock;from:Record<Shape,number[]>;yaw:number;far:number;t:number}[]=[]
  private clock=0
  /** Knocked over by a car: it tips, slides on and stays lying there. */
  knock(thing:Thing,yaw:number,speed:number){
    const stock=this.stock.find(s=>s.thing===thing)
    if(!stock)return false
    const from=Object.fromEntries(shapes.map(s=>[s,this.matrices[s].slice(stock.at[s][0]*16,stock.at[s][1]*16)])) as Record<Shape,number[]>
    this.flying.push({stock,from,yaw,far:Math.min(9,speed*.42),t:0});this.clock=performance.now()
    return true
  }
  /** One step of whatever is still on its way. */
  tumble(dt:number){
    const m=new Matrix4(),turn=new Matrix4(),spin=new Matrix4(),base=new Matrix4(),axis=new Vector3()
    for(const f of this.flying){
      f.t=Math.min(1,f.t+dt/.75)
      const out=1-(1-f.t)**2,{x,z}=f.stock,s=Math.sin(f.yaw),c=Math.cos(f.yaw),hop=.5*Math.sin(Math.PI*Math.min(1,f.t*1.25))*Math.min(1,f.far/5)
      turn.makeRotationAxis(axis.set(c,0,-s),1.5*Math.min(1,f.t*2.2)).multiply(spin.makeRotationY(f.t*2.1))
      base.makeTranslation(x+s*f.far*out,.09*Math.min(1,f.t*2)+Math.max(0,hop),z+c*f.far*out).multiply(turn).multiply(spin.makeTranslation(-x,0,-z))
      for(const k of shapes)for(let i=0;i<f.from[k].length;i+=16)m.fromArray(f.from[k],i).premultiply(base).toArray(this.matrices[k],f.stock.at[k][0]*16+i)
    }
    for(let i=this.flying.length;i--;)if(this.flying[i]!.t>=1)this.flying.splice(i,1)
  }
  update(x:number,z:number){
    const moving=this.flying.length>0
    if(moving){const now=performance.now();this.tumble(Math.min(.05,(now-this.clock)/1000));this.clock=now}
    if(!moving&&Math.hypot(x-this.lastX,z-this.lastZ)<8)return
    this.lastX=x;this.lastZ=z;this.shown=0
    const n:Record<Shape,number>={box:0,pole:0,leaf:0,bush:0}
    for(const t of this.stock){
      if(Math.hypot(t.x-x,t.z-z)>reach)continue
      this.shown++
      for(const s of shapes){
        const m=this.meshes[s],[a,b]=t.at[s],to=m.instanceMatrix.array,tint=m.instanceColor!.array
        for(let i=a*16,o=n[s]*16;i<b*16;)to[o++]=this.matrices[s][i++]!
        for(let i=a*3,o=n[s]*3;i<b*3;)tint[o++]=this.colors[s][i++]!
        n[s]+=b-a
      }
    }
    for(const s of shapes){const m=this.meshes[s];m.count=n[s];m.visible=n[s]>0;for(const a of [m.instanceMatrix,m.instanceColor!]){a.clearUpdateRanges();a.addUpdateRange(0,n[s]*a.itemSize);if(n[s])a.needsUpdate=true}}
  }
  dispose(){for(const s of shapes){const m=this.meshes[s];m.geometry.dispose();(m.material as MeshStandardMaterial).dispose();m.dispose()}this.removeFromParent()}
}
