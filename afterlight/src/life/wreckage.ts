import {DynamicDrawUsage,Group,InstancedMesh,Matrix4,MeshBasicMaterial,MeshStandardMaterial,Color,Quaternion,PlaneGeometry,DataTexture,Vector3,TetrahedronGeometry,LinearFilter,type Camera} from 'three'
import type {Crash} from './crash.ts'

const SHARDS=90,PUFFS=64
type Piece={x:number;y:number;z:number;vx:number;vy:number;vz:number;ax:number;ay:number;spin:number;turn:number;size:number;life:number;floor:number}
/** A soft round cloud, thinner towards its uneven edge. */
function cloud(){
  const n=48,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1,a=Math.atan2(v,u)
    const r=Math.hypot(u,v)*(1+.12*Math.sin(a*3+1)+.07*Math.sin(a*5)),k=Math.max(0,1-r),i=(y*n+x)*4
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=255*k*k*(3-2*k)*(.85+.15*Math.sin(u*7)*Math.cos(v*6))
  }
  const t=new DataTexture(data,n,n);t.magFilter=t.minFilter=LinearFilter;t.needsUpdate=true
  return t
}
/** Glass, paint and trim that fly off a collision, and steam off a wreck. */
export class Wreckage{
  readonly root=new Group()
  private readonly shards:InstancedMesh
  private readonly puffs:InstancedMesh
  private readonly bits:Piece[]=[]
  private readonly steam:{x:number;y:number;z:number;age:number;span:number;size:number;dx:number;dz:number}[]=[]
  private next=0
  private vent=0
  private readonly m=new Matrix4()
  private readonly q=new Quaternion()
  private readonly p=new Vector3()
  private readonly s=new Vector3()
  private readonly axis=new Vector3()
  constructor(){
    this.root.name='wreckage'
    this.shards=new InstancedMesh(new TetrahedronGeometry(1),new MeshStandardMaterial({roughness:.25,metalness:.3}),SHARDS)
    this.puffs=new InstancedMesh(new PlaneGeometry(2,2),new MeshBasicMaterial({color:0xd6d8d8,map:cloud(),transparent:true,opacity:.2,depthWrite:false}),PUFFS)
    for(const mesh of [this.shards,this.puffs]){
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.visible=false
      this.root.add(mesh)
    }
    const tint=[new Color(0xbcd6d8),new Color(0xe9eeee),new Color(0x23272b),new Color(0xd8451f)]
    for(let i=0;i<SHARDS;i++)this.shards.setColorAt(i,tint[i%7<3?0:i%7<4?1:i%7<6?2:3])
  }
  burst(c:Crash,floor:number){
    if(c.closing<2.4)return
    const n=Math.min(38,Math.round(3+c.closing*2.3)),tx=-c.nz,tz=c.nx
    for(let i=0;i<n;i++){
      const a=(Math.random()-.5)*2,out=(Math.random()-.35)*c.closing*.34,side=a*(.8+c.closing*.17)
      const b:Piece={x:c.x+tx*a*.6,y:c.y+(Math.random()-.4)*.3,z:c.z+tz*a*.6,
        vx:c.vx*.45+c.nx*out+tx*side,vz:c.vz*.45+c.nz*out+tz*side,vy:1+Math.random()*(1.4+c.closing*.16),
        ax:Math.random()*6,ay:Math.random()*6,spin:8+Math.random()*16,turn:0,size:.018+Math.random()**3*(c.closing>7?.13:.07),life:9+Math.random()*5,floor}
      this.bits[this.next]=b;this.next=(this.next+1)%SHARDS
    }
    // Dirt and paint dust knocked off both bodies, blown out along the join.
    if(c.closing>4.5)for(let i=0,k=Math.min(16,Math.round(c.closing));i<k;i++){
      const a=(Math.random()-.5)*2
      if(this.steam.length>=PUFFS)this.steam.shift()
      this.steam.push({x:c.x+tx*a*.7,y:c.y-.25+Math.random()*.5,z:c.z+tz*a*.7,age:0,span:.7+.7*Math.random(),size:.14+.16*Math.random(),
        dx:c.vx*.3+tx*a*2.6+(Math.random()-.5),dz:c.vz*.3+tz*a*2.6+(Math.random()-.5)})
    }
  }
  /** Steam from a crushed radiator, given once a frame for each wreck. */
  smoke(dt:number,x:number,y:number,z:number,strength:number){
    this.vent+=dt*7*strength
    while(this.vent>1){
      this.vent--
      if(this.steam.length>=PUFFS)this.steam.shift()
      this.steam.push({x:x+(Math.random()-.5)*.7,y,z:z+(Math.random()-.5)*.7,age:0,span:1.7+Math.random(),size:.16+.16*Math.random(),dx:(Math.random()-.4)*.5,dz:(Math.random()-.5)*.4})
    }
  }
  private burnt=0
  /** Tyre smoke: tight at the contact patch, then left hanging behind the car. */
  burn(dt:number,x:number,y:number,z:number,strength:number,vx:number,vz:number){
    this.burnt+=dt*30*strength
    while(this.burnt>1){
      this.burnt--
      if(this.steam.length>=PUFFS)this.steam.shift()
      this.steam.push({x:x+(Math.random()-.5)*.2,y:y+.16,z:z+(Math.random()-.5)*.2,age:0,span:.8+.5*Math.random(),
        size:.2+.13*Math.random(),dx:vx*.12+(Math.random()-.5)*.7,dz:vz*.12+(Math.random()-.5)*.7})
    }
  }
  draw(dt:number,camera:Camera){
    if(dt>0){
      const h=Math.min(dt,.05)
      for(const b of this.bits){
        if(!b||b.life<=0)continue
        b.life-=dt
        if(b.y>b.floor+b.size*.4||b.vy>0){
          b.vy-=9.8*h;b.x+=b.vx*h;b.y+=b.vy*h;b.z+=b.vz*h;b.turn+=b.spin*h
          if(b.y<=b.floor+b.size*.4){
            b.y=b.floor+b.size*.4
            if(b.vy<-1.1){b.vy*=-.28;b.vx*=.55;b.vz*=.55;b.spin*=.5}else b.vy=b.vx=b.vz=0
          }
        }
      }
      for(let i=this.steam.length-1;i>=0;i--){
        const s=this.steam[i];s.age+=h
        if(s.age>s.span){this.steam.splice(i,1);continue}
        s.y+=.85*h;s.x+=s.dx*h;s.z+=s.dz*h
      }
    }
    let n=0
    for(const b of this.bits)if(b&&b.life>0){
      this.q.setFromAxisAngle(this.axis.set(Math.sin(b.ax),Math.cos(b.ax),Math.sin(b.ay)).normalize(),b.turn+b.ay)
      const k=b.size*Math.min(1,b.life*2)
      this.shards.setMatrixAt(n++,this.m.compose(this.p.set(b.x,b.y,b.z),this.q,this.s.set(k,k*.35,k*1.3)))
    }
    this.shards.count=n;this.shards.visible=n>0;if(n)this.shards.instanceMatrix.needsUpdate=true
    n=0
    const eye=camera.matrixWorld.elements
    for(const s of this.steam){
      const f=s.age/s.span,k=s.size*(1.6+f*4)*Math.min(1,f*6,(1-f)*1.8,Math.max(0,Math.hypot(s.x-eye[12],s.y-eye[13],s.z-eye[14])-2.5)/4)
      this.puffs.setMatrixAt(n++,this.m.compose(this.p.set(s.x,s.y,s.z),this.q.setFromRotationMatrix(camera.matrixWorld),this.s.set(k,k*.9,k)))
    }
    this.puffs.count=n;this.puffs.visible=n>0;if(n)this.puffs.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.root.removeFromParent()
    for(const mesh of [this.shards,this.puffs]){mesh.geometry.dispose();(mesh.material as MeshBasicMaterial).map?.dispose();(mesh.material as MeshBasicMaterial).dispose();mesh.dispose()}
  }
}
