import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three'
import {sprays,sharedSprays,type Bough} from './leaf-sprays.ts'
import {Form} from './street-form.ts'
import {barkMap} from './street-trees.ts'
import {Stone} from './old-landmarks.ts'
import type {Solid} from './ponte-horta.ts'

/** What stands in the small squares of the old town: round planters, kiosks, lanterns, banyans. */
export type Banyan={x:number;z:number;reach:number;turn:number}
export const box=(x:number,z:number,width:number,depth:number,height:number,yaw=0,base=0):Solid=>({x,z,width,depth,yaw,base,height})
/** An eight-sided block as four crossed boxes. */
export const round=(x:number,z:number,r:number,height:number)=>[0,1,2,3].map(k=>box(x,z,r*1.848,r*.765,height,k*Math.PI/4))
/** A trunk of many stems, limbs that reach sideways, and roots that hang from them. */
function banyan(wood:Form,boughs:Bough[],t:Banyan,seed:number,y0:number){
  let n=seed;const r=()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}
  const bark=0x8d7a66,y=y0+.8
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9+t.turn,c=Math.cos(a),s=Math.sin(a),q=.5+r()*.25;wood.tube([[t.x+c*q*1.9,y,t.z+s*q*1.9,.1],[t.x+c*q,y+.5,t.z+s*q,.22],[t.x+c*q*.72,y+1.5,t.z+s*q*.72,.25],[t.x+c*.3,y+2.9,t.z+s*.3,.22]],bark,7,0,.16)}
  wood.tube([[t.x,y,t.z,.62],[t.x+.05,y+1.6,t.z,.5],[t.x,y+3,t.z+.05,.44]],bark,9,0,.12)
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7+t.turn+(r()-.5)*.35,c=Math.cos(a),s=Math.sin(a),R=t.reach*(.82+r()*.2),h=y+5+r()*1.3,p=(k:number,l:number,w:number):[number,number,number,number]=>{const b=Math.sin(k*5+i)*.35;return [t.x+c*R*k-s*b,l,t.z+s*R*k+c*b,w]}
    wood.tube([p(.03,y+2.3,.26),p(.22,y+3.6,.2),p(.5,h-.5,.14),p(.8,h,.07),p(1,h+.3,.03)],bark,6,0,.1)
    for(const [k,w] of [[1,1.9],[.74,2.1],[.46,2]] as const){const e=p(k,0,0),v=(r()-.5)*1.6;boughs.push({at:[e[0]-s*v,h+(1-k)*2.5+.35+r()*.5,e[2]+c*v],size:[w*(.95+r()*.25),.95+r()*.3,w*(.95+r()*.25)],light:.86+r()*.22,minor:k===1})}
    for(let j=0;j<5;j++){const k=.3+r()*.62,e=p(k,0,0),x=e[0]+(r()-.5)*.7,z=e[2]+(r()-.5)*.7,top=h-.35,low=Math.max(y0+2.35,top-1-r()*2.6);for(let m=0;m<3;m++){const q=m*2.1;wood.tube([[x+.07*Math.cos(q),top+.6,z+.07*Math.sin(q),.016],[x+.1*Math.cos(q+1),(top+low)/2,z+.1*Math.sin(q+1),.014],[x+.13*Math.cos(q+.6),low+m*.22,z+.13*Math.sin(q+.6),.007]],0x8a5a3c,3)}}
  }
  for(let i=0;i<4;i++){const a=i*1.7+t.turn;boughs.push({at:[t.x+1.9*Math.cos(a),y+8+r()*.5,t.z+1.9*Math.sin(a)],size:[2.1,1.15,2.1],light:1.05,minor:false})}
}
const green=0x1d5b45,deep=0x164636
export class Furniture{
  readonly s=new Stone()
  readonly y0:number
  constructor(y0:number){this.y0=y0}
  put(x:number,z:number,turn=0){this.s.f={x,z,c:Math.cos(turn),s:Math.sin(turn)}}
  ring(r0:number,a0:number,r1:number,a1:number,hex:number,n=8,turn=.3927){for(let i=0;i<n;i++){const a=turn+i*Math.PI*2/n,b=turn+(i+1)*Math.PI*2/n;this.s.face([[r0*Math.sin(a),a0,r0*Math.cos(a)],[r0*Math.sin(b),a0,r0*Math.cos(b)],[r1*Math.sin(b),a1,r1*Math.cos(b)],[r1*Math.sin(a),a1,r1*Math.cos(a)]],hex)}}
  /** A round bed with a seat of stone about it. */
  planter(x:number,z:number,R=3.1){
    const y0=this.y0;this.put(x,z)
    const n=28
    for(let j=0;j<3;j++)this.ring((R-.05),y0+j*.13,(R-.05),y0+(j+1)*.13,[0x9a978c,0x86837a,0xa4a196][j]!,n)
    this.ring((R-.05),y0+.39,(R+.08),y0+.39,0x55564f,n);this.ring((R+.08),y0+.39,(R+.08),y0+.46,0x62635c,n);this.ring((R+.08),y0+.46,(R-.8),y0+.46,0x6d6e67,n)
    for(let j=0;j<3;j++)this.ring((R-.8),y0+.46+j*.12,(R-.8),y0+.46+(j+1)*.12,[0x8a877d,0x9d9a8f,0x84817a][j]!,n)
    this.ring((R-.72),y0+.8,(R-.72),y0+.88,0x77786f,n);this.ring((R-.72),y0+.88,R-1.1,y0+.88,0x8b8c83,n);this.ring(R-1.1,y0+.8,.01,y0+.84,0x3b3424,n)
  }
  /** Painted panels below, glass above, one roof over another and a spike. */
  kiosk(x:number,z:number,green=0x1d5b45,deep=0x164636,roof=0x25694f,foot=0xe5e2d6){
    const s=this.s,y0=this.y0
  this.put(x,z)
  this.ring(1.75,y0,1.75,y0+.14,0x7d7a70);this.ring(1.7,y0+.14,1.7,y0+.24,deep);this.ring(1.66,y0+.24,1.66,y0+1,foot);this.ring(1.66,y0+1,1.95,y0+1.04,green);this.ring(1.95,y0+1.04,1.95,y0+1.12,green);this.ring(1.95,y0+1.12,1.5,y0+1.12,green)
  this.ring(1.5,y0+1.12,1.5,y0+2.35,0x3e4a44);this.ring(1.52,y0+2.35,1.52,y0+2.8,green)
  for(let i=0;i<8;i++){this.put(x,z,i*Math.PI/4);const w=1.27
    for(const k of [-1,1])s.box(k*.66,y0+.14,.14,2.66,1.47,1.66,green)
    s.box(0,y0+1.72,w,.05,1.4,1.45,deep);if(i%3===0){s.box(0,y0+1.2,.9,.5,1.38,1.42,0xd9c79b);s.box(0,y0+1.85,1,.36,1.38,1.42,0xc8a45a)}
    for(const k of [-1,1])for(let q=0;q<7;q++){const a=q*.75,r=.04+q*.028,x=k*(.28+r*Math.cos(a)),y=y0+.62+r*Math.sin(a);s.quad(x-.02,y-.035,x+.02,y+.035,1.55,0x3b4a44)}
    for(let k=-3;k<=3;k++)s.face([[k*.3-.13,y0+2.62,2.28],[k*.3,y0+2.5,2.28],[k*.3+.13,y0+2.62,2.28]],deep)}
  this.put(x,z);this.ring(2.5,y0+2.62,2.5,y0+2.72,green);this.ring(1.5,y0+2.6,2.5,y0+2.62,deep);this.ring(2.5,y0+2.72,1.15,y0+3.2,roof);this.ring(1.15,y0+3.2,1.15,y0+3.55,deep);this.ring(1.5,y0+3.52,1.5,y0+3.6,green);this.ring(1.5,y0+3.6,.62,y0+3.95,roof);this.ring(.62,y0+3.95,.42,y0+4.5,roof);this.ring(.42,y0+4.5,.05,y0+4.85,green);this.ring(.05,y0+4.85,.015,y0+5.4,deep)
  }
  /** Two lanterns on one iron post. */
  lamp(x:number,z:number,turn:number){
    const s=this.s,y0=this.y0
    this.put(x,z);this.ring(.24,y0,.24,y0+.28,deep);this.ring(.24,y0+.28,.13,y0+.42,green);this.ring(.13,y0+.42,.13,y0+.95,green);this.ring(.13,y0+.95,.065,y0+1.05,green);this.ring(.065,y0+1.05,.05,y0+3.5,green)
    for(const k of [-1,1]){this.put(x,z,turn);s.box(k*.24,y0+3.3,.48,.05,-.025,.025,deep,true);const c=Math.cos(turn),e=Math.sin(turn);this.put(x+k*.48*c,z-k*.48*e,turn);this.ring(.05,y0+3.28,.1,y0+3.4,deep,4);this.ring(.1,y0+3.4,.19,y0+3.78,0xf0e2b8,4);this.ring(.24,y0+3.78,.05,y0+3.98,deep,4);this.ring(.03,y0+3.98,.01,y0+4.1,deep,4)}
  }
  bollard(x:number,z:number){const y0=this.y0;this.put(x,z);this.ring(.09,y0,.09,y0+.2,deep);this.ring(.06,y0+.2,.05,y0+.7,green);this.ring(.085,y0+.7,.085,y0+.76,green);this.ring(.085,y0+.76,.02,y0+.88,green)}
}
/** The trees and shrubs of one square, as three meshes at most. */
export function planted(group:Group,name:string,trees:readonly Banyan[],shrubs:readonly Bough[],y0:number,seed:number){
  const wood=new Form(),boughs:Bough[]=[];trees.forEach((t,i)=>banyan(wood,boughs,t,seed+i*57,y0))
  const drawn=typeof document!=='undefined',bark=drawn?barkMap():null
  const trunk=new Mesh(wood.geometry(true),new MeshStandardMaterial({vertexColors:true,map:bark,roughness:.95}));trunk.name=name+' · banyans';trunk.castShadow=trunk.receiveShadow=true;group.add(trunk)
  if(drawn){
    const leaf=new MeshStandardMaterial({vertexColors:true,map:sharedSprays(),alphaTest:.42,side:DoubleSide,roughness:.82})
    for(const [b,kind,k] of [[boughs,'leaves',2207],[shrubs,'shrubs',911]] as const)if(b.length){const m=new Mesh(sprays(b,false,k),leaf);m.name=name+' · '+kind;m.castShadow=kind==='leaves';m.receiveShadow=true;group.add(m)}
  }
  return ()=>bark?.dispose()
}
export const bedOf=(x:number,z:number,y:number,r:number,n=11):Bough[]=>Array.from({length:n},(_,k)=>({at:[x+r*Math.cos(k*Math.PI*2/n),y,z+r*Math.sin(k*Math.PI*2/n)],size:[.55,.26,.55],light:.9+.1*(k%3),minor:true}))
