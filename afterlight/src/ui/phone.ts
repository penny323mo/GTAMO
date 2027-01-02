import './phone.css'
import type {Entry,phoneList} from '../life/phone-list.ts'

const marks:Record<Entry['id'],string>={
  story:'<path d="M5 4h14v11H9l-4 4Z"/><path d="M9 8h6M9 11h4"/>',
  food:'<path d="M4 11h16a8 8 0 0 1-16 0ZM9 3v4m3-5v5m3-4v4"/>',
  taxi:'<path d="m3 12 2-5h14l2 5v6H3ZM9 7V4h6v3"/><path d="M6 15h2m8 0h2"/>',
  race:'<path d="M5 21V3h14l-3 5 3 5H5"/>',
  car:'<path d="m3 12 2-5h14l2 5v6H3ZM6 18v2m12-2v2M3 12h18"/>',
  eat:'<path d="M7 3v7a3 3 0 0 0 3 0V3M8.5 11v10M16 3c-2 3-2 7 0 9v9"/>',
  coat:'<path d="m9 3-6 4 2 4 2-1v11h10V10l2 1 2-4-6-4a3 3 0 0 1-6 0Z"/>',
  spray:'<path d="M8 9h7v12H8ZM10 9V5h3v4M17 4h1m-1 3h3m-3-6h3"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/>',
}
type Show={list:ReturnType<typeof phoneList>;clock:string;cash:number;task:string}
/** The telephone: every job and place at hand, one tap away. */
export function makePhone(use:(e:Entry)=>void,shut:()=>void){
  const box=document.createElement('section');box.id='phone';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','手機')
  document.body.append(box)
  const close=()=>{if(box.hidden)return;box.hidden=true;shut()}
  const row=(e:Entry)=>{
    const b=document.createElement('button');b.type='button';b.disabled=!!e.off;b.dataset.app=e.id
    b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${marks[e.id]}</svg><span><strong></strong><small></small></span><em></em>`
    b.querySelector('strong')!.textContent=e.title;b.querySelector('small')!.textContent=e.detail;b.querySelector('em')!.textContent=e.act
    b.onclick=()=>{close();use(e)}
    return b
  }
  box.onclick=e=>{if(e.target===box)close()}
  addEventListener('keydown',e=>{if(!box.hidden&&(e.code==='KeyT'||e.code==='Escape')){e.preventDefault();e.stopImmediatePropagation();close()}},true)
  return {
    get active(){return !box.hidden},close,
    open({list,clock,cash,task}:Show){
      const body=document.createElement('div'),top=document.createElement('header'),x=document.createElement('button')
      top.innerHTML='<b></b><span></span>';top.querySelector('b')!.textContent=clock;top.querySelector('span')!.textContent='MOP '+cash.toLocaleString('en')
      x.type='button';x.className='shut';x.textContent='收起';x.onclick=close;body.append(top)
      if(task){const p=document.createElement('p');p.textContent='而家：'+task;top.append(p)}
      top.append(x)
      for(const [name,rows] of [['工作',list.jobs],['附近',list.places]] as const){
        const part=document.createElement('div'),h=document.createElement('h2');part.className='part';h.textContent=name;part.append(h,...rows.map(row));body.append(part)
      }
      box.replaceChildren(body);box.hidden=false;x.focus({preventScroll:true})
    },
  }
}
