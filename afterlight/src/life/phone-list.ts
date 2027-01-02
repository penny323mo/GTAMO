import type {Position} from '../world/types.ts'

/** What the telephone in the player's pocket has to offer, worked out from where things stand.
 * Nothing in here draws or moves anything. */
export type Icon='story'|'food'|'taxi'|'race'|'car'|'eat'|'coat'|'spray'|'map'
export type Entry={id:Icon;title:string;detail:string;/** What tapping it does, in two or three words. */act:string;off?:boolean;to?:Position}
export type Pocket={
  me:Position
  driving?:'car'|'bike'|'taxi'
  stars:number
  cash:number
  /** What the player is busy with, if anything. */
  task:string
  /** The next job of the story, whether it has begun, and where it goes on. */
  story?:{title:string;open:boolean;to?:Position}
  /** Kerbside motorcycles, start of the race, snack stalls, clothes shops and garages nearby. */
  bikes:readonly Position[];race:Position;best?:string
  food:readonly Position[];clothes:readonly Position[];spray:readonly Position[]
}
export const valetFee=100
const far=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
export const nearest=(me:Position,list:readonly Position[])=>{let best:Position|undefined,d=Infinity;for(const p of list){const e=far(p,me);if(e<d){d=e;best=p}}return best}
export const away=(m:number)=>m<950?Math.max(10,Math.round(m/10)*10)+' 米':(m/1000).toFixed(1)+' 公里'
export function phoneList(p:Pocket):{jobs:Entry[];places:Entry[]}{
  const jobs:Entry[]=[],places:Entry[]=[],hunted=p.stars>0,busy=!!p.task
  const no=hunted?'甩咗警察先':busy?'做完手頭嘢先':''
  if(p.story){
    const {title,open,to}=p.story
    jobs.push(open?{id:'story',title,detail:to?'主線 · '+away(far(to,p.me)):'主線進行緊',act:to?'帶路':'',off:!to,...(to?{to}:{})}:
      {id:'story',title,detail:no||'主線 · 下一單',act:no?'':'覆電話',off:!!no})
  }
  const bike=nearest(p.me,p.bikes)
  jobs.push(p.driving==='bike'?{id:'food',title:'送外賣',detail:no||'趁熱送到，有貼士',act:no?'':'接單',off:!!no}:
    {id:'food',title:'送外賣',detail:no||(bike?'要電單車 · 最近 '+away(far(bike,p.me)):'附近冇電單車'),act:no||!bike?'':'去攞車',off:!!no||!bike,...(bike?{to:bike}:{})})
  jobs.push({id:'taxi',title:'揸的士',detail:no||(p.driving==='taxi'?'附近有人等車':'要先坐上一架的士'),act:!no&&p.driving==='taxi'?'開工':'',off:!!no||p.driving!=='taxi'})
  jobs.push({id:'race',title:'東望洋賽圈',detail:no||(p.best?'最快 '+p.best+' · ':'')+'起點 '+away(far(p.race,p.me)),act:no?'':'帶路',off:!!no,to:p.race})
  const car=p.driving?'你已經有車':hunted?'甩咗警察先':p.cash<valetFee?'要 MOP '+valetFee+'，唔夠錢':'泊喺附近 · MOP '+valetFee,can=!p.driving&&!hunted&&p.cash>=valetFee
  jobs.push({id:'car',title:'叫車',detail:car,act:can?'叫車':'',off:!can})
  for(const [id,title,list,why] of [['eat','小食檔',p.food,'回復體力'],['coat','衣服舖',p.clothes,'換衫'],['spray','噴漆修車',p.spray,'甩警察']] as const){
    const to=nearest(p.me,list)
    places.push(to?{id,title,detail:why+' · '+away(far(to,p.me)),act:'帶路',to}:{id,title,detail:'附近冇',act:'',off:true})
  }
  places.push({id:'map',title:'大地圖',detail:'自己揀目的地',act:'打開'})
  return {jobs,places}
}
