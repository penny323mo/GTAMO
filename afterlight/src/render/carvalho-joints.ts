/** Road 22988070 owns both outside mitres, including when its neighbours
 * are streamed out. Positions from OpenStreetMap contributors, ODbL 1.0. */
import type {Road} from '../world/types.ts'
import type {Faces} from './geometry.ts'

export function carvalhoJoints(batch:Faces,bridge:Road,strip:Float32Array){
  if(bridge.id!==22988070||!bridge.bridge||bridge.width!==6.8||strip.length<14)return
  function join(i:number,node:number,x:number,z:number,nextX:number,nextZ:number){
    const end=i===0?0:strip.length-7,side=i===0?1:-1
    if(bridge.nodes.at(i)!==node||bridge.points.at(i)?.[0]!==x||bridge.points.at(i)?.[1]!==z||
       strip[end+1]!==0||strip[end+4]!==0)return
    // East edge of the actual WASM ribbon and of the outgoing road.
    const bx=strip[end+3]-x,bz=strip[end+5]-z
    const dx=nextX-x,dz=nextZ-z,length=Math.hypot(dx,dz)
    const ex=side*dz/length,ez=-side*dx/length
    const gap=side*(bx*ez-bz*ex)
    if(gap<=0||gap>.11||Math.abs(Math.hypot(bx,bz)-3.4)>.001)return
    // Sit just below the two asphalt surfaces. A 2 mm overlap at each
    // edge accommodates float32 rounding at both ends of the 2.4 km span.
    const pad=side*.002
    // Put the apex 5 cm into the opposite overlap, on its bisector.
    batch.polygon([[x-.025*(ex+bx/3.4),z-.025*(ez+bz/3.4)],[x+bx+pad*ez,z+bz-pad*ex],
      [x+3.4*ex-pad*ez,z+3.4*ez+pad*ex]],-.0095,2.05)
  }
  join(-1,8527090224,-930.64,-72.62,-922.2,-121)         // 1463993665
  join(0,247812353,-1367.19,2323.77,-1369.9,2336.63)     // 138278270
}
