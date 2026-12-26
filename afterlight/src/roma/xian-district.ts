import {Group,Vector3} from 'three'
import type {Building} from '../world/types.ts'
import {Library,edge} from './sightline-kit.ts'
import {finishes} from './xian-finish.ts'
import {tower} from './xian-tower.ts'
import {arcade} from './xian-arcade.ts'

/** OSM © OpenStreetMap contributors, ODbL 1.0. See design/roma-xian.md.
 * Never substitute an adjacent building if the office is out of the source. */
export const xianIds:number[]=[192179981]
// OSM can change a way’s first node or winding without changing the site.
// Use the north-west anchor, then walk east along London. Reject a changed
// footprint until the storefronts and street clearance can be recalibrated.
function plate(b:Building){
  const p=b.points
  if(b.id!==xianIds[0]||p.length!==8||b.height!==91.4||b.levels!==23||
    !p.every(([x,z])=>Number.isFinite(x+z)&&x>90&&x<132&&z>87&&z<143))return
  const start=p.reduce((lo,q,i)=>q[1]<p[lo][1]?i:lo,0)
  const step=p[(start+1)%8][1]<90?1:-1
  const ring=p.map((_,i)=>p[(start+8+i*step)%8])
  const anchors=[[92.18,87.66],[103.94,87.95],[124.93,88.45],[131.28,88.61],
    [130.35,133.44],[130.17,142.34],[119.28,142.07],[91.07,141.39]]
  if(!ring.every(([x,z],i)=>Math.hypot(x-anchors[i][0],z-anchors[i][1])<.2))return
  return {ring,height:b.height,levels:b.levels}
}
export function createXianDistrict(buildings:Building[]){
  const root=new Group(),lib=new Library(),sample=new Vector3()
  root.name='roma:xian'
  const candidate=buildings.find(b=>b.id===xianIds[0])
  const towerSite=candidate&&plate(candidate)
  let finish:ReturnType<typeof finishes>|undefined
  if(towerSite){
    const {ring}=towerSite
    const faces=[edge(ring[5],ring[3]),edge(ring[3],ring[0]),edge(ring[0],ring[7]),edge(ring[7],ring[5])]
    const layer=(name:string)=>{
      const group=new Group();group.name='xian:'+name;root.add(group)
      return lib.batch(group,'museum')
    }
    const kit={body:layer('outline'),medium:layer('curtain'),close:layer('arcade')}
    tower(kit,faces,ring,towerSite.height,towerSite.levels)
    arcade(kit,faces)
    lib.finish()
    finish=finishes(kit,faces,lib)
  }
  let disposed=false
  return Object.assign(root,{
    colliders:lib.colliders,
    update(camera:Vector3,night:number,wet:number){
      if(disposed||!towerSite)return
      const d=Math.hypot(Math.max(0,91-camera.x,camera.x-131.3),Math.max(0,87.6-camera.z,camera.z-142.4),camera.y*.5)
      for(let i=1;i<=2;i++){
        const layer=root.children[i];layer.visible=d<(i===1?218:68)+(layer.visible?7:0)
      }
      // Library's civic haze model measures radius from its canonical museum
      // site. Supply the actual distance to this independent office footprint.
      lib.weather(sample.set(165+d,0,0),night,wet)
      finish?.update(night,wet)
    },
    dispose(){
      if(disposed)return
      disposed=true;root.removeFromParent();finish?.dispose();lib.release(root)
    },
  })
}
