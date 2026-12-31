/** Original study of Parque Dr. Carlos d'Assumpção. See design/nape-garden.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {freeGroup} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form} from './furnish-form.ts'
import {entrance} from './plaza-entry.ts'
import {decks} from './plaza-deck.ts'
import {greenery} from './plaza-green.ts'
import {waterGarden} from './plaza-water.ts'
import {eastGarden} from './plaza-garden.ts'
import {gardenShade} from './plaza-garden-ground.ts'
import {plazaArcades} from './plaza-arcades.ts'
import {gardens} from './plaza-walk.ts'
import {groundUV} from './plaza-stone.ts'

export function createPlaza(){
 const root=new Group(),colliders:Obstacle[]=[]
 root.name='宋玉生公園 · Parque Dr. Carlos d’Assumpção'
 const metal=new Form(),glass=new Form()
 const planting=greenery(root,colliders),updateWater=waterGarden(root,metal)
 const gates=entrance(glass,colliders)
 const stone=gardens(root,metal,glass,colliders,planting)
 plazaArcades(root,metal,glass,colliders)
 const garden=eastGarden(root,metal,glass,colliders)
 stone.aoMap=garden.red.material.aoMap=gardenShade(planting,colliders)
 const bridge=new Mesh(groundUV(decks(metal,colliders).geometry()),stone)
 bridge.name='park · crossings';bridge.receiveShadow=true;bridge.castShadow=true
 const rails=new Mesh(metal.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.633,metalness:.266}))
 rails.name='park · railings and furniture';rails.castShadow=true;rails.receiveShadow=true
 const light=new Mesh(glass.geometry(),new MeshStandardMaterial({vertexColors:true,emissive:0xffce85,roughness:.22}))
 light.name='park · lamp glass'
 root.add(bridge,rails,light,gates)
 let released=false
 return Object.assign(root,{
  colliders,
  update(camera:Vector3,night:number,wet:number,time=performance.now()*.001){
   if(released)return
   const d=Math.hypot(camera.x+186,Math.max(0,Math.abs(camera.z-35)-184))
   root.visible=d<805
   if(!root.visible)return
   rails.visible=d<252
   rails.castShadow=d<75
   rails.material.roughness=.633-.29*wet
   light.visible=d<273;light.material.emissiveIntensity=.064+night*2.3
   stone.roughness=.893-.51*wet
   gates.visible=Math.hypot(camera.x+185.45,camera.z-142)<218
   gates.material.roughness=.58-.34*wet
   garden.update(camera.x,camera.z,wet)
   planting.update(camera.x,camera.z,night)
   updateWater(camera.x,camera.z,time,wet,night)
  },
  dispose(){
   if(released)return
   released=true
   freeGroup(root);root.clear()
  },
 })
}
