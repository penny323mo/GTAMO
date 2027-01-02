import {closeMirror,mirror,openMirror} from './reflections.ts'
import {
  AdditiveBlending,BackSide,BufferGeometry,Color,DirectionalLight,EquirectangularReflectionMapping,
  Float32BufferAttribute,FogExp2,Group,HemisphereLight,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,
  PointLight,Scene,SphereGeometry,Sprite,SpriteMaterial,Vector3,
} from 'three'
import {clamp} from '../world/types.ts'
import {texture,rand} from './geometry.ts'
import type {Finish} from './finish.ts'
import type {Avenue} from './avenue.ts'
import {RainCover} from './rain-cover.ts'

import {HarbourLight,reflections} from './harbour-light.ts'

const tintNight=new Color(0xa5beff)
const street=new Color(0xf1e3d2),pavement=new Color(0x9a7c65)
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
  private skyVeil:Mesh<SphereGeometry,MeshBasicMaterial>
  private rain:LineSegments<BufferGeometry,LineBasicMaterial>
  private cover:RainCover
  private light=new HarbourLight()
  private center=new Vector3(Infinity,Infinity,Infinity)
  private closest:Vector3[]=[]
  /** Light a built up city throws back on its own streets after dark. */
  glow=0
  private candidates:Vector3[]=[]
  private finish?:Finish
  constructor(scene:Scene,finish?:Finish){
    this.scene=scene;this.finish=finish;this.light.haze=finish?.post?1:0
    scene.fog=new FogExp2(0xbfcfdb,.00112)
    this.key.castShadow=true
    this.key.shadow.mapSize.set(1536,1536)
    Object.assign(this.key.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:236})
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.normalBias=.022;this.key.shadow.bias=-.000133;this.key.shadow.radius=2.1
    finish?.shade(this.key)
    this.dome=new Mesh(this.light.geometry,new MeshBasicMaterial({side:BackSide,depthWrite:false,vertexColors:true,fog:false,toneMapped:false}))
    this.dome.renderOrder=-100
    this.skyVeil=new Mesh(new SphereGeometry(5680,80,28,0,2*Math.PI,0,Math.PI/2),new MeshBasicMaterial({
      side:BackSide,map:this.light.clouds,fog:false,transparent:true,depthWrite:false,toneMapped:false,
    }))
    this.skyVeil.renderOrder=-110
    this.dome.add(this.skyVeil)
    scene.add(this.key,this.sky,this.key.target,this.dome,this.lamps,...this.local)
    const env=texture(512,reflections)
    env.mapping=EquirectangularReflectionMapping
    scene.environment=env;if(finish?.post)openMirror()
    const rng=rand(107),rain=[]
    for(let i=0;i<1450;i++){
      const x=rng()*31-15.5,y=rng()*17,z=rng()*31-15.5
      rain.push(x,y,z,x-.052,y+.46,z+.02)
    }
    const geom=new BufferGeometry()
    geom.setAttribute('position',new Float32BufferAttribute(rain,3))
    geom.computeBoundingSphere()
    this.cover=new RainCover(new Float32Array(rain))
    this.rain=new LineSegments(geom,new LineBasicMaterial({color:0xaec7da,transparent:true,opacity:.42,depthWrite:false}))
    scene.add(this.rain)
  }
  use(street:Avenue){
    this.cover.use(street.parent)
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
  /** Points at the sun. */
  get sun(){return this.light.direction}
  update(camera:Vector3,focus:Vector3,hour:number,rain:number,dt:number){
    const night=nightFactor(hour),light=this.light
    light.paint(hour,night,rain)
    mirror.level=(1-.86*night)*(1-.35*rain)
    const fog=this.scene.fog as FogExp2
    fog.color.copy(light.horizon).lerp(light.zenith,.17)
    fog.density=.00112+rain*.00194+night*.00022-(this.finish?.post?.000045*(1-night):0)
    this.dome.position.copy(camera)
    this.skyVeil.material.color.copy(light.layer)
    this.skyVeil.material.opacity=.905-.42*night
    this.sky.intensity=(1.49-night*(.88-this.glow))*(1+.12*rain)*(1+((this.finish?.fill??1)-1)*(1-night))
    this.sky.color.setHex(this.finish?.fill===undefined||this.finish.fill===1?0xc5daff:0xe3e4ea).lerp(tintNight,night)
    this.sky.groundColor.setHex(0x9c9089).lerp(groundNight,night)
    // Shade between tall houses is warm and much darker than the sky above it:
    // that is what lets a lit shop glow in the afternoon.
    const shade=this.finish?.post?1-night:0
    this.sky.intensity*=1-.16*shade
    this.sky.color.lerp(street,shade*(1-.8*rain));this.sky.groundColor.lerp(pavement,shade*(1-.8*rain))
    light.aim(this.key,focus,this.finish?.kept?4:0)
    this.finish?.aim(light.direction,focus,night,rain)
    this.key.color.copy(light.sun)
    this.key.intensity=(4.26-3.61*night)*(1-.79*rain)*(1+.25*shade)
    this.scene.environmentIntensity=(.39-(.18-.2*this.glow)*night)*(1+((this.finish?.fill??1)-1)*(1-night))*(1-.18*shade)
    this.lamps.visible=night>0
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
      const count=this.cover.write(points.array as Float32Array,this.rain.position,dt)
      this.rain.geometry.setDrawRange(0,count)
      points.needsUpdate=true
    }
  }
  dispose(){
    this.cover.use(null)
    this.rain.geometry.dispose();this.rain.material.dispose()
    this.luminous.dispose();this.halo.dispose()
    this.dome.geometry.dispose();this.dome.material.dispose()
    this.skyVeil.material.dispose();this.skyVeil.geometry.dispose();this.light.clouds.dispose()
    this.key.shadow.dispose();if(this.finish?.post)closeMirror();this.scene.environment?.dispose()
    this.scene.remove(this.rain,this.dome,this.key,this.key.target,this.sky,this.lamps,...this.local)
  }
}
const groundNight=new Color(0x494669)
