import type {Lead} from '../actors/lead.ts'
import {baseLook,builds,colourChoices,limits,palette,randomLook,shapes,
  type Dye,type Feature,type Look,type Measure} from '../actors/appearance.ts'
import {saveLook} from '../actors/wardrobe.ts'
import {el} from './input.ts'
import {watchSurface} from './surface.ts'

const tabs={face:'五官',hair:'髮型',body:'身型',clothes:'衣着'}
const parts={face:'面形',eyes:'眼形',nose:'鼻形',mouth:'嘴形',ears:'耳形'}
const dyes={skin:'膚色',iris:'瞳色',hairColor:'髮色',shirt:'上衣',pants:'長褲',shoes:'波鞋',bag:'斜揹袋'}
const measures={height:['身高','矮','高'],build:['肥瘦','瘦','肥'],shoulders:['肩闊','窄','闊'],muscle:['肌肉','柔和','結實']}
type Category=keyof typeof tabs
type FacePart=keyof typeof parts
type Options={
  changeCamera:(close:boolean,angle?:number)=>void,
  move:(run:boolean)=>void,
  finish:()=>void,
}
const check='<svg aria-hidden="true"><use href="#i-check"/></svg>'
const tile=(field:Feature|'body',name:string,i:number)=>
  '<button class="pick" id="'+field+'-'+i+'" data-pick="'+field+'" data-key-id="'+i+'" aria-label="'+name+'">'+
    '<img src="./assets/pick-'+field+'-'+i+'.webp" alt="" draggable="false"><span>'+name+'</span><i>'+check+'</i></button>'
const row=(field:Dye)=>{
  const options=palette[colourChoices[field]]
  const many=options.length>8?' wide':''
  return '<fieldset class="dye'+many+'"><legend>'+dyes[field]+' <span data-ink="'+field+'"></span></legend><div>'+
    options.map(([name,colour],i)=>'<button style="--dye:'+colour+'" data-ink-id="'+field+'" data-key-id="'+i+
    '" id="'+field+'-'+i+'" aria-label="'+dyes[field]+' · '+name+'" title="'+name+'"><i>'+check+'</i></button>').join('')+'</div></fieldset>'
}
function slider(key:Measure){
  const [name,min,max]=measures[key],[from,to]=limits[key]
  return '<label class="measure" for="range-'+key+'"><strong>'+name+'</strong><output id="value-'+key+'"></output>'+
    '<span>'+min+'</span><input type="range" id="range-'+key+'" data-measure="'+key+'" min="'+from+'" max="'+to+'" step="1"><span>'+max+'</span></label>'
}
function choose(keys:Record<string,string>,kind:string){
  return Object.entries(keys).map(([k,name])=>'<button id="'+kind+'-'+k+'" data-'+kind+'="'+k+'">'+name+'</button>').join('')
}

export function creator(lead:Lead,callbacks:Options){
  const panel=el('creator'),list=el('editChoices'),area=el('previewArea')
  const initial={...lead.look}
  let draft={...initial},category:Category='face',part:FacePart='face'
  let close=true,running=false,pending=false,done=false,comparing=false,dragging=false
  const history:Look[]=[]
  const abort=new AbortController(),{signal}=abort
  const $all=(selector:string)=>panel.querySelectorAll<HTMLElement>(selector)
  const pressed=(el:HTMLElement,value:boolean)=>el.setAttribute('aria-pressed',String(value))
  const error=(failed:boolean)=>{
    const message=el('creatorWarning')
    message.hidden=!failed
    el('useOnce').hidden=!failed
  }
  function camera(near:boolean,angle?:number){
    close=near
    pressed(el('preview-zoom'),near)
    el('preview-zoom').querySelector('span')!.textContent=near?'全身':'近鏡'
    callbacks.changeCamera(near,angle)
  }
  function run(value:boolean){
    running=value
    callbacks.move(value)
    pressed(el('preview-run'),running)
    el('preview-run').querySelector('span')!.textContent=running?'站立':'試跑'
    if(running)camera(false,-.48)
  }
  function sync(){
    for(const el of $all('[data-category]'))pressed(el,el.dataset.category===category)
    for(const el of $all('[data-feature]'))pressed(el,el.dataset.feature===part)
    for(const el of $all('[data-pick]')){
      const key=el.dataset.pick as Feature|'body',i=Number(el.dataset.keyId)
      const b=builds[i]
      pressed(el,key==='body'?draft.build===b.build&&draft.shoulders===b.shoulders&&draft.muscle===b.muscle:draft[key]===i)
    }
    for(const el of $all('[data-ink-id]'))pressed(el,draft[el.dataset.inkId as Dye]===Number(el.dataset.keyId))
    for(const el of $all('[data-ink]')){
      const k=el.dataset.ink as Dye
      el.textContent=palette[colourChoices[k]][draft[k]][0]
    }
    for(const range of panel.querySelectorAll<HTMLInputElement>('input[type=range]')){
      const k=range.dataset.measure as Measure,n=draft[k]
      range.value=String(n)
      range.style.setProperty('--fill',(n-Number(range.min))/(Number(range.max)-Number(range.min))*100+'%')
      const label=k==='height'?n+' cm':n>0&&k!=='muscle'?'+'+n:String(n)
      range.setAttribute('aria-valuetext',label)
      el('value-'+k).textContent=label
    }
    el('creatorHeight').textContent=draft.height+' cm'
    el<HTMLButtonElement>('creatorUndo').disabled=!history.length
  }
  function change(next:Look,remember=true){
    if(pending||done)return
    compare(false);error(false)
    if((Object.keys(next) as (keyof Look)[]).every(k=>draft[k]===next[k]))return
    if(remember){
      history.push(draft)
      if(history.length>50)history.shift()
    }
    draft={...next}
    lead.dress(draft);sync()
  }
  function draw(){
    panel.dataset.category=category
    el('editPart').hidden=category!=='face'
    const feature=category==='hair'?'hair':part
    const head=category==='face'||category==='hair'
    if(head){
      list.innerHTML='<div class="styles '+(feature==='hair'?'haircuts':'')+'" role="group" aria-label="'+
        (feature==='hair'?'髮型':parts[feature])+'">'+shapes[feature].map((name,i)=>tile(feature,name,i)).join('')+'</div>'+
        (feature==='hair'?row('hairColor'):feature==='eyes'?row('iris'):row('skin'))
    }else if(category==='body'){
      list.innerHTML='<div class="styles builds" role="group" aria-label="身型預設">'+builds.map((b,i)=>tile('body',b.name,i)).join('')+'</div>'+
        (Object.keys(measures) as Measure[]).map(slider).join('')
    }else list.innerHTML=row('shirt')+row('pants')+row('shoes')+row('bag')
    list.scrollTop=0
    sync()
    if(head&&running)run(false)
    camera(head,category==='hair'?-.33:!head?-.25:part==='ears'?-1.34:part==='nose'?-.62:part==='eyes'?0:-.16)
  }
  function compare(on:boolean){
    if(done||pending||comparing===on)return
    comparing=on
    lead.dress(on?initial:draft)
    pressed(el('creatorCompare'),on)
    el('compareLabel').hidden=!on
  }
  function leave(cancel:boolean){
    if(done||pending)return
    done=true
    abort.abort()
    if(cancel)lead.dress(initial)
    else if(comparing)lead.dress(draft)
    panel.hidden=true
    list.replaceChildren()
  }
  function cancel(){
    if(done||pending)return
    leave(true);callbacks.finish()
  }
  async function finish(local=true){
    if(done||pending)return
    compare(false)
    pending=true
    const dock=el('editDock')
    dock.inert=true
    try{
      if(local)await saveLook(draft,lead.finish)
    }catch{
      error(true);return
    }finally{
      pending=false;dock.inert=false
    }
    if(done)return
    lead.acceptLook()
    leave(false);callbacks.finish()
  }
  panel.addEventListener('click',e=>{
    if(pending||done)return
    const button=(e.target as Element).closest('button')
    if(!button)return
    dragging=false
    const {pick,inkId,keyId,category:tab,feature}=button.dataset
    const i=Number(keyId)
    if(tab){category=tab as Category;draw();return}
    if(feature){part=feature as FacePart;draw();return}
    if(pick==='body'){
      const {build,shoulders,muscle}=builds[i]
      change({...draft,build,shoulders,muscle});return
    }
    if(pick||inkId){
      change({...draft,[pick||inkId!]:i})
      if(inkId==='bag')camera(false,-2.42)
      else if(category==='clothes')camera(false,-.3)
      return
    }
    switch(button.id){
      case 'creatorSave':void finish();break
      case 'useOnce':void finish(false);break
      case 'creatorCancel':cancel();break
      case 'creatorUndo':if(history.length)change(history.pop()!,false);break
      case 'creatorRandom':change(randomLook());break
      case 'creatorReset':change({...baseLook});break
      case 'preview-front':camera(close,0);break
      case 'preview-side':camera(close,-Math.PI/2);break
      case 'preview-back':camera(close,-Math.PI);break
      case 'preview-zoom':camera(!close);break
      case 'preview-run':run(!running);break
    }
  },{signal})
  list.addEventListener('input',e=>{
    const node=e.target
    if(!(node instanceof HTMLInputElement)||!node.dataset.measure)return
    change({...draft,[node.dataset.measure]:node.valueAsNumber},!dragging)
    dragging=true
  },{signal})
  for(const type of ['change','focusout','pointerup','pointercancel'])list.addEventListener(type,()=>{dragging=false},{signal})
  const before=el('creatorCompare')
  before.addEventListener('pointerdown',e=>{before.setPointerCapture(e.pointerId);compare(true)},{signal})
  before.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')compare(true)},{signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture','blur','keyup'])
    before.addEventListener(type,()=>compare(false),{signal})
  window.addEventListener('blur',()=>compare(false),{signal})
  watchSurface(()=>{dragging=false;compare(false)},signal)
  panel.hidden=false
  el('editTabs').innerHTML=choose(tabs,'category')
  el('editPart').innerHTML=choose(parts,'feature')
  pressed(before,false);el('compareLabel').hidden=true
  error(false);run(false);draw()
  return {area,cancel,
    get focus(){return category==='face'?part:category},
    zoom:(near:boolean)=>camera(near),dispose(){leave(true)}}
}
export type Creator=ReturnType<typeof creator>
