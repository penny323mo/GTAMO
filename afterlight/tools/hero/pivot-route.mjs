import assert from 'node:assert/strict'

// Four continuous turns. Leave enough time either side of each reversal
// for the approach and heel strike to be seen from a single camera.
const cuts=[[0,.3,'快步折返'],[150,.5,'側面折返'],[300,.85,'慢步折返'],[450,0,'正面折返']]
const keys=Array.from({length:660},(_,index)=>{
 const i=index-60,reverse=i>=72&&i<222||i>=372&&i<522
 return {forward:i<0?0:i<300?1:1.4/2.2,right:0,yaw:reverse?Math.PI:0,run:false}
})
export const pivotRoute={cuts,keys}

export function inspectPivots(rows){
 assert.equal(rows.length,600)
 rows.forEach((r,i)=>{
  assert.equal(r.i,i)
  assert.deepEqual(r.keys,keys[i+60])
  assert.equal(r.shot,cuts.findLastIndex(([k])=>i>=k))
 })
 return [72,222,372,522].map((start,j)=>{
  const speed=j<2?2.2:1.4
  const a=rows[start-1],b=rows[start+53]
  assert.ok(Math.abs(a.speed-speed)<.001&&Math.abs(b.speed-speed)<.001)
  assert.ok(Math.cos(a.yaw-b.yaw)<-.999&&a.shot===b.shot)
  let air=0,flight=0,support=0,worstSlip=0,peak=-Infinity
  for(let i=start;i<=b.i;i++){
   const r=rows[i],floor=Math.min(r.L.soleMm,r.R.soleMm)
   assert.ok(Number.isFinite(floor))
   peak=Math.max(peak,floor)
   air=floor>12?air+1:0
   flight=Math.max(flight,air)
   let still=false
   for(const s of ['L','R']){
    const {planted,slipMm}=r[s]
    if(slipMm===null)continue
    assert.ok(Number.isFinite(slipMm)&&slipMm>=0)
    worstSlip=Math.max(worstSlip,slipMm)
    if(planted&&rows[i-1][s].planted&&slipMm<1)still=true
   }
   if(still)support++
  }
  return {start,speed,worstSlip,peak,flightMs:flight*1000/60,support}
 })
}

// Hold each camera from the run-in until both feet have settled. A stop
// always uses a real stick release; keep the unmodified Walker velocities.
const approaches=[
 [42,5,5.4,-180,.27,'衝刺後折返停步'],
 [66,5,5.4,180,.62,'轉身收步'],
 [78,5,5.4,180,.89,'急停背面'],
 [66,5,3.6,135,0,'斜轉停步']
]
export const brakingRoute={
 cuts:approaches.map((r,j)=>[j*150,r[4],r[5]]),
 keys:Array.from({length:660},(_,i)=>{
  const tick=i-60,j=Math.max(0,Math.floor(tick/150)),t=tick-j*150
  const [turn,hold,speed,degrees]=approaches[j]
  return {yaw:t<turn?0:degrees*Math.PI/180,forward:t>=0&&t<turn+hold?speed/5.4:0,right:0,run:true}
 })
}
export function inspectStops(rows){
 assert.equal(rows.length,600)
 rows.forEach((r,i)=>{
  assert.equal(r.i,i);assert.equal(r.shot,Math.floor(i/150))
  assert.deepEqual(r.keys,brakingRoute.keys[i+60])
 })
 return approaches.map(([tick,hold,speed,degrees],j)=>{
  const turn=j*150+tick,release=turn+hold
  const region=rows.slice(turn,turn+54)
  const stopped=region.find(r=>r.i>=release&&r.action==='idle')
  assert.ok(stopped&&stopped.i<turn+26)
  assert.ok(Math.abs(rows[turn-1].speed-speed)<.001)
  assert.ok(region.slice(-10).every(r=>r.action==='idle'&&r.speed<.001))
  let worstSlip=0,worstPlant=0,stationary=0
  for(const r of region){
   let support=false
   for(const side of ['L','R']){
    const foot=r[side]
    if(foot.slipMm===null)continue
    assert.ok(Number.isFinite(foot.slipMm)&&foot.slipMm>=0)
    worstSlip=Math.max(worstSlip,foot.slipMm)
    if(foot.planted&&rows[r.i-1][side].planted){
     worstPlant=Math.max(worstPlant,foot.slipMm)
     if(foot.slipMm<1)support=true
    }
   }
   if(support)stationary++
  }
  return {turn,release,idle:stopped.i,speed,degrees,worstSlip,worstPlant,stationary}
 })
}
