export function chronometre(){
  const start=performance.now()
  return ()=>Math.round(performance.now()-start)
}
