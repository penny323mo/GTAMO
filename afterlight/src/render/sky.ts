import {
  AdditiveBlending,BackSide,BufferGeometry,Color,DirectionalLight,EquirectangularReflectionMapping,
  Float32BufferAttribute,Fog,Group,HemisphereLight,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,
  PointLight,Scene,SphereGeometry,Sprite,SpriteMaterial,Vector3,
} from 'three'
import {clamp} from '../world/types.ts'
import {texture,rand} from './geometry.ts'
import type {Avenue} from './avenue.ts'

const topDay=new Color(0x579fdb),bottomDay=new Color(0xdce4df)
const topNight=new Color(0x101d41),bottomNight=new Color(0x605078)
const tintDay=new Color(0xfce2b3),tintNight=new Color(0xa5beff)
const topDusk=new Color(0x3e63a0),bottomDusk=new Color(0xffaa82)
export function nightFactor(hour:number){return clamp((.24-Math.sin((hour-6)*Math.PI/12))*1.36,0,1)}

export class Sky {
  private scene:Scene
  private key=new DirectionalLight(0xffdfaa,3)
  private sky=new HemisphereLight(0xc5e0ff,0xb4876b,1.95)
  private lamps=new Group()
  private local=Array.from({length:3},()=>new PointLight(0xffcf8c,55,13,1.7))
  private halo=texture(128,(c,n)=>{
    const h=n/2,g=c.createRadialGradient(h,h,0,h,h,h)
    for(const [t,a] of [[0,1],[.05,.91],[.14,.45],[.33,.12],[.62,.038],[1,0]])g.addColorStop(t,'rgba(255,209,147,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,n,n)
  })
  private luminous=new SpriteMaterial({map:this.halo,transparent:true,depthWrite:false,blending:AdditiveBlending,fog:false})
  private dome:Mesh<SphereGeometry,MeshBasicMaterial>
  private rain:LineSegments<BufferGeometry,LineBasicMaterial>
  private clouds=new Color()
  private horizon=new Color()
  private center=new Vector3(Infinity,Infinity,Infinity)
  private closest:Vector3[]=[]
  private candidates:Vector3[]=[]
  constructor(scene:Scene){
    this.scene=scene
    scene.fog=new Fog(0x89abc5,51,191)
    this.key.castShadow=true
    this.key.shadow.mapSize.set(1536,1536)
    Object.assign(this.key.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:190})
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.normalBias=.024;this.key.shadow.bias=-.00025
    this.dome=new Mesh(new SphereGeometry(470,44,40),new MeshBasicMaterial({side:BackSide,depthWrite:false,vertexColors:true,fog:false,toneMapped:false}))
    this.dome.geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(this.dome.geometry.attributes.position.count*3),3))
    this.dome.renderOrder=-100
    scene.add(this.key,this.sky,this.key.target,this.dome,this.lamps,...this.local)
    const env=texture(256,(ctx,n)=>{
      const g=ctx.createLinearGradient(0,0,0,n)
      g.addColorStop(0,'#4266a8');g.addColorStop(.43,'#ffd5a4');g.addColorStop(.6,'#435375');g.addColorStop(1,'#21252f')
      ctx.fillStyle=g;ctx.fillRect(0,0,n,n)
      for(let i=0;i<16;i++){
        ctx.fillStyle=i%3?'#f9b56e':'#c9f7ff'
        ctx.fillRect((i*41)%n,n*.4+(i%5)*6,3,9)
      }
    })
    env.mapping=EquirectangularReflectionMapping
    scene.environment=env
    const rng=rand(107),rain=[]
    for(let i=0;i<1450;i++){
      const x=rng()*31-15.5,y=rng()*17,z=rng()*31-15.5
      rain.push(x,y,z,x-.052,y+.46,z+.02)
    }
    const geom=new BufferGeometry()
    geom.setAttribute('position',new Float32BufferAttribute(rain,3))
    this.rain=new LineSegments(geom,new LineBasicMaterial({color:0xaec7da,transparent:true,opacity:.42,depthWrite:false}))
    scene.add(this.rain)
  }
  use(street:Avenue){
    // Reuse halos across district swaps. Three r188 keeps a WebGPU binding per live Sprite.
    this.candidates=[]
    let used=0
    for(const pos of street.lamps){
      let glow=this.lamps.children[used++]
      if(!glow){glow=new Sprite(this.luminous);this.lamps.add(glow)}
      glow.visible=true
      glow.position.set(pos.x,pos.y-.07,pos.z)
      glow.scale.set(4.4,4.4,1)
      this.candidates.push(glow.position)
    }
    for(let i=used;i<this.lamps.children.length;i++)this.lamps.children[i].visible=false
    this.center.set(Infinity,Infinity,Infinity)
  }
  update(camera:Vector3,focus:Vector3,hour:number,rain:number,dt:number){
    const night=nightFactor(hour),dusk=clamp(1-Math.abs(Math.sin((hour-6)*Math.PI/12))/.34,0,1)
    this.clouds.copy(topDay).lerp(topNight,night).lerp(topDusk,dusk*.67).multiplyScalar(1-.32*rain)
    this.horizon.copy(bottomDay).lerp(bottomNight,night).lerp(bottomDusk,dusk).multiplyScalar(1-.32*rain)
    const fog=this.scene.fog as Fog
    fog.color.copy(this.horizon).lerp(this.clouds,.36)
    fog.near=55-rain*25;fog.far=192-rain*42
    const {position,color}=this.dome.geometry.attributes
    const col=new Color()
    for(let i=0;i<position.count;i++){
      const h=clamp(position.getY(i)/470,0,1)
      col.copy(this.horizon).lerp(this.clouds,Math.pow(h,.56))
      color.setXYZ(i,col.r,col.g,col.b)
    }
    color.needsUpdate=true
    this.dome.position.copy(camera)
    this.sky.intensity=(2.07-night*.71)*(1-rain*.18)
    this.sky.color.setHex(0xd5e9ff).lerp(tintNight,night)
    this.sky.groundColor.setHex(0xb5928a).lerp(groundNight,night)
    this.key.position.set(focus.x-41,focus.y+53+15*(1-night),focus.z+24)
    this.key.target.position.copy(focus)
    this.key.color.copy(tintDay).lerp(tintNight,night)
    this.key.intensity=(3.04-1.88*night)*(1-.42*rain)
    this.scene.environmentIntensity=.45-.17*night
    this.luminous.opacity=night*.87
    if(this.center.distanceToSquared(focus)>9){
      this.center.copy(focus)
      this.closest=this.candidates.slice().sort((a,b)=>a.distanceToSquared(focus)-b.distanceToSquared(focus)).slice(0,3)
    }
    for(let i=0;i<this.local.length;i++){
      const lamp=this.local[i],p=this.closest[i]
      if(p)lamp.position.copy(p)
      lamp.intensity=p?night*72:0
    }
    this.rain.visible=rain>.01
    if(this.rain.visible){
      this.rain.position.set(camera.x,camera.y-4,camera.z)
      this.rain.material.opacity=rain*.45
      const points=this.rain.geometry.attributes.position
      for(let i=0;i<points.count;i+=2){
        const y=(points.getY(i)-dt*13+17)%17
        points.setY(i,y);points.setY(i+1,y+.46)
      }
      points.needsUpdate=true
    }
  }
  dispose(){
    this.rain.geometry.dispose();this.rain.material.dispose()
    this.luminous.dispose();this.halo.dispose()
    this.dome.geometry.dispose();this.dome.material.dispose()
    this.key.shadow.dispose();this.scene.environment?.dispose()
    this.scene.remove(this.rain,this.dome,this.key,this.key.target,this.sky,this.lamps,...this.local)
  }
}
const groundNight=new Color(0x494669)
