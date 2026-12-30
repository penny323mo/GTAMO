// One pilot per run, starting inside the stopped B1 car. Read only the
// public diagnostic projection. No camera, clock, traffic or pose writes.
export function serviceDriver(){
  // Initial loading and menu time vary. Yield at B1 until the first bus
  // departs and avoid merging alongside the next simulated lane arrivals.
  const gaps=[[0,13],[13.6,17.2],[28.6,32.8],[57,64.6],[94.1,113.6],[126,135.5],[173,190.4]]
  const wrap=q=>Math.atan2(Math.sin(q),Math.cos(q))
  let previous,go,away=false,turning=false,braking=false,last
  return d=>{
    const {age,heading,speed,x,z}=d
    if(![age,heading,speed,x,z].every(Number.isFinite)||d.drive!==undefined&&d.drive!=='car'||
      d.streetPlay?.curb!==undefined&&d.streetPlay.curb!==6601)throw Error('Expected B1 driving diagnostics')
    if(go===undefined){
      if(Math.hypot(x-35.295,z+6.099)>.4||Math.abs(speed)>.1)throw Error('Start stationary in the B1 bay')
      go=gaps.find(([a,b])=>age>=a&&age<b)?.[1]??age
    }
    if(age<go)return new Set(['Space'])
    // Look before pulling out, when the caller can report the near lane.
    if(!away&&d.clear===false)return new Set(['Space'])
    away=true
    if(previous&&age===previous.age)return new Set(last)
    if(previous&&age<previous.age)throw Error('Driving clock changed')
    const dt=Math.max(1/60,Math.min(.22,age-(previous?.age??age-.1)))
    const rate=previous?wrap(heading-previous.heading)/dt:0
    previous={age,heading}
    const keys=new Set()
    last=keys
    // Estimate the remaining arm of a 5.05 m turn from measured heading
    // and yaw rate. Release the steering early to allow for its return time.
    if(x>71&&x+5.05*Math.cos(heading)-.93*rate+dt*.6*speed>=73.53)turning=true
    // At 12 m/s² a full brake needs v²/24 metres plus observation lag.
    if(turning&&z<=-6.53+speed**2/24+Math.max(0,speed*dt*.55))braking=true
    if(braking)return keys.add('Space')
    if(turning&&z< -4.42&&speed>2.55)keys.add('Space')
    else if(speed<(turning&&z< -4.55?1.22:2.84))keys.add('w')
    if(z< -5.58&&!turning)return keys
    const yaw=turning?Math.PI:Math.PI/2+Math.atan2(z+1.77,5)
    const error=wrap(yaw-heading)-rate*.115
    if(Math.abs(error)>(!turning&&x>61?.048:.019)+.1*dt)keys.add(error>0?'a':'d')
    return keys
  }
}

function changes(held,want){
  const result=[]
  for(const key of held)if(!want.has(key))result.push(['up',key])
  for(const key of want)if(!held.has(key))result.push(['down',key])
  return result
}

// For a Playwright caller already in the car. Read back the garage UI
// separately. Reaching the ramp does not prove that a repair was charged.
export async function driveToService(page,read,{interval=75,timeout=90000}={}){
  const driver=serviceDriver(),held=new Set()
  const end=Date.now()+timeout
  let start
  try{
    while(Date.now()<end){
      const d=await read()
      start??=d.age
      if(d.age-start>45)throw Error('Service route exceeded 45 simulation seconds')
      const want=driver(d)
      if(d.x>74&&d.z< -5.8&&Math.abs(d.speed)<.001&&want.has('Space'))return d
      for(const [action,key] of changes(held,want)){
        if(action==='down')held.add(key)
        await page.keyboard[action](key)
        if(action==='up')held.delete(key)
      }
      await page.waitForTimeout(interval)
    }
    throw Error('Service route timed out')
  }finally{
    await Promise.all([...held].map(key=>page.keyboard.up(key)))
  }
}
