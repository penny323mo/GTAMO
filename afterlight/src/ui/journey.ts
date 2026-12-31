import type {StreetReceipt,StreetProgress} from '../persistence/street-save.ts'
import {findWalk,journeyStart,walks,type Walk} from '../world/walks.ts'
import {guidePages} from './guide-index.ts'
import {el} from './input.ts'
import {touchDisplay} from '../render/frame-budget.ts'

export const districts=guidePages[0]
export const freshProgress=(stop:Walk):StreetProgress=>({cash:300,damage:0,stop:stop.id})
export function resumeAt(receipt:StreetReceipt,started:boolean){
  const walk=receipt.status==='loaded'?findWalk(receipt.progress.stop):receipt.status==='new'&&started?walks[0]:undefined
  return walk&&journeyStart(walk)
}
type Store=Pick<Storage,'getItem'|'setItem'>
type NumericOptions={time:number;rain:number;look:number}
export type Options=NumericOptions&{fullResolution?:true;mute?:true}
const defaults:Options={time:15.9,rain:0,look:1}
const config='gtamo.options.v1',firstPlay='gtamo.roma.v1'
export function readOptions(storage?:Store):Options{
  try{
    const row=JSON.parse((storage??localStorage).getItem(config)??'{}')
    if([11,15.9,19.2].includes(row.time)&&[0,1].includes(row.rain)&&[.7,1,1.35].includes(row.look)){
      const options:Options={time:row.time,rain:row.rain,look:row.look}
      if(row.fullResolution===true)options.fullResolution=true
      if(row.mute===true)options.mute=true
      return options
    }
  }catch{/* Blocked storage and old formats use the original street defaults. */}
  return {...defaults}
}
export function storeOptions(value:Options,storage?:Store){
  try{(storage??localStorage).setItem(config,JSON.stringify(value));return true}
  catch{return false}
}
export function settingsMessage(saveAvailable:boolean,optionsStored:boolean){
  return [saveAvailable?'':'未能讀取本機存檔，今次遊戲唔會覆蓋原有進度。',
    optionsStored?'':'設定只適用於今次遊戲'].filter(Boolean).join(' ')
}
function started(){
  try{return localStorage.getItem(firstPlay)==='1'}catch{return false}
}
// A first trip to Roma does not change any money or locations in the v1 slot.
export function rememberRoma(){
  try{localStorage.setItem(firstPlay,'1')}catch{/* Session-only play remains available. */}
}
const button=(id:string)=>el<HTMLButtonElement>(id)
const mark=(b:HTMLElement,yes:boolean)=>b.setAttribute('aria-pressed',String(yes))
export function optionsDialog(current:Options,apply:(value:Options,stored:boolean)=>void,closed?:()=>void){
  const dialog=el<HTMLDialogElement>('gameOptions'),next={...current}
  for(const row of dialog.querySelectorAll<HTMLElement>('[data-option]')){
    const key=row.dataset.option as keyof NumericOptions
    const buttons=row.querySelectorAll<HTMLButtonElement>('button')
    const update=()=>buttons.forEach(b=>mark(b,Number(b.dataset.value)===next[key]))
    for(const b of buttons)b.onclick=()=>{next[key]=Number(b.dataset.value);update()}
    update()
  }
  const auto=el<HTMLInputElement>('autoResolution')
  el('resolutionSetting').hidden=!touchDisplay()||document.body.dataset.focus==='lab'
  auto.checked=!current.fullResolution
  auto.onchange=()=>{
    if(auto.checked)delete next.fullResolution
    else next.fullResolution=true
  }
  const sound=el<HTMLInputElement>('soundOn')
  sound.checked=!current.mute
  sound.onchange=()=>{
    if(sound.checked)delete next.mute
    else next.mute=true
  }
  dialog.onclose=()=>closed?.()
  button('cancelOptions').onclick=()=>dialog.close()
  button('applyOptions').onclick=()=>{apply(next,storeOptions(next));dialog.close()}
  dialog.showModal()
}

type Journey={start?:Walk;fresh:boolean;options:Options}
/** again: the page had to be opened anew for the picture. Go straight back in. */
export function chooseJourney(receipt:StreetReceipt,shared?:Walk,again?:{start?:string;fresh:boolean}):Promise<Journey>{
  const menu=el('titleMenu'),selector=el('journeySelect'),home=el('loading')
  const message=el('menuMessage'),resume=button('continueGame'),visit=button('visitGame'),begin=button('newGame')
  const previous=resumeAt(receipt,started()),available=['new','loaded'].includes(receipt.status)
  const confirm=el<HTMLDialogElement>('replaceJourney')
  let options=readOptions(),pick=walks[0]
  const bookmarks=districts.map(group=>journeyStart(group.stops[0]))
  return new Promise(resolve=>{
    function enter(start:Walk|undefined,fresh=false){
      if(confirm.open)confirm.close()
      if(selector.hidden&&menu.hidden)return
      selector.hidden=menu.hidden=true
      home.classList.remove('atTitle','selecting')
      el('launchInfo').hidden=false
      // Visit uses the original shared view, even if a save has the same ID.
      resolve({start:fresh&&start?journeyStart(start):start,fresh,options})
    }
    function select(stop:Walk){
      pick=stop
      const group=districts.findIndex(g=>g.name===stop.region)
      bookmarks[group]=stop
      for(const b of el('startingStops').querySelectorAll('button'))mark(b,b.dataset.walk===stop.id)
      el('startName').textContent=pick.zh
    }
    const areas=el('districts').querySelectorAll<HTMLButtonElement>('button')
    function region(index:number){
      areas.forEach((b,i)=>mark(b,i===index))
      const list=el('startingStops')
      list.replaceChildren()
      for(const stop of districts[index].stops.map(journeyStart)){
        const item=document.createElement('button'),label=document.createElement('b'),pt=document.createElement('small')
        item.type='button';item.dataset.walk=stop.id
        label.textContent=stop.zh;pt.lang='pt-MO';pt.textContent=stop.pt
        item.append(label,pt);item.onclick=()=>select(stop)
        list.append(item)
      }
      select(bookmarks[index])
    }
    areas.forEach((b,i)=>{b.onclick=()=>region(i)})
    begin.onclick=()=>{
      menu.hidden=true;selector.hidden=false;home.classList.add('selecting')
      const index=districts.findIndex(g=>g.name===pick.region)
      region(index);areas[index].focus({preventScroll:true})
    }
    const back=()=>{
      selector.hidden=true;menu.hidden=false;home.classList.remove('selecting');begin.focus({preventScroll:true})
    }
    button('backTitle').onclick=back
    selector.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();back()}}
    button('startJourney').onclick=()=>{
      if(!previous){enter(pick,true);return}
      el('replaceDetails').textContent='會重設「'+previous.zh+'」嘅進度、現金同車況，從「'+pick.zh+'」出發。角色外觀會保留。'
      confirm.showModal()
    }
    button('cancelJourney').onclick=()=>confirm.close()
    button('confirmJourney').onclick=()=>enter(pick,true)
    button('openSettings').onclick=()=>optionsDialog(options,(next,stored)=>{
      options=next
      message.textContent=settingsMessage(available,stored)
    })
    const help=el<HTMLDialogElement>('controlHelp')
    button('openHelp').onclick=()=>help.showModal()
    button('closeHelp').onclick=()=>help.close()
    if(previous){
      el('continueName').textContent=previous.zh
      resume.disabled=false
      resume.onclick=()=>enter(previous)
      if(!shared)menu.prepend(resume)
    }
    if(shared){
      visit.hidden=false;visit.onclick=()=>enter(shared)
      el('visitName').textContent=shared.zh
    }
    message.textContent=settingsMessage(available,true)
    ;(shared?visit:previous?resume:begin).classList.add('featured')
    begin.disabled=false
    menu.setAttribute('aria-busy','false')
    if(again){
      const from=again.start?walks.map(journeyStart).find(w=>w.id===again.start):undefined
      if(again.fresh&&from)enter(from,true)
      else if(shared||previous)enter(shared??previous)
    }
  })
}
