import {MathUtils,Matrix4,Mesh,type Camera,type Material,type Object3D} from 'three'
import type {Motor} from '../sim/motor.ts'

type Saloon=Pick<Motor,'x'|'y'|'z'|'yaw'|'width'|'length'>
type Nodes=typeof import('three/webgpu').TSL
const screens=new WeakMap<Camera,RearScreen>()
type Rider=Pick<Motor,'x'|'y'|'z'|'yaw'|'speed'>

// The boom and the material share the same transition. Allow small
// steering corrections up to .15 rad, but keep a diagonal rider whole
// by .37 rad (or 3.2 m/s across the lane, even at a shallower angle).
export function followingWeight(v:Saloon,c:Rider){
  const dx=v.x-c.x,dz=v.z-c.z,s=Math.sin(v.yaw),k=Math.cos(v.yaw)
  const along=dx*s+dz*k,side=Math.abs(dx*k-dz*s),turn=c.yaw-v.yaw
  const drift=Math.sin(turn),angle=Math.abs(Math.atan2(drift,Math.cos(turn)))
  const departure=Math.max((angle-.15)/.22,(Math.abs(c.speed*drift)-1.4)/1.8,-c.speed,
    (side-v.width*.5-.75)/.6,(Math.abs(c.y-v.y)-.45)/.45,
    (v.length*.5+.6-along)/.6,(along-12)/4)
  return 1-MathUtils.smoothstep(departure,0,1)
}

// A fragment between the camera and the bumper casts a ray onto the
// saloon's tail. Preserve the bike outside that silhouette, including
// its wheels on the road. The lamps need a clearer view than the
// rear glass. Keep the helmet legible and feather over 7 cm, using the
// same screen pixels on every surface.
function webgl(m:Material,matrix:Matrix4,strength:{value:number}){
  const vertex='#include <project_vertex>',clip='#include <clipping_planes_fragment>'
  m.customProgramCacheKey=()=>'rear-scooter-2'
  m.onBeforeCompile=shader=>{
    shader.uniforms.toBumper={value:matrix}
    shader.uniforms.rearFade=strength
    shader.vertexShader='varying vec3 scooterView;\n'+shader.vertexShader.replace(vertex,vertex+'\n scooterView=mvPosition.xyz;')
    shader.fragmentShader='varying vec3 scooterView; uniform mat4 toBumper; uniform float rearFade;\n'+shader.fragmentShader.replace(clip,clip+`
      vec3 eye=toBumper[3].xyz;
      if(eye.z<0.0){
        vec3 ray=mat3(toBumper)*scooterView;
        if(ray.z>0.0 && ray.z< -eye.z){
          vec2 p=eye.xy-ray.xy*(eye.z/ray.z);
          float width=.850-.32*clamp((p.y-1.10)/.9,0.,1.);
          float edge=min(width-abs(p.x),min(p.y-.385,1.98-p.y));
          float fade=.90-.36*smoothstep(.94,1.18,p.y);
          float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(noise<rearFade*min(fade,edge*13.0))discard;
        }
      }`)
  }
}
function webgpu(t:Nodes,matrix:Matrix4){
  const strength=t.uniform(1)
  const bumper=t.uniform(matrix),eye=bumper.mul(t.vec4(0,0,0,1)),ray=bumper.mul(t.vec4(t.positionView,0))
  const p=eye.xy.sub(ray.xy.mul(eye.z.div(t.max(.00001,ray.z))))
  const width=t.float(.850).sub(t.clamp(p.y.sub(1.10).div(.9),0,1).mul(.32))
  const edge=t.min(width.sub(t.abs(p.x)),t.min(p.y.sub(.385),t.float(1.98).sub(p.y)))
  const fade=t.float(.90).sub(t.smoothstep(.94,1.18,p.y).mul(.36))
  const pixel=t.vec2(t.screenCoordinate.x,t.screenSize.y.sub(t.screenCoordinate.y)).floor()
  const noise=t.fract(t.fract(t.dot(pixel,t.vec2(.06711056,.00583715))).mul(52.982))
  const maskNode=ray.z.lessThanEqual(0).or(ray.z.greaterThanEqual(eye.z.negate()))
    .or(noise.greaterThanEqual(t.min(fade,edge.mul(13.0)).mul(strength)))
  const maskShadowNode=t.bool(true)
  return {strength,maskNode,maskShadowNode}
}

export class RearScreen{
  private car?:Saloon
  private readonly matrix=new Matrix4()
  private readonly view=new Matrix4()
  private readonly nodes?:Nodes
  constructor(t?:Nodes){this.nodes=t}
  clear(){this.matrix.elements[14]=0;this.car=undefined}
  coverage(rider:Rider){return this.car&&this.matrix.elements[14]<0?followingWeight(this.car,rider):0}
  validate(camera:Camera){
    // A door transition or arrival preheat can move the same eye after
    // the boom update. Never cut a hole through the old projection.
    if(this.matrix.elements[14]<0&&!this.view.equals(camera.matrixWorld))this.clear()
  }
  show(camera:Camera,v:Saloon){
    this.car=v
    this.view.copy(camera.matrixWorld)
    const m=this.matrix.makeRotationY(-v.yaw),e=m.elements
    for(let i=0;i<3;i++)e[12+i]=-e[i]*v.x-e[4+i]*v.y-e[8+i]*v.z
    e[14]+=v.length*.5
    m.multiply(camera.matrixWorld)
    for(let j=0;j<16;j+=4)e[j]*=1.8/v.width
  }
  // Traffic and pedestrians normally share paint, clothing and helmets.
  // Isolate just this traffic rig. Restore before ownership or LOD changes.
  attach(root:Object3D){
    // A second rider may be peeling away while the first stays in lane.
    const gpu=this.nodes&&webgpu(this.nodes,this.matrix)
    const strength=gpu?.strength??{value:1}
    const slots:{mesh:Mesh;original:Material;local:Material}[]=[]
    root.traverse(mesh=>{
      if(!(mesh instanceof Mesh)||Array.isArray(mesh.material))return
      const original=mesh.material,local=original.clone()
      if(gpu)Object.assign(local,{maskNode:gpu.maskNode,maskShadowNode:gpu.maskShadowNode})
      else webgl(local,this.matrix,strength)
      mesh.material=local
      slots.push({mesh,original,local})
    })
    // Retain the five shader instances until the ordinary LOD handoff.
    // A rider turning across a lane restores all original materials now.
    let enabled=true
    return {screen:this,setFade(amount:number){
      strength.value=amount
      const value=amount>0
      if(value===enabled)return
      for(const {mesh,original,local} of slots){
        if(mesh.material===(enabled?local:original))mesh.material=value?local:original
      }
      enabled=value
    },release(){
      for(const {mesh,original,local} of slots){
        if(mesh.material===local)mesh.material=original
        local.dispose()
      }
      slots.length=0
    }}
  }
}

export function rearScreen(camera:Camera,t?:Nodes){
  let screen=screens.get(camera)
  if(!screen){screen=new RearScreen(t);screens.set(camera,screen)}
  else screen.validate(camera)
  return screen
}
