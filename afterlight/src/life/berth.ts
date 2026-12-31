type Spot={x:number;y:number;z:number;yaw:number}
type Body={x:number;z:number;yaw:number;width?:number;length?:number}

/** Whether a standing person, at the given point, meets nothing solid. */
type Open=(x:number,y:number,z:number)=>boolean
const inside=(b:Body,x:number,z:number,room:number)=>{
  const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw)
  return Math.abs(dx*s+dz*c)<(b.length??4.5)/2+room&&Math.abs(dx*c-dz*s)<(b.width??1.8)/2+room
}
function free(p:Spot,from:number,to:number,open:Open,bodies:readonly Body[]){
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  for(let f=from;f<=to;f+=.55)for(const g of [-.95,-.32,.32,.95]){
    const x=p.x+c*g+s*f,z=p.z-s*g+c*f
    if(!open(x,p.y,z)||bodies.some(b=>inside(b,x,z,.22)))return false
  }
  return true
}
/** A car left for the player must be able to drive off again. Take the spot
 * it stopped on if there is a way out ahead, or the nearest one that has it:
 * a little along the street, a lane across, or facing the other way. */
export function berth(at:Spot,open:Open,bodies:readonly Body[]):Spot{
  const s=Math.sin(at.yaw),c=Math.cos(at.yaw)
  const shifts:[number,number][]=[[0,0]]
  for(const far of [2,4,6,9,12])for(const across of [0,-2,2,-3.6,3.6])shifts.push([across,-far],[across,far])
  shifts.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
  for(const [g,f] of shifts)for(const turn of [0,Math.PI]){
    const p={x:at.x+c*g+s*f,y:at.y,z:at.z-s*g+c*f,yaw:at.yaw+turn}
    if(free(p,-2.4,9,open,bodies))return p
  }
  return at
}
/** The first of these places a car can stand on and pull well away from. */
export const onward=<T extends Spot>(spots:readonly T[],open:Open,bodies:readonly Body[])=>spots.find(p=>free(p,-2.6,16,open,bodies))
/** A place to stand that is clear of walls and of every car. */
export const standing=(x:number,y:number,z:number,open:Open,bodies:readonly Body[])=>open(x,y,z)&&!bodies.some(b=>inside(b,x,z,.5))

type Place={x:number;z:number}
/** The nearest corner with the fewest vehicles about, or nothing when it is quiet enough here. */
export function calmest(here:Place,corners:Iterable<Place>,cars:readonly Place[]){
  const about=(p:Place)=>cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<26).length
  if(about(here)<3)return
  let best:Place|undefined,least=about(here)*40-20
  for(const p of corners){const score=about(p)*40+Math.hypot(p.x-here.x,p.z-here.z)*.4;if(score<least){least=score;best=p}}
  return best
}
