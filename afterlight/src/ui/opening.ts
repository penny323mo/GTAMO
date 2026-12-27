const stages=['renderer','model','city','surface','save','physics','roads','scene','district','frame'] as const
type Stage=typeof stages[number]

// Count completed startup work. A repeat view from the streaming worker is not a new stage.
export function trackOpening(publish:(percent:number)=>void){
  const completed=new Set<Stage>()
  publish(0)
  function done(stage:Stage){
    if(completed.has(stage))return
    completed.add(stage)
    publish(Math.round(100*completed.size/stages.length))
  }
  async function wait<T>(stage:Stage,task:Promise<T>){
    const result=await task
    done(stage)
    return result
  }
  return {done,wait}
}

// A reload during the very first installation can strand WebKit's installing
// worker with no cache. Let the in-flight transaction finish first. A stalled
// server must never trap a player on the error screen.
export async function retryAfterInstall(installation:Promise<void>,reload:()=>void,limit=2400){
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
    await Promise.race([installation.catch(()=>{}),new Promise<void>(ok=>{timer=setTimeout(ok,limit)})])
  }finally{
    clearTimeout(timer)
    reload()
  }
}
