import {BoxGeometry,CanvasTexture,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three'
import {createVehicle} from './vehicle.ts'

/** Livery in the manner of a Macau patrol car: white body, blue band, the
 * bilingual word on both flanks and a blue light bar. An original drawing,
 * without the force's crest. */
function band(){
  const c=document.createElement('canvas');c.width=1024;c.height=128
  const g=c.getContext('2d')!
  g.fillStyle='#143f93';g.fillRect(0,18,1024,92)
  g.fillStyle='#f4c531';g.fillRect(0,10,1024,8);g.fillRect(0,110,1024,8)
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  g.font='800 70px "PingFang TC","Noto Sans TC",Arial,sans-serif'
  g.fillText('警察',330,66);g.font='800 66px Arial,sans-serif';g.fillText('POLÍCIA',640,68)
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}
let shared:{paint:MeshStandardMaterial;plane:PlaneGeometry;bar:BoxGeometry;lamp:BoxGeometry;base:MeshStandardMaterial}|undefined
export function createPatrolCar(){
  const car=createVehicle('car',0xe9edf0)
  shared??={paint:new MeshStandardMaterial({map:band(),roughness:.42,metalness:.1}),plane:new PlaneGeometry(1.86,.235),
    bar:new BoxGeometry(1.16,.05,.27),lamp:new BoxGeometry(.46,.1,.23),base:new MeshStandardMaterial({color:0x20262e,roughness:.6})}
  const kit=new Group(),lamps=[0,1].map(()=>new MeshBasicMaterial({color:0x0c2a7a,toneMapped:false}))
  for(const s of [-1,1]){
    const side=new Mesh(shared.plane,shared.paint);side.position.set(s*.925,.67,0);side.rotation.y=s*Math.PI/2;kit.add(side)
    const lamp=new Mesh(shared.lamp,lamps[s<0?0:1]);lamp.position.set(s*.32,1.515,-.2);kit.add(lamp)
  }
  const base=new Mesh(shared.bar,shared.base);base.position.set(0,1.455,-.2);kit.add(base)
  car.root.add(kit)
  const dispose=car.dispose
  return {...car,
    /** Alternate double flashes while the siren runs. */
    beacon(time:number,on:boolean,night:number){
      const beat=time*2.6%1
      for(const [i,m] of lamps.entries()){
        const p=(beat+i*.5)%1,lit=on&&(p<.13||p>.2&&p<.33)
        m.color.setRGB(lit?.35:.02,lit?.75:.06,lit?2.6+night*2:.28)
      }
    },
    dispose(){for(const m of lamps)m.dispose();dispose()}}
}
export type PatrolCar=ReturnType<typeof createPatrolCar>
