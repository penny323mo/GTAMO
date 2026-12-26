/** Minor lights, © OpenStreetMap contributors (ODbL). World X/Z, height over
 * the model sea, and light colour. Four unknown heights use an 8 m estimate.
 * Group names, source node ids and datum caveats are in design/straits.md. */
import {Form} from './furnish-form.ts'
import type {Crossing} from '../world/marine-roads.ts'
const red=0xd44931,green=0x258862,yellow=0xe4a336
type Mark=[number,number,number,number]
const marks:Record<Crossing,Mark[]>={
  carvalho:[[-991.87,652.59,9,green],[-1010.62,744.56,9,red],[-1133.16,635.12,9,green],[-1144.99,709.99,9,red]],
  amizade:[[1002.44,445.6,8,red],[1117.5,253.27,8,green],[703.52,1320.13,9,green],
    [675.78,1388.55,9,red],[662.67,1283.66,9,green],[634.93,1352.07,9,red]],
  saiVan:[[-2271.28,651.47,8,green],[-2263.07,814.14,8,red],[-2310.08,655.65,8,green],[-2301.86,818.31,8,red]],
  macau:[[1703.68,1506.52,8,red],[1825.67,1297.09,8,green],[1669.76,1452.95,8,red],[1768.88,1254.16,8,green],
    [1560.16,1906.36,9,yellow],[1447.16,2139.37,9,yellow],[1512.37,1886.99,9,yellow],[1406.3,2102.89,9,yellow]],
}
export function channelLights(body:Form,lights:Form,id:Crossing){
  for(const [x,z,h,colour] of marks[id]){
    const y=h-1.7
    body.column(x,z,[[-2.45,1.04],[-.14,.97],[.13,.84]],0x727574,6)
    body.pipe([x,.05,z],[x,y-.68,z],.44,.32,colour,6,false)
    for(const ratio of [.24,.63]){
      const level=y*ratio
      body.pipe([x,level,z],[x,level+.86,z],.436,.415,0xeee8d9,6,false)
    }
    body.column(x,z,[[y-.76,.38],[y-.54,.81],[y-.34,.81]],0xc2c4be,6)
    body.pipe([x,y-.34,z],[x,y+.06,z],.28,.27,colour,6)
    lights.pipe([x,y-.19,z],[x,y+.34,z],.37,.3,colour,6)
  }
}
