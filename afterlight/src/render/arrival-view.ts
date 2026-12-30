import {Vector3,Vector4,type Group,type Object3D} from 'three'
import type {Display} from './engine.ts'

// Some off-axis street batches need distinct colour/alpha shader variants.
// Keep opt-ins weak: rebuilding a district cannot retain its old objects.
const variants=new WeakSet<Object3D>()
export function warmOnArrival(...meshes:Object3D[]){
  for(const mesh of meshes)variants.add(mesh)
}

// Keep the same scene, camera, lights, framebuffer and sample count as the
// real draw. Include shadow and drivable-car variants on both backends.
// Restrict coverage to one logical pixel while the loading screen is up.
export function prepareArrivalView({renderer,camera,scene,finish}:Pick<Display,'renderer'|'camera'|'scene'>&Partial<Pick<Display,'finish'>>,
    focus:Vector3,visit:(nearCars?:boolean)=>void,drive?:Group){
  const clip=renderer.getScissor(new Vector4()),enabled=renderer.getScissorTest()
  const position=camera.position.clone(),angle=camera.quaternion.clone(),fov=camera.fov
  const offset=position.clone().sub(focus),up=new Vector3(0,1,0)
  try{
    // Queue programs against the live lights, without changing visibility,
    // rendering extra geometry, or blocking on a compile of the entire city.
    if('isWebGLRenderer' in renderer&&renderer.isWebGLRenderer){
      scene.traverse(mesh=>{if(variants.has(mesh))renderer.compile(mesh,camera,scene)})
    }
    renderer.setScissorTest(true)
    renderer.setScissor(0,0,1,1)
    camera.fov=Math.max(fov,2*Math.atan(Math.tan(63*Math.PI/180)/camera.aspect)*180/Math.PI)
    camera.updateProjectionMatrix()
    if(drive){
      drive.position.copy(focus)
      scene.add(drive)
    }
    for(const turn of [Math.PI,Math.PI/2,-Math.PI/2]){
      camera.position.copy(offset).applyAxisAngle(up,turn).add(focus)
      camera.lookAt(focus)
      camera.updateMatrixWorld()
      // WebGPU needs the parked morph and shadow variants from the
      // first depth pass. The drivable sample uses a different pipeline.
      visit(turn===Math.PI&&'isWebGPURenderer' in renderer&&renderer.isWebGPURenderer)
      if(finish?.post)finish.render()
      else renderer.render(scene,camera)
      // The WebGL shadow pass precedes the first light-state update. Its
      // second draw needs the depth programs for the settled lights, too.
      if(turn!==Math.PI||!('isWebGLRenderer' in renderer&&renderer.isWebGLRenderer))
        drive?.removeFromParent()
    }
  }finally{
    drive?.removeFromParent()
    renderer.setScissor(clip)
    renderer.setScissorTest(enabled)
    camera.position.copy(position)
    camera.quaternion.copy(angle)
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    visit()
  }
}
