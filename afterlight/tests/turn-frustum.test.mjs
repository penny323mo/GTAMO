// Regression witness for the stationary northeast turn on Sun Yat-Sen.
// Query the same per-pass hook used by Three r188 WebGPU and WebGL2.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,DirectionalLight,Frustum,Matrix4,PerspectiveCamera,Texture,Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {HarbourLight} from '../src/render/harbour-light.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
import {createSouthYards} from '../src/roma/south-yards.ts'

const d=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
d.roads=refineMarineRoads(d.roads)
const {scenery}=napePreload(new CityIndex(d),gradedRoads(d.roads),d.roads.filter(isMarineRoad))
const eye=new Vector3(-447.56824737166636,.7530853421460129,258.27357409689404)
const focus=new Vector3(-445.1929494540927,1.2630560311009487,255.24045781804307)
const planeView=c=>new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),c.coordinateSystem,c.reversedDepth)
function worldBox(mesh,i){
 const transform=new Matrix4()
 mesh.getMatrixAt(i,transform)
 const bounds=new Box3().setFromBufferAttribute(mesh.geometry.attributes.position)
 return bounds.applyMatrix4(transform.premultiply(mesh.matrixWorld)).expandByScalar(.01)
}
for(const coordinates of [WebGPUCoordinateSystem,WebGLCoordinateSystem]){
 test('no offscreen palms or depot masts in the northeast turn or its sun shadow pass · '+coordinates,()=>{
   const texture=new Texture(),art={color:texture,normal:texture,arm:texture}
   texture.userData.sharedSurface=true
   const garden=createPublicWalks(scenery),yard=createSouthYards(scenery,{road:art,walk:art,slab:art})
   const sun=new HarbourLight(),key=new DirectionalLight()
   try{
     const camera=new PerspectiveCamera(59,594/368,.055,6200)
     camera.coordinateSystem=coordinates;camera.updateProjectionMatrix()
     camera.position.copy(eye);camera.lookAt(focus);camera.updateMatrixWorld(true)
     key.shadow.mapSize.set(1536,1536)
     Object.assign(key.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:236,coordinateSystem:coordinates})
     key.shadow.camera.updateProjectionMatrix()
     sun.paint(15.9+4.333333333333323/110,0,0);sun.aim(key,focus)
     key.target.updateMatrixWorld(true);key.updateMatrixWorld(true);key.shadow.updateMatrices(key)
     const main=planeView(camera),shadow=planeView(key.shadow.camera),wasted=[]
     for(const [root,name,count] of [[garden,'park · palm',10],[yard,'Zona B · mast and paired heads',67]]){
       root.update(eye,0,0);root.updateMatrixWorld(true)
       const mesh=root.getObjectByName(name)
       assert.ok(mesh?.visible&&mesh.castShadow&&mesh.frustumCulled)
       assert.equal(mesh.count,count)
       const boxes=Array.from({length:count},(_,i)=>worldBox(mesh,i))
       for(const [label,frustum] of [['main',main],['shadow',shadow]]){
         assert.ok(boxes.every(b=>!frustum.intersectsBox(b)),label+' fixture '+name)
         if(mesh.intersectsFrustum(frustum))wasted.push([label,name,count*mesh.geometry.index.count/3])
       }
       // Preserve the actual instances and allow the very same batch from the opposite view.
       const look=boxes[0].getCenter(new Vector3())
       camera.lookAt(look);camera.updateMatrixWorld(true)
       assert.equal(mesh.intersectsFrustum(planeView(camera)),true,'return view '+name)
       assert.equal(mesh.count,count)
     }
     assert.deepEqual(wasted,[])
   }finally{garden.dispose();yard.dispose();texture.dispose();sun.geometry.dispose();sun.clouds.dispose();key.dispose()}
 })
}
