import {Vector3,type Object3D} from 'three'
import type {Figure} from './figures.ts'
import {ankleOf,reachFoot,shortBy} from './foot-ground.ts'

const clamp=(v:number)=>Math.max(0,Math.min(1,v)),smooth=(t:number)=>t*t*(3-2*t)
type Shoe={x:number;z:number;fromX:number;fromZ:number;/** 0 to 1 through a step, 1 when it stands. */step:number;held:number}
const at=new Vector3(),moves=[new Vector3(),new Vector3()]
/** Seconds of a hurried step, and how far a shoe may be from under the body before one is taken, metres. */
const stride=.13,reach=.16,far=.34

/** A body that a blow throws back takes its shoes along only step by step. What
 * the recording does not know is how far the street moved under it: each shoe
 * stays on its spot, and is picked up and put down under the body when it is
 * left behind, one at a time as long as there is time for that. */
export class FootPlant{
  private readonly shoes:[Shoe,Shoe]=[0,1].map(()=>({x:0,z:0,fromX:0,fromZ:0,step:1,held:0})) as [Shoe,Shoe]
  private weight=0
  private lastX=NaN
  private sunk=0
  private lastZ=0
  /** Metres the body will have gone by the time a step is down. */
  private readonly lead=[0,0]
  private readonly f:Figure
  constructor(f:Figure){this.f=f}
  reset(){this.weight=0;this.lastX=NaN;this.sunk=0;for(const s of this.shoes){s.held=0;s.step=1}}
  get stepping(){return this.shoes.map(s=>s.step<1)}
  apply(root:Object3D,on:boolean,dt:number){
    this.weight=on?Math.min(1,this.weight+dt/.06):Math.max(0,this.weight-dt/.18)
    if(!this.weight){this.reset();return}
    const {bones,root:own}=this.f,same=own===root,tall=own.scale.y*(same?1:root.scale.y),wide=own.scale.x*(same?1:root.scale.x)
    const s=Math.sin(root.rotation.y),c=Math.cos(root.rotation.y),rest=this.f.at[bones.findIndex(b=>b.name==='LeftFoot')]!.y
    if(dt>0){
      const px=root.position.x,pz=root.position.z,vx=(px-this.lastX)/dt,vz=(pz-this.lastZ)/dt,v=Math.hypot(vx,vz),on=v<6?Math.min(.16,v*.11)/Math.max(v,1e-6):0
      this.lead[0]=vx*on||0;this.lead[1]=vz*on||0;this.lastX=px;this.lastZ=pz
    }
    let low=0
    for(const i of [0,1]){
      const by=moves[i]!.set(0,0,0)
      const shoe=this.shoes[i]!,other=this.shoes[1-i]!
      ankleOf(bones,i,at)
      const x=root.position.x+(at.x*c+at.z*s)*wide,z=root.position.z+(at.z*c-at.x*s)*wide
      // A shoe that the recording itself lifts goes where it is taken.
      const up=clamp((at.y-rest-.05)/.07)
      if(!shoe.held||up>=1||Math.hypot(x-shoe.x,z-shoe.z)>1){shoe.x=x;shoe.z=z;shoe.step=1;shoe.held=1;if(up>=1)continue}
      if(shoe.step>=1){
        const off=Math.hypot(x-shoe.x,z-shoe.z)
        if(off>far||off>reach&&other.step>=1){shoe.step=0;shoe.fromX=shoe.x;shoe.fromZ=shoe.z}
      }
      let rise=0
      if(shoe.step<1){
        shoe.step=Math.min(1,shoe.step+dt/stride)
        const t=smooth(shoe.step);shoe.x=shoe.fromX+(x+this.lead[0]!-shoe.fromX)*t;shoe.z=shoe.fromZ+(z+this.lead[1]!-shoe.fromZ)*t
        rise=.085*Math.sin(Math.PI*shoe.step)
      }
      const k=this.weight*(1-up),dx=(shoe.x-x)/wide*k,dz=(shoe.z-z)/wide*k
      by.set(dx*c-dz*s,rise/tall*k,dx*s+dz*c)
      // Only the shoe that carries the body pulls the hips down, never so far that they sit.
      if(shoe.step>=1)low=Math.max(low,Math.min(.1,shortBy(bones,i,by)))
    }
    this.sunk+=(low-this.sunk)*(low>this.sunk?1:1-Math.exp(-dt*12))
    bones[0]!.position.y-=this.sunk
    for(const i of [0,1]){const by=moves[i]!;by.y+=this.sunk;if(by.lengthSq()>4e-6)reachFoot(bones,i,by)}
  }
}
