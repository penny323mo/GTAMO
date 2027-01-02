import type {Motor} from '../sim/motor.ts'
import type {StreetPlay} from '../life/street-play.ts'
import {el} from './input.ts'

const touch=(name:string)=>el('touch').querySelector<HTMLButtonElement>('.'+name)!
const modes={
  walk:'<kbd>WASD</kbd> 移動 <kbd>Shift</kbd> 跑步 <kbd>空白</kbd> 跳躍 <kbd>E</kbd> 互動 <kbd>H</kbd> 截車 <kbd>M</kbd> 導覽',
  carry:'<kbd>WASD</kbd> 移動 <kbd>E</kbd> 掟出 <kbd>H</kbd> 放低',
  fight:'<kbd>E</kbd> 互動 <kbd>F</kbd> 出拳 <kbd>G</kbd> 踢腿 <kbd>Q</kbd> 格擋 <kbd>C</kbd> 閃避',
  drive:'<kbd>W S</kbd> 油門／倒車 <kbd>A D</kbd> 轉向 <kbd>空白</kbd> 煞車 <kbd>E</kbd> 落車'
}
function button(name:string,label:string,glyph?:string){
  const b=touch(name)
  if(b.dataset.label===label)return
  b.dataset.label=label;b.setAttribute('aria-label',label)
  if(glyph)b.innerHTML='<svg aria-hidden="true"><use href="#i-'+glyph+'"/></svg>'
  else b.textContent=label
}

// Between full HUD refreshes the signed motor speed can already have crossed zero.
export function driveReadout(speed:number){
  const gear=el('gear'),label=speed<-.015?'R':speed>.015?'D':'N'
  const value=el('speed'),kmh=String(Math.round(Math.abs(speed)*3.6))
  if(gear.textContent!==label)gear.textContent=label
  if(value.textContent!==kmh)value.textContent=kmh
}

export function streetHUD(s:ReturnType<StreetPlay['state']>,drive?:Motor){
  const mode=drive?'drive':s.held?'carry':s.fight?'fight':'walk'
  const play=el('play')
  // Losing a target changes aim, never the owner of the next tap.
  // During a pickup, door or pull another interaction owns both hands.
  const handsFree=!drive&&!s.held&&!s.takeover&&!s.doorMotion&&s.pose!=='throw'
  const combat=handsFree?'on':'off'
  if(play.dataset.combat!==combat){
    play.dataset.combat=combat
    for(const key of ['attack','kick','guard','evade'])touch(key).hidden=!handsFree
  }
  // Defence belongs under the striking thumb, and only once there is a fight.
  const duel=s.hostiles||s.canCounter?'yes':'no'
  if(play.dataset.duel!==duel)play.dataset.duel=duel
  if(play.dataset.controls!==mode){
    play.dataset.controls=mode
    play.classList.toggle('in-car',!!drive)
    el('keyboard').innerHTML=modes[mode]
    button('run',drive?'油門':'跑步',drive?undefined:'run')
    button('jump',drive?'煞車':'跳躍',drive?undefined:'jump')
    const brake=touch('jump')
    brake.dataset.key=drive?brake.dataset.driveKey!:'Space'
    brake.title=drive?'停定後長按倒車':'跳躍'
    el('driving').hidden=!drive
    if(drive)el('gear').hidden=false
  }
  if(drive){
    driveReadout(drive.speed)
    el('bodywork').textContent='車況 '+Math.round(100*(1-drive.damage))+'%'+(drive.limping?' · 慢駛':'')
  }
  const hp=el('condition')
  hp.hidden=!!drive||(!s.hostiles&&s.hp>=s.maxHp&&!s.full)
  if(!hp.hidden){
    const name=s.full?'飽肚 '+Math.floor(s.full/60)+':'+String(s.full%60).padStart(2,'0'):'體力';if(hp.firstElementChild!.textContent!==name)hp.firstElementChild!.textContent=name
    hp.classList.toggle('full',!!s.full);hp.style.setProperty('--hp',s.hp+'%');hp.classList.toggle('low',s.hp<30)
    hp.lastElementChild!.setAttribute('aria-valuenow',String(Math.round(s.hp)))
  }
  play.dataset.taking=s.takeover?'yes':'no'
  // With the hands up there is nothing left to press.
  play.dataset.custody=s.custody?'yes':'no'
  touch('pull').hidden=!s.canPull
  const other=drive?'響按':s.held?'放低':s.hail?'取消':s.canHail&&s.action!=='hail'?'截車':''
  touch('hail').hidden=!other
  if(other)button('hail',other)
  button('use',s.prompt||(drive?'停定先':'互動'),s.prompt||drive?undefined:'action')
  const use=touch('use')
  use.disabled=!!s.doorMotion
  use.classList.toggle('ready',!!s.prompt&&!s.doorMotion)
  touch('attack').classList.toggle('counter',s.canCounter)
  if(handsFree){
    button('attack',s.canCounter?'反擊':'出拳')
    button('guard','格擋')
    button('evade','閃避')
    button('kick','踢腿')
  }
  const progress=s.takeover?(s.takeover.phase==='approach'?'行去司機位':'拉司機落車'):
    s.canPull?'上車　·　拉司機'+(matchMedia('(pointer:coarse),(max-width:780px)').matches?'':'　J'):
    s.hail?.phase==='braking'?'架車收緊慢':s.hail?
    (s.action==='take'?'可以上車':'行近車門')+' · '+Math.ceil(s.hail.remaining)+' 秒':''
  const mobile=matchMedia('(pointer:coarse),(max-width:780px)').matches
  const prompt=s.action==='pick'?s.prompt+s.object:s.action==='throw'?'掟出'+s.object:s.prompt
  const hint=s.dialogue||progress||(s.aiming!=null?'瞄準街坊 · '+s.object:'')||
    (s.hostiles||s.canCounter||s.impact||s.pose==='strike'||s.pose==='kick'?s.hint:'')||
    (prompt?(mobile?s.action==='pick'?s.object:'':'E　'+prompt):'')
  const context=el('context')
  context.hidden=!hint
  if(context.textContent!==hint)context.textContent=hint
}
