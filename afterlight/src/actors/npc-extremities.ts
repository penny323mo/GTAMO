import type {Point,Surface} from './mesh.ts'
import {tint,type Wardrobe} from './npc-palette.ts'
type Joints=Record<string,number>

/** Carry the palm on the wrist and curl the fingers on the existing grasp joint. */
export function hand(g:Surface,id:Joints,side:string,s:number,look:Wardrobe){
  const skin=look[3],palm=id['hand'+side],grip=id['grip'+side]
  g.bind(palm,id['elbow'+side])
  g.profile(skin,[
    [.789,.018,.036,.066,s*.255],[.803,.024,.043,.064,s*.254],
    [.833,.028,.041,.06,s*.252],[.864,.024,.034,.053,s*.25,.18],
    [.893,.026,.032,.046,s*.249,.72]
  ],8)
  g.bind(palm,grip)
  for(let i=0;i<4;i++){
    const z=.0355+i*.0198,r=[.0084,.0097,.01,.0093][i],tip=[.752,.743,.738,.744][i]
    g.profile(skin,[
      [tip,r*.51,r*.58,z+.005,s*.242,1],[tip+.008,r*.93,r*.9,z+.005,s*.248,1],
      [.778,r*1.06,r,z+.002,s*.255,.96],[.796,r*1.2,r*1.07,z,s*.255,.53],
      [.808,r*1.25,r*1.06,z,s*.254,.08]
    ],5)
  }
  g.bind(palm)
  g.profile(skin,[[.796,.006,.007,.107,s*.218],[.803,.01,.011,.108,s*.222],
    [.824,.014,.014,.097,s*.227],[.847,.014,.016,.082,s*.237]],6)
}

/** Keep the actual contact plane of the locomotion controller at y=0. */
export function trainer(g:Surface,id:Joints,side:string,s:number,look:Wardrobe){
  const [,trim,pants,,,,,style]=look
  const x=s*.097,base=0x141923,sole=style===2||style===6?0xd3c5ae:0xeee0c8
  const upper=tint(pants,0x131a26,.49),edge=tint(upper,sole,.17)
  g.bind(id['foot'+side])
  g.profile(base,[[0,.054,.13,.048,x],[.01,.06,.137,.049,x]],10)
  g.profile(sole,[[.009,.061,.138,.049,x],[.027,.062,.14,.048,x],[.034,.061,.137,.047,x]],10)
  g.profile(upper,[[.031,.061,.137,.047,x],[.055,.06,.132,.047,x],[.071,.057,.115,.036,x],
    [.084,.054,.097,.021,x],[.106,.051,.073,-.002,x],[.119,.048,.062,-.006,x]],10)
  for(const t of [-1,1]){
    const path:Point[]=[[x+t*.05,.071,-.027],[x+t*.058,.061,.02],[x+t*.056,.051,.078],[x+t*.049,.048,.116]]
    g.ribbon(t===s?trim:edge,path,[t,0,0],.0048,.0018)
  }
  for(const [y,z] of [[.096,.096],[.087,.116],[.079,.133]]){
    g.ribbon(sole,[[x-.024,y-.004,z-.007],[x,y,z],[x+.024,y-.004,z-.007]],[0,.7,.7],.00217,.00128)
  }
}
