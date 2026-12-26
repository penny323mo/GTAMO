import * as T from 'three';
import {WebGPURenderer} from 'three/webgpu';
import {createFootprintBlock,type MappedBuilding,type MappedRoad} from '../src/city/footprint.ts';
interface View { buildings:MappedBuilding[]; roads:MappedRoad[]; x:number; z:number }
interface Request { backend:'webgl'|'webgpu'; views:View[]; width:number; height:number }
type Block = ReturnType<typeof createFootprintBlock>;
function signAtlas(b:Block) {
  let texture:T.Texture|undefined;
  b.traverse(o=>{
    if (o instanceof T.Mesh && o.material.map?.isCanvasTexture) texture=o.material.map;
  });
  return texture;
}
async function run(input:Request) {
  const canvas = document.createElement('canvas');
  document.body.replaceChildren(canvas);
  document.body.style.cssText='margin:0;overflow:hidden';
  const useGPU = input.backend==='webgpu';
  const renderer = useGPU ? new WebGPURenderer({canvas,antialias:true,powerPreference:'high-performance'}) :
    new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  if (renderer instanceof WebGPURenderer) await renderer.init();
  const actual = renderer instanceof WebGPURenderer ?
    ((renderer.backend as {isWebGPUBackend?: boolean}).isWebGPUBackend ? 'WebGPU' : 'WebGL2 via WebGPURenderer') : 'WebGL2';
  renderer.setSize(input.width,input.height,false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.info.autoReset=false;
  const scene = new T.Scene();
  scene.background = new T.Color(0x253552);
  scene.fog = new T.Fog(0x273547,55,192);
  const camera = new T.PerspectiveCamera(62,input.width/input.height,0.14,520);
  const lamp = new T.DirectionalLight(0x9ab9fe,0.9);
  lamp.position.set(43,45,17);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(512,512);
  Object.assign(lamp.shadow.camera,{left:-30,right:30,top:32,bottom:-32,near:0.5,far:170});
  lamp.shadow.camera.updateProjectionMatrix();
  const base = new T.Mesh(new T.PlaneGeometry(1100,1100).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x494649}));
  base.position.y=-0.012;
  base.receiveShadow=true;
  scene.add(lamp,lamp.target,new T.HemisphereLight(0xabcaff,0xc59ba7,0.79),base);
  const memory = () => {
    const stats=renderer.info.memory;
    return {geometries:stats.geometries,textures:stats.textures,
      attributes:'attributes' in stats?stats.attributes:undefined, bytes:'total' in stats?stats.total:undefined};
  };
  const draw = async () => {
    renderer.info.reset();
    renderer.render(scene,camera);
    await new Promise<void>(ok=>requestAnimationFrame(()=>ok()));
  };
  camera.position.set(0,1.88,1.6);
  camera.lookAt(30,5,-6);
  await draw();
  const baseline=memory();
  const runs=[];
  let current:Block|undefined;
  let atlas:T.Texture|undefined;
  let shared = true;
  let releases = 0;
  for(const view of input.views) {
    const previous=current;
    const then=performance.now();
    const next=createFootprintBlock(view.buildings,view.roads,{x:view.x,z:view.z});
    const buildMs=performance.now()-then;
    const nextAtlas=signAtlas(next);
    if(!atlas && nextAtlas) {
      atlas=nextAtlas;
      atlas.addEventListener('dispose',()=>{releases++;});
    }
    if(nextAtlas && nextAtlas!==atlas)shared=false;
    if(previous) {
      scene.remove(previous);
      previous.dispose();
      previous.dispose();
    }
    current=next;
    scene.add(next);
    const submits=[];
    for (let n=0;n<6;n++) {
      camera.position.set(view.x+Math.sin(n)*3,1.9+n*0.12,view.z+1.6);
      camera.lookAt(view.x+32,6.8,view.z-8);
      next.update(camera.position,0.95);
      const start=performance.now();
      await draw();
      submits.push(performance.now()-start);
    }
    const render=renderer.info.render;
    runs.push({x:view.x,z:view.z,buildMs,meshes:memory(),triangles:render.triangles,
      calls:'drawCalls' in render ? render.drawCalls : render.calls,submits,shopCount:next.shops.length,
      signReleases:releases});
  }
  const dispose = async () => {
    if(current) {
      scene.remove(current);
      current.dispose();
      current.dispose();
    }
    await draw();
    await draw();
    const report={releases,released:memory()};
    lamp.shadow.dispose();base.geometry.dispose();base.material.dispose();renderer.dispose();
    return report;
  };
  Object.assign(window,{closeFixture:dispose});
  return {actual,baseline,runs,shared,hasAtlas:Boolean(atlas)};
}
Object.assign(window,{runFixture:run});
