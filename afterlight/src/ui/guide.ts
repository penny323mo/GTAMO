import './guide.css'
import {el} from './input.ts'
import {drawChart} from './chart.ts'
import {asPoint,distance,type Position} from '../world/types.ts'
import type {MapData} from '../world/stream.ts'
import {regions,walks,type Walk} from '../world/walks.ts'

function button(parent:HTMLElement,press:()=>void){
  const target=document.createElement('button')
  target.type='button'
  target.onclick=press
  parent.appendChild(target)
  return target
}
const index=(walk:Walk)=>String(walks.indexOf(walk)+1).padStart(2,'0')
const mark=(b:Element,on:boolean)=>b.setAttribute('aria-pressed',String(on))

export function makeGuide(data:MapData,cancel:()=>void,go:(s:Walk)=>void){
  const dialog=el<HTMLDialogElement>('map'),canvas=el<HTMLCanvasElement>('guideChart')
  const pins=el('guidePins'),list=el('guideStops'),regionsBar=el('guideRegions')
  const jump=el<HTMLButtonElement>('guideGo'),close=el<HTMLButtonElement>('guideClose')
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
  function select(s:Walk){
    if(jump.disabled)return
    chosen=s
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
    regions.forEach((r,i)=>mark(regionsBar.children[i],r===s.region))
    stops=walks.filter(t=>t.region===s.region)
    for(const p of stops){
      const item=button(list,()=>select(p))
      item.dataset.walk=p.id
      const n=index(p)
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
  for(const r of regions)button(regionsBar,()=>show(walks.find(s=>s.region===r)!)).textContent=r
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
    jump.disabled=close.disabled=true
    dialog.setAttribute('aria-busy','true')
    jump.querySelector('span')!.textContent='前往中…'
    go(chosen)
  }
  function finish(){
    resize.disconnect()
    if(dialog.open)dialog.close()
    jump.hidden=jump.disabled=close.disabled=false
    dialog.removeAttribute('aria-busy')
  }
  return {
    open(p:Position,viewOnly=false){
      jump.hidden=viewOnly
      player={x:p.x,z:p.z}
      const current=asPoint(p)
      const closest=walks.reduce((a,b)=>distance(b.point,current)<distance(a.point,current)?b:a)
      dialog.showModal()
      show(closest);resize.observe(canvas)
    },
    get active(){return dialog.open},
    finish,
    dispose(){
      finish()
      for(const group of [regionsBar,pins,list])group.replaceChildren()
      dialog.onkeydown=dialog.oncancel=jump.onclick=close.onclick=null
    }
  }
}
