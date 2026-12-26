// Controlled camera and light fixture. Excluded from the game bundle.
import * as THREE from 'three';
import { createStreetBlock } from '../src/city/architecture.ts';

const canvas = document.createElement('canvas');
document.body.replaceChildren(canvas);
document.body.style.cssText = 'margin:0;overflow:hidden';
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
renderer.setSize(1100, 640, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 1100 / 640, 0.1, 600);
const block = createStreetBlock([
  {x: 6, z: 7, yaw: 0, width: 11.8, depth: 14, height: 18.5, seed: 12, style: 'arcade'},
  {x: 17, z: 7, yaw: 0, width: 9.9, depth: 14, height: 22.8, seed: 37, style: 'tenement'},
  {x: 27.2, z: 7, yaw: 0, width: 10.3, depth: 14, height: 14.8, seed: 64, style: 'pastel'},
  {x: 38.4, z: 7, yaw: 0, width: 12, depth: 14, height: 33.6, seed: 153, style: 'modern'},
]);
scene.add(block);
const pavement = new THREE.Mesh(new THREE.BoxGeometry(120, 0.24, 32),
  new THREE.MeshStandardMaterial({ color: 0xb3aba0, roughness: 0.82 }));
pavement.position.set(22, -0.12, 1.5);
pavement.receiveShadow = true;
scene.add(pavement);
const road = new THREE.Mesh(new THREE.BoxGeometry(120, 0.2, 64),
  new THREE.MeshStandardMaterial({color: 0x454955, roughness: 0.62}));
road.position.set(22, -0.23, 30);
road.receiveShadow = true;
scene.add(road);
const sun = new THREE.DirectionalLight(0xffefcf, 2.6);
sun.position.set(8, 28, 37);
sun.target.position.set(23, 6, 11);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {left:-30, right:30, top:28, bottom:-22, far:85, near:0.1});
sun.shadow.normalBias = 0.014;
sun.shadow.bias = -0.00024;
sun.shadow.camera.updateProjectionMatrix();
const sky = new THREE.HemisphereLight(0xcfddff, 0xf5bc8a, 1.4);
scene.add(sun, sun.target, sky);

function frame(preset: string) {
  const night = preset.includes('night');
  const close = preset.includes('close');
  if (close) {
    camera.position.set(20.5, 1.73, 20.2);
    camera.lookAt(11, 4.4, 13.5);
  } else {
    camera.position.set(29, 4.8, 42);
    camera.lookAt(21, 8.5, 12);
  }
  sky.color.setHex(night ? 0x8fb8ff : 0xcfddff);
  sky.groundColor.setHex(night ? 0xd9aaac : 0xf5bc8a);
  sky.intensity = night ? 0.48 : 1.35;
  sun.color.setHex(night ? 0x8daaff : 0xffefcf);
  sun.intensity = night ? 0.45 : 2.5;
  scene.background = new THREE.Color(night ? 0x182b49 : 0xb4d6eb);
  block.update(camera.position, night ? 1 : 0);
  renderer.render(scene, camera);
  const info = renderer.info;
  return {preset, calls: info.render.calls, triangles: info.render.triangles,
    geometry: info.memory.geometries, textures: info.memory.textures};
}

function finish() {
  block.dispose();
  scene.remove(block);
  renderer.render(scene, camera);
  const after = {...renderer.info.memory};
  renderer.dispose();
  return after;
}
Object.assign(window, {showFacade: frame, finishFacade: finish});
