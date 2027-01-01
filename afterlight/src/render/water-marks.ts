import {AdditiveBlending,BufferGeometry,Color,DataTexture,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,LinearFilter,Matrix4,MeshBasicMaterial,MeshStandardMaterial,Quaternion,StaticDrawUsage,Vector3} from 'three'

const rings=40,drops=72,side=64
const at=new Vector3(),size=new Vector3(),q=new Quaternion(),m=new Matrix4(),tone=new Color(),up=new Vector3(0,1,0),none=new Matrix4().makeScale(0,0,0)
type Ring={x:number;y:number;z:number;yaw:number;age:number;life:number;from:number;to:number;long:number;white:number}
type Drop={x:number;y:number;z:number;vx:number;vy:number;vz:number;size:number;floor:number;live:boolean}
/** A soft broken circle of foam, drawn once. */
function foam(){
  const d=new Uint8Array(side*side*4)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(i+.5)/side*2-1,z=(j+.5)/side*2-1,r=Math.hypot(x,z),a=Math.atan2(z,x)
    const broken=.62+.2*Math.sin(a*7+2*Math.sin(a*3))+.18*Math.sin(a*17+r*9)
    const v=Math.max(0,1-Math.abs(r-.78)/.17)**1.5*broken+Math.max(0,1-r/.75)*.1,k=(j*side+i)*4
    d[k]=d[k+1]=d[k+2]=Math.min(255,255*v);d[k+3]=255
  }
  const t=new DataTexture(d,side,side);t.magFilter=t.minFilter=LinearFilter;t.needsUpdate=true
  return t
}
/** Foam and flying drops wherever somebody meets the water. Two draws at most, none when it is calm. */
export class WaterMarks extends Group{
  private readonly list:Ring[]=[]
  private readonly rain:Drop[]=Array.from({length:drops},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,floor:0,live:false}))
  private readonly film:InstancedMesh
  private readonly spray:InstancedMesh
  private next=0
  private seed=1
  constructor(){
    super();this.name='Foam and spray'
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute([-1,0,-1,-1,0,1,1,0,1,1,0,-1],3))
    g.setAttribute('uv',new Float32BufferAttribute([0,0,0,1,1,1,1,0],2));g.setIndex([0,1,2,0,2,3])
    this.film=new InstancedMesh(g,new MeshBasicMaterial({map:foam(),blending:AdditiveBlending,depthWrite:false,transparent:true}),rings)
    this.spray=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshStandardMaterial({color:0xe6f0ef,roughness:.15,metalness:0}),drops)
    for(const [mesh,n] of [[this.film,rings],[this.spray,drops]] as const){
      mesh.frustumCulled=false;mesh.visible=false;mesh.instanceMatrix.setUsage(StaticDrawUsage);this.add(mesh)
      for(let i=0;i<n;i++)mesh.setMatrixAt(i,none)
    }
    for(let i=0;i<rings;i++)this.film.setColorAt(i,tone.setScalar(0))
  }
  private chance(){this.seed=Math.imul(this.seed^(this.seed>>>15),0x2c1b3c6d)+0x6d2b79f5|0;return (this.seed>>>0)/4294967296}
  ring(x:number,y:number,z:number,from:number,to:number,life:number,white=.5,yaw=this.chance()*6,long=1){
    if(this.list.length>=rings)this.list.shift()
    this.list.push({x,y,z,yaw,age:0,life,from,to,long,white})
  }
  /** A body goes in at so many metres a second. */
  splash(x:number,y:number,z:number,speed:number){
    const k=Math.min(1.6,.35+speed*.11)
    this.ring(x,y,z,.3,1.5*k+.5,1.1,.9);this.ring(x,y,z,.2,2.6*k+.6,2,.5)
    this.throw(x,y,z,Math.round(24+28*k),1.2+2.1*k,.02)
  }
  throw(x:number,y:number,z:number,count:number,speed:number,size:number,dx=0,dz=0){
    for(let i=0;i<count;i++){
      const a=this.chance()*Math.PI*2,out=(.25+.6*this.chance())*speed*.55,d=this.rain[this.next=(this.next+1)%drops]!
      Object.assign(d,{x:x+Math.sin(a)*(.1+.35*this.chance()),y:y-.25*this.chance(),z:z+Math.cos(a)*(.1+.35*this.chance()),vx:Math.sin(a)*out+dx,vz:Math.cos(a)*out+dz,vy:speed*(.5+.75*this.chance()),size:size*(.4+.9*this.chance()),floor:y-.3,live:true})
    }
  }
  update(dt:number,night:number){
    const list=this.list
    for(const r of list)r.age+=dt
    while(list.length&&list[0]!.age>=list[0]!.life)list.shift()
    this.film.visible=list.length>0
    if(list.length){
      for(let i=0;i<rings;i++){
        const r=list[i]
        if(!r||r.age>=r.life){this.film.setMatrixAt(i,none);continue}
        const u=r.age/r.life,s=r.from+(r.to-r.from)*(1-(1-u)**2)
        this.film.setMatrixAt(i,m.compose(at.set(r.x,r.y+.015+i*.0006,r.z),q.setFromAxisAngle(up,r.yaw),size.set(s,1,s*r.long)))
        this.film.setColorAt(i,tone.setScalar(r.white*(1-u)**1.4*Math.min(1,u*9)*(1-.72*night)))
      }
      this.film.instanceMatrix.needsUpdate=true;this.film.instanceColor!.needsUpdate=true
    }
    let any=false
    this.rain.forEach((d,i)=>{
      if(!d.live)return
      d.vy-=9.8*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt
      if(d.y<d.floor&&d.vy<0){d.live=false;this.spray.setMatrixAt(i,none)}
      else{any=true;this.spray.setMatrixAt(i,m.compose(at.set(d.x,d.y,d.z),q.identity(),size.set(d.size,d.size*(1+Math.min(2,Math.abs(d.vy)*.25)),d.size)))}
      this.spray.instanceMatrix.needsUpdate=true
    })
    this.spray.visible=any
  }
  dispose(){for(const k of [this.film,this.spray]){k.geometry.dispose();const a=k.material as MeshBasicMaterial;a.map?.dispose();a.dispose();k.dispose()};this.removeFromParent()}
}
