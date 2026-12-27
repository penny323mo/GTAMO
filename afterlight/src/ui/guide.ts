import './guide.css'
import {el} from './input.ts'
import {drawChart} from './chart.ts'
import {asPoint,type Position} from '../world/types.ts'
import type {MapData} from '../world/stream.ts'
import {walks,type Walk} from '../world/walks.ts'
import {closestGuide,guidePages,numberOfStop} from './guide-index.ts'

function button(parent:HTMLElement,press:()=>void){
  const target=document.createElement('button')
  target.type='button'
  target.onclick=press
  parent.appendChild(target)
  return target
}
const mark=(b:Element,on:boolean)=>b.setAttribute('aria-pressed',String(on))

export function makeGuide(data:MapData,cancel:()=>void,go:(s:Walk)=>void){
  const dialog=el<HTMLDialogElement>('map'),canvas=el<HTMLCanvasElement>('guideChart')
  const pins=el('guidePins'),list=el('guideStops'),regionsBar=el('guideRegions')
  const jump=el<HTMLButtonElement>('guideGo'),close=el<HTMLButtonElement>('guideClose')
  const flip=el<HTMLButtonElement>('guideFlip')
  let page=0,bookmarks:Walk[]=[]
  let player:Position={x:0,z:0},chosen=walks[0],stops:Walk[]=[]
  const paint=()=>{
    if(!dialog.open||!canvas.clientWidth||!canvas.clientHeight)return
    const layout=drawChart(canvas,data,player,stops,chosen)
    layout.pins.forEach(([x,y],i)=>{
      const pin=pins.children[i] as HTMLElement
      pin.style.left=x+'px';pin.style.top=y+'px'
    })
    el('guideHere').hidden=!layout.youHere
    const bar=el('guideScale')
    bar.textContent=layout.metres+' m'
    bar.style.width=layout.metres*layout.scale+'px'
  }
  const resize=new ResizeObserver(paint)
  // Reserve the actual heading height for captions that reflow after a
  // rotation, font load or language change. Never measure in the game loop.
  const pin=el('guidePin'),hud=el('hud')
  const caption=new ResizeObserver(()=>{
    const height=Math.ceil(pin.getBoundingClientRect().height)
    hud.style.setProperty('--pin-extra',Math.max(0,height-47)+'px')
  })
  caption.observe(pin)
  function select(s:Walk){
    if(jump.disabled)return
    chosen=bookmarks[page]=s
    stops.forEach((p,i)=>{
      mark(list.children[i],p===s)
      mark(pins.children[i],p===s)
    })
    jump.querySelector('span')!.textContent='前往'+s.zh
    paint()
  }
  function show(s:Walk){
    if(jump.disabled)return
    list.replaceChildren();pins.replaceChildren()
    const groups=guidePages[page]
    const section=groups.find(g=>g.stops.includes(s))!
    groups.forEach((g,i)=>mark(regionsBar.children[i],g===section))
    stops=section.stops
    for(const p of stops){
      const item=button(list,()=>select(p))
      item.dataset.walk=p.id
      const n=numberOfStop(p)
      item.innerHTML='<b>'+n+'</b><span>'+p.zh+'<small lang="pt">'+p.pt+'</small></span>'
      const pin=button(pins,()=>{
        select(p);item.scrollIntoView({block:'nearest'})
      })
      pin.setAttribute('aria-label',p.zh)
      pin.dataset.pin=p.id
      pin.innerHTML='<b>'+n+'</b>'
    }
    select(s)
    list.children[stops.indexOf(s)].scrollIntoView({block:'nearest'})
  }
  function openPage(i:number){
    if(jump.disabled)return
    page=i
    dialog.dataset.page=String(i)
    const label=i===1?'街區':'地標'
    el('guideTitle').textContent=i===1?'地標導覽':'街區導覽'
    el('guideSubtitle').textContent=i===1?'保留已存起點':'MACAO · NAPE'
    flip.setAttribute('aria-label','切換至'+label+'導覽')
    flip.querySelector('span')!.textContent=label
    flip.querySelector('use')!.setAttribute('href',i===1?'#i-map':'#i-pin')
    regionsBar.replaceChildren()
    for(const g of guidePages[i])button(regionsBar,()=>show(g.stops[0])).textContent=g.name
    show(bookmarks[i])
  }
  flip.onclick=()=>openPage(1-page)
  function exit(){
    if(!jump.disabled&&dialog.open){
      finish();cancel()
    }
  }
  close.onclick=exit
  dialog.oncancel=e=>{e.preventDefault();exit()}
  dialog.onkeydown=e=>{
    if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();e.stopPropagation();exit()
    }
  }
  jump.onclick=()=>{
    if(jump.hidden||jump.disabled||!dialog.open)return
    jump.disabled=close.disabled=flip.disabled=true
    dialog.setAttribute('aria-busy','true')
    jump.querySelector('span')!.textContent='前往中…'
    go(chosen)
  }
  function finish(){
    resize.disconnect()
    if(dialog.open)dialog.close()
    jump.hidden=jump.disabled=close.disabled=flip.disabled=false
    dialog.removeAttribute('aria-busy')
  }
  return {
    open(p:Position,viewOnly=false){
      jump.hidden=viewOnly
      player={x:p.x,z:p.z}
      const current=asPoint(p)
      const closest=closestGuide(current)
      bookmarks=guidePages.map(groups=>closestGuide(current,groups.flatMap(g=>g.stops)))
      dialog.showModal()
      openPage(bookmarks.indexOf(closest));resize.observe(canvas)
    },
    get active(){return dialog.open},
    finish,
    dispose(){
      finish()
      caption.disconnect();hud.style.removeProperty('--pin-extra')
      for(const group of [regionsBar,pins,list])group.replaceChildren()
      dialog.onkeydown=dialog.oncancel=jump.onclick=close.onclick=flip.onclick=null
    }
  }
}
