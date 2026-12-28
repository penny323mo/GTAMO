/** 湖畔名門 · Torre Lago Panorâmico. Survey and gaps in design/roma/lakeview.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import type {Building} from '../world/types.ts'
import {Form} from './furnish-form.ts'
import {plan} from './lakeview-profile.ts'
import {lakeViewGlass} from './lakeview-glass.ts'
import {Curtain,wings} from './lakeview-wings.ts'
import {arcade} from './lakeview-plinth.ts'

const id=346900296
function verified(b:Building){
  return b.kind==='apartments'&&b.height===112.8&&b.heightSource==='height'&&b.base===0&&
    b.levels===null&&b.zh===''&&b.pt===''&&b.points.length===plan.length&&
    b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1])
}

export function createLakeView(buildings:readonly Building[]){
  const root=new Group(),claimed=new Set<number>()
  root.name='亞馬喇前地 · 湖畔名門'
  const colliders:ReturnType<typeof residentWalls>[number]['walls']=[]
  const site=buildings.filter(b=>b.id===id)
  const batches:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>[]=[]
  let curtain:MeshStandardMaterial|undefined,stone:MeshStandardMaterial|undefined,doors:MeshStandardMaterial|undefined
  let frames:Mesh|undefined,details:Mesh|undefined,released=false
  if(site.length&&site.every(verified)){
    claimed.add(id)
    colliders.push(...residentWalls([site[0]],claimed)[0].walls)
    const ribbon=new Curtain(),shell=new Form(),lobby=new Form(),metal=new Form(),fine=new Form()
    wings(ribbon,shell,metal,fine);arcade(shell,lobby,metal,fine)
    const add=(f:Form,name:string,roughness:number,metalness:number,shadow=false)=>{
      const material=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness})
      const m=new Mesh(f.geometry(),material)
      m.name='湖畔名門 · '+name;m.receiveShadow=true;m.castShadow=shadow
      root.add(m);batches.push(m)
      return m
    }
    curtain=add(ribbon,'曲面玻璃窗帶',.19,.45,true).material
    Object.assign(curtain,lakeViewGlass())
    curtain.emissive.setHex(0xffffff);curtain.emissiveIntensity=0
    stone=add(shell,'石柱、銀簷及弧形退台',.5,.23,true).material
    doors=add(lobby,'入口玻璃與藍色遮板',.26,.46,true).material
    doors.emissive.setHex(0xffdfaf);doors.emissiveIntensity=0
    frames=add(metal,'金屬框架與層間板',.37,.54)
    details=add(fine,'門具及通風百葉',.43,.47)
    frames.visible=details.visible=false
  }
  return Object.assign(root,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!curtain||!stone||!doors||!frames||!details)return
      const d=Math.hypot(camera.x+998.38,camera.z+329.37)
      frames.visible=d<(frames.visible?383:352);details.visible=d<(details.visible?183:156)
      curtain.roughness=.2-.092*wet;curtain.envMapIntensity=1.32-.57*night
      curtain.emissiveIntensity=night*1.14
      doors.roughness=.28-.11*wet;doors.emissiveIntensity=night*.095
      stone.roughness=.5-.155*wet
    },
    dispose(){
      if(released)return
      released=true
      curtain?.map?.dispose();curtain?.emissiveMap?.dispose()
      for(const m of batches){m.geometry.dispose();m.material.dispose()}
      batches.length=0;colliders.length=0;root.removeFromParent();root.clear()
    },
  })
}
