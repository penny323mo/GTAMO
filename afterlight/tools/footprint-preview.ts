// Focused street fixture. The shipped game has its own traffic, pedestrian, weather and UI layers.
import * as T from 'three';
import { createFootprintBlock, type MappedRoad, type MappedBuilding } from '../src/city/footprint.ts';
interface District { buildings: MappedBuilding[]; roads: MappedRoad[] }
const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.setSize(1100, 640, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
document.body.style.cssText = 'margin:0;overflow:hidden';
document.body.replaceChildren(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(64, 1100/640, 0.16, 900);
const sky = new T.HemisphereLight(0xb4d6ff, 0xedad8d, 1.5);
const key = new T.DirectionalLight(0xffefd9, 2.4);
key.position.set(68,95,45);
key.target.position.set(0,0,0);
key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera, {left:-75,right:75,top:70,bottom:-60,far:260,near:1});
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = 0.018;
key.shadow.bias = -0.00032;
key.castShadow = true;
scene.add(sky,key,key.target);
const ground = new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),
  new T.MeshStandardMaterial({color:0xb2a99a,roughness:0.84}));
ground.position.y = -0.012;
ground.receiveShadow = true;
scene.add(ground);
let block: ReturnType<typeof createFootprintBlock>;
let district: District;

function prepare(input: District) {
  district = input;
  const vertices: number[] = [];
  for (const road of district.roads) {
    if (road.tunnel || road.bridge) continue;
    for(let i=1;i<road.points.length;i++) {
      const [ax,az] = road.points[i-1]!, [bx,bz] = road.points[i]!;
      const len = Math.hypot(bx-ax,bz-az);
      if(len < 0.01) continue;
      const dx=(bz-az)/len*(road.width ?? 6)/2, dz=(ax-bx)/len*(road.width ?? 6)/2;
      vertices.push(ax+dx,0,az+dz, ax-dx,0,az-dz, bx+dx,0,bz+dz,
        ax-dx,0,az-dz, bx-dx,0,bz-dz, bx+dx,0,bz+dz);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  g.computeVertexNormals();
  const mesh = new T.Mesh(g,new T.MeshStandardMaterial({color:0x44494f,side:T.DoubleSide,roughness:0.79}));
  mesh.receiveShadow=true;
  scene.add(mesh);
  renderer.render(scene,camera);
  return {...renderer.info.memory};
}

function mount() {
  const then = performance.now();
  block = createFootprintBlock(district.buildings,district.roads,{x:0,z:0,y:1.92});
  const elapsed = performance.now() - then;
  scene.add(block);
  return {elapsed, solids:block.solids.length, colliders:block.colliders.length, shops:block.shops.length};
}

function show(preset: string) {
  const night = preset.includes('night');
  const high = preset.includes('high');
  const reverse = preset.includes('west');
  const square = preset.includes('court');
  if(high) {
    camera.position.set(-105,144,122);
    camera.lookAt(17,0,0);
  } else if(reverse) {
    camera.position.set(5.6,1.91,-4.3);
    camera.lookAt(-34,6.4,-14);
  } else if(square) {
    camera.position.set(-45,1.86,3.91);
    camera.lookAt(-12,5.1,10);
  } else {
    camera.position.set(1.2,2.35,1.45);
    camera.lookAt(37,6.8,-7.5);
  }
  sky.color.setHex(night ? 0x99c5ff : 0xc6dcff);
  sky.groundColor.setHex(night ? 0xf3a3a6 : 0xf3b98b);
  sky.intensity = night ? 0.54 : 1.45;
  key.intensity = night ? 0.45 : 2.55;
  key.color.setHex(night ? 0x8ea6ff : 0xffdfbf);
  scene.background = new T.Color(night ? 0x122748 : 0xa5c9e2);
  scene.fog = new T.Fog(scene.background,high ? 180 : 55,high ? 460 : 245);
  const begin = performance.now();
  block.update?.(camera.position,night ? 1 : 0);
  const afterUpdate = performance.now();
  renderer.render(scene,camera);
  const afterSubmit = performance.now();
  const info = renderer.info;
  return {preset, updateMs:afterUpdate-begin, submitMs:afterSubmit-afterUpdate, calls:info.render.calls,
    triangles:info.render.triangles, geometry:info.memory.geometries, textures:info.memory.textures};
}

function unmount() {
  scene.remove(block); block.dispose();
  renderer.render(scene,camera);
  return {...renderer.info.memory};
}

function finish() { renderer.dispose(); }
Object.assign(window,{prepare,mount,show,unmount,finish});
