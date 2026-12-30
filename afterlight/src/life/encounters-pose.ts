export type EncounterAction='talk'|'strike'|'kick'|'guard'|'dodge'|'counter'|'hit'|'down'
export type EncounterStage='windup'|'active'|'recovery'
export type StrikeContact={impactPhase?:number;counterAim?:{depth:number;level:number;x:number};gap:number;rise:number;engaged:boolean;yaw:number;variant?:number}
export type EncounterPose={
  // Drawing only. A new reaction can inherit the last loaded step.
  riseTick?:number
  blow?:{damage:number;gap:number;yaw:number}
  /** Arms raised against a blow that was seen coming. */
  parry?:boolean
  action:EncounterAction;stage:EncounterStage;phase:number;stagePhase:number
  windupEnd:number;activeEnd:number;yaw:number;heavy?:boolean;offbeat?:boolean;offhand?:boolean;bodyHook?:boolean;recoil?:1|-1;contact?:StrikeContact;obstacle?:number
}
export function pose(action:EncounterAction,yaw:number,age:number,lead:number,active:number,recovery:number):EncounterPose{
  const end=lead+active,total=end+recovery,t=Math.min(total,Math.max(0,age))
  const stage=t<lead?'windup':t<end||!recovery?'active':'recovery'
  const stagePhase=stage==='windup'?t/lead:stage==='active'?(t-lead)/active:(t-end)/recovery
  return {action,yaw,stage,stagePhase,phase:t/total,windupEnd:lead/total,activeEnd:end/total}
}

/** lead, contact, recovery, reach in metres, damage. Units are 60 Hz ticks. */
export const moves={
  strike:[10,5,15,1.38,14],
  kick:[17,6,20,1.79,22],
  reply:[22,6,22,1.61,12],
  guard:[2,58,0,0,0],
  dodge:[5,13,13,0,0],
  counter:[6,5,15,1.74,30],
  hit:[0,6,11,0,0],
  down:[0,70,44,0,0],
} as const
export type MoveName=keyof typeof moves
export type Motion={/** A committed kick: slower to come, harder to stop. */heavy?:boolean;/** Ticks still to wait with the leg loaded. */hold?:number;/** Another blow follows at once. */more?:boolean;offbeat?:boolean;extra?:number;blow?:EncounterPose['blow'];name:MoveName;age:number;yaw:number;landed:boolean;target?:number;directed?:boolean;offhand?:boolean;bodyHook?:boolean;contact?:StrikeContact}
export function start(name:MoveName,yaw:number,target?:number):Motion{
  return {name,age:0,yaw,target,landed:false}
}
export function advance(m:Motion){
  if(m.name==='guard'){m.age=Math.min(30,m.age+1);return m}
  const [lead,active,out]=moves[m.name]
  return ++m.age<lead+active+out+(m.extra??0)?m:undefined
}
export function sample(m:Motion){
  const [lead,active,out]=moves[m.name]
  const result=pose(m.name==='reply'?'strike':m.name,m.yaw,m.age,lead,active,out+(m.extra??0))
  if(m.blow)result.blow=m.blow
  if(m.offhand)result.offhand=true
  if(m.heavy)result.heavy=true
  if(m.offbeat)result.offbeat=true
  if(m.bodyHook)result.bodyHook=true
  return result
}
