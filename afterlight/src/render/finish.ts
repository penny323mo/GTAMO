import {InstancedMesh,Mesh,MeshStandardMaterial,Object3D,OrthographicCamera,SkinnedMesh,Vector3,
  type DirectionalLight,type PerspectiveCamera,Color,type FogExp2,type Scene} from 'three'
import type {WebGPURenderer} from 'three/webgpu'
import {keepStill} from './still-shade.ts'

/** Tall, closed scenery that shades its street: walls, towers, decks. Not paving, glass or people. */
export function shades(o:Object3D):o is Mesh{
  if(!(o instanceof Mesh)||o instanceof SkinnedMesh||!o.visible)return false
  if(o instanceof InstancedMesh)return o.castShadow
  const m=o.material
  if(!(m instanceof MeshStandardMaterial)||m.transparent||m.alphaTest)return false
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  const {min,max}=o.geometry.boundingBox!
  return max.y-min.y>2.5&&Math.max(max.x-min.x,max.z-min.z)>3
}
/** Buildings were drawn without shadows. Let them take the shade of their neighbours.
 * A part marked `unshaded` stays out of it. */
export function receive(root:Object3D){
  root.traverse(o=>{
    if(o instanceof Mesh&&!(o instanceof SkinnedMesh)&&o.material instanceof MeshStandardMaterial&&!o.material.transparent&&!o.userData.unshaded)o.receiveShadow=true
  })
}
class Far extends Object3D{
  target=new Object3D()
  shadow:DirectionalLight['shadow']
  constructor(key:DirectionalLight,size:number,reach:number){
    super()
    this.name='far shade'
    this.shadow=key.shadow.clone() as DirectionalLight['shadow']
    this.shadow.mapSize.set(size,size)
    const c=this.shadow.camera as OrthographicCamera
    Object.assign(c,{left:-reach,right:reach,top:reach,bottom:-reach,near:1,far:900});c.updateProjectionMatrix()
    this.shadow.bias=-.0006;this.shadow.normalBias=2.4*reach/size;this.shadow.radius=1.4
    this.shadow.autoUpdate=false;this.shadow.needsUpdate=true
  }
}
const right=new Vector3(),rise=new Vector3(),up=new Vector3(0,1,0),aim=new Vector3()

/** A second shadow map covers the whole street. It is redrawn only after the player or sun has moved. */
export async function openFinish(renderer:WebGPURenderer,scene:Scene,camera:PerspectiveCamera,phone:boolean){
  const {RenderPipeline,TSL}=await import('three/webgpu')
  const {pass,shadow,renderOutput,vec3,float,luminance,mix,max,smoothstep,uniform,screenUV}=TSL
  // A phone gets the print curve alone. The renderer already copies its frame to the
  // screen through one tone-mapping pass, so grading there replaces that pass.
  const post=new URLSearchParams(location.search).get('finish')!=='0'
  const size=phone?1024:2048,reach=170
  let far:Far|undefined,key:DirectionalLight|undefined
  const last=new Vector3(Infinity,0,0),sun=new Vector3()
  let compile=()=>renderer.compileAsync(scene,camera)
  let pipeline:InstanceType<typeof RenderPipeline>|undefined
  const mood=uniform(0),damp=uniform(0)
  if(post){
    // Plain squared haze greys a street from two blocks on. Cubed, it leaves the
    // middle distance its colour and still closes before the last square of town.
    const thick=TSL.uniform(.0011).onRenderUpdate(()=>(scene.fog as FogExp2|null)?.density??.0011)
    const air=TSL.uniform(new Color(0xbfcfdb)).onRenderUpdate(()=>(scene.fog as FogExp2|null)?.color??new Color(0xbfcfdb))
    const depth=TSL.positionView.z.negate().max(0).mul(thick)
    ;(scene as unknown as {fogNode:unknown}).fogNode=TSL.fog(air,depth.mul(depth).mul(depth).negate().exp().oneMinus())
    const view=pass(scene,camera,{samples:4}),color=view.getTextureNode(),raw=color.rgb
    compile=()=>view.compileAsync(renderer)
    let lit=raw
    if(!phone){
      const {ao}=await import('three/examples/jsm/tsl/display/GTAONode.js')
      const shade=ao(view.getTextureNode('depth'),null as never,camera)
      shade.resolutionScale=.5;shade.radius.value=1.5;shade.thickness.value=1.2;shade.samples.value=12
      // Twelve samples leave a grain that reads as frost on pale cars. Smooth it along each surface.
      const {denoise}=await import('three/examples/jsm/tsl/display/DenoiseNode.js')
      const smooth=denoise(shade.getTextureNode(),{depth:view.getTextureNode('depth'),camera})
      smooth.normalPhi.value=12;smooth.luminancePhi.value=6
      const occ=smooth.getTextureNode().r
      // Occlusion belongs to sky light. Leave the brightest, sunlit surfaces mostly alone.
      const light=luminance(raw)
      lit=raw.mul(mix(mix(float(1),occ,.95),mix(float(1),occ,.45),smoothstep(.25,1.1,light))) as typeof raw
    }
    // Lit shop signs, chrome and white walls spill a little into the air of a humid street.
    const {bloom}=await import('three/examples/jsm/tsl/display/BloomNode.js')
    const glow=bloom(view.getTextureNode(),.16,.55,.85)
    glow.setResolutionScale(phone?.35:.5)
    const clean=new URLSearchParams(location.search).get('glow')==='0'
    const out=renderOutput(clean?lit:lit.add(glow.rgb)).rgb
    // Print curve. A humid delta afternoon: warm, a little faded, open shade.
    // Paint and signs keep their colour; sky blue and leaf green are what
    // turn a street into a toy. After dark the neon stays rich and cool.
    const l=luminance(out),curve=out.mul(out).mul(float(3).sub(out.mul(2)))
    const deep=mix(out,curve,smoothstep(.04,.42,l).mul(mood.mul(.02).add(.32)))
    const day=float(1).sub(mood)
    const blue=smoothstep(.02,.3,deep.b.sub(deep.r)),green=smoothstep(.02,.22,deep.g.sub(max(deep.r,deep.b)))
    const red=smoothstep(.16,.5,deep.r.sub(max(deep.g,deep.b)))
    const keep=float(1.0).sub(blue.mul(.24)).sub(green.mul(.24)).sub(red.mul(.16))
    const rich=mix(vec3(luminance(deep)),deep,mix(keep,float(1.08),mood))
    // Shade in these streets is lit by warm walls, not by blue sky. Rain takes that away.
    const tone=mix(mix(mix(clean?vec3(1.42,1.2,1.07):vec3(1.27,1.18,1.1),vec3(.98,1.01,1.04),damp),vec3(.965,.99,1.05),mood),mix(mix(clean?vec3(1.06,.995,.905):vec3(1.1,1.065,1.01),vec3(.93,.96,.985),damp),vec3(1.03,1.004,.965),mood),smoothstep(.12,.72,l))
    const lift=vec3(.012,.0115,.012).mul(day).mul(float(1).sub(smoothstep(0,.5,l)))
    const edge=screenUV.sub(.5).length()
    pipeline=new RenderPipeline(renderer)
    pipeline.outputColorTransform=false
    pipeline.outputNode=rich.mul(tone).add(lift).mul(float(1).sub(smoothstep(.45,.85,edge).mul(.07)))
  }
  return {
    get post(){return !!pipeline},
    kept:undefined as ReturnType<typeof keepStill>|undefined,
    /** Give the sun its second map. Must run before the first draw compiles the materials. */
    shade(light:DirectionalLight){
      key=light;far=new Far(light,size,reach)
      scene.add(far,far.target)
      const near=shadow(light),wide=shadow(far as never,far.shadow as never) as ReturnType<typeof shadow>&{renderShadow(frame:unknown):void}
      if(new URLSearchParams(location.search).get('still')!=='0')this.kept=keepStill(near as never,light)
      const draw=wide.renderShadow.bind(wide)
      wide.renderShadow=frame=>{
        const lent:Mesh[]=[]
        scene.traverseVisible(o=>{if(!o.castShadow&&shades(o)){o.castShadow=true;lent.push(o)}})
        try{draw(frame)}finally{for(const o of lent)o.castShadow=false}
      }
      ;(light.shadow as unknown as {shadowNode:unknown}).shadowNode=(near as unknown as {mul(n:unknown):unknown}).mul(wide)
    },
    /** Shaded streets are lit by the sky, so give them back what the plain sun used to leak. */
    get fill(){return far?1.42:1},
    /** direction points at the sun. */
    aim(direction:Vector3,at:Vector3,night:number,rain=0){
      mood.value=night;damp.value=rain
      if(!far||!key)return
      if(last.distanceToSquared(at)<144&&sun.distanceToSquared(direction)<.00012)return
      last.copy(at);sun.copy(direction)
      right.crossVectors(up,direction).normalize();rise.crossVectors(direction,right)
      const cell=2*reach/size,snap=(v:Vector3)=>Math.round(at.dot(v)/cell)*cell
      aim.copy(right).multiplyScalar(snap(right)).addScaledVector(rise,snap(rise)).addScaledVector(direction,at.dot(direction))
      far.target.position.copy(aim);far.position.copy(aim).addScaledVector(direction,440)
      far.updateMatrixWorld(true);far.target.updateMatrixWorld(true)
      far.shadow.needsUpdate=true
    },
    /** Build the street's shaders side by side while the loading screen still moves.
     * Drawing first would build over a hundred of them in one frozen frame. */
    async warm(focus:Vector3){
      const {position,quaternion,fov}=camera,home=position.clone(),angle=quaternion.clone(),wide=fov
      const jobs:Promise<unknown>[]=[]
      const began=performance.now()
      try{
        camera.fov=100
        for(let i=0;i<4;i++){
          position.copy(home).sub(focus).applyAxisAngle(up,i*Math.PI/2).add(focus)
          camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld()
          jobs.push(compile())
        }
      }finally{
        position.copy(home);quaternion.copy(angle);camera.fov=wide;camera.updateProjectionMatrix();camera.updateMatrixWorld()
      }
      await Promise.allSettled(jobs)
      performance.measure('street shaders',{start:began})
    },
    refresh(){if(far)far.shadow.needsUpdate=true},
    render(){if(pipeline)pipeline.render();else renderer.render(scene,camera)},
    dispose(){pipeline?.dispose();far?.shadow.dispose();far?.target.removeFromParent();far?.removeFromParent()},
  }
}
export type Finish=Awaited<ReturnType<typeof openFinish>>
