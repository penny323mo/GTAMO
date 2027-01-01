import {badge,titles,type Place} from './map-badges.ts'
import './town-map.css'
import {AtlasPlane} from '../world/atlas.ts'
import {clamp,type Point,type Position} from '../world/types.ts'
import type {MapData} from '../world/stream.ts'
import {MapNames} from './map-names.ts'

/** The small map opened out over the whole town. Tap to drop a marker, then
 * let the hero make their own way there. */
export type TownMapState={player:Position&{yaw:number};marker?:Point;route:readonly Point[];task?:Point;driving:boolean;going:boolean;places?:readonly Place[]}
export type TownMapActions={go(to:Point):void;mark(to:Point|undefined):void;stop():void;guide():void;close():void}

const node=<K extends keyof HTMLElementTagNameMap>(tag:K,id:string,text='')=>{
  const e=document.createElement(tag);e.id=id;e.textContent=text
  if(e instanceof HTMLButtonElement)e.type='button'
  return e
}
export const metres=(d:number)=>d<1000?Math.round(d/10)*10+' 米':(d/1000).toFixed(1)+' 公里'

export function makeTownMap(data:MapData,act:TownMapActions){
  const dialog=node('dialog','townMap'),canvas=node('canvas','townChart')
  const top=node('div','townTop'),title=node('h2','townTitle','地圖'),foot=node('div','townFoot'),hint=node('p','townHint')
  const guide=node('button','townGuide','街區導覽'),shut=node('button','townClose','✕'),task=node('button','townTask','去任務地點')
  const go=node('button','townGo'),clear=node('button','townClear','清除'),here=node('button','townHere','我喺邊')
  const nearer=node('button','townIn','＋'),further=node('button','townOut','－')
  dialog.setAttribute('aria-labelledby','townTitle')
  shut.setAttribute('aria-label','關閉地圖');nearer.setAttribute('aria-label','放大');further.setAttribute('aria-label','縮細')
  canvas.setAttribute('aria-label','澳門地圖，輕按放標記')
  hint.setAttribute('role','status')
  const zoom=node('div','townZoom');zoom.append(nearer,further,here)
  top.append(title,task,guide,shut);foot.append(hint,clear,go);dialog.append(canvas,top,zoom,foot)
  document.body.append(dialog)

  const world=data.scenery??data.resident?.district
  const land=new Path2D(),streets=new Path2D(),blocks=new Path2D(),wide=new Path2D()
  const trace=(path:Path2D,list:readonly Point[],shut=true)=>{list.forEach(([x,z],i)=>i?path.lineTo(x,z):path.moveTo(x,z));if(shut)path.closePath()}
  let built=false,names:MapNames|undefined
  function build(){
    if(built)return
    built=true
    for(const l of data.land)trace(land,l.points)
    const n=data.network
    for(let i=0;i<n.length;i+=4){streets.moveTo(n[i]!,n[i+1]!);streets.lineTo(n[i+2]!,n[i+3]!)}
    for(const b of world?.buildings??[])trace(blocks,b.points)
    for(const r of world?.roads??[])if(!r.tunnel&&r.width>=8)trace(wide,r.points,false)
    names=new MapNames(world?.roads??[],world?.buildings??[])
  }
  let plane=new AtlasPlane(1,1),state:TownMapState|undefined,marker:Point|undefined,placed=false
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!dialog.open||!state||!w||!h)return
    const dpr=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    if(plane.width!==w||plane.height!==h){
      const old=plane,mid=placed?old.metric([old.width/2,old.height/2]):[state.player.x,state.player.z] as Point
      plane=new AtlasPlane(w,h)
      plane.scale=placed?old.scale:clamp(Math.min(w,h)/900,.35,1.2)
      plane.center(mid);placed=true
    }
    const g=canvas.getContext('2d')!,k=plane.scale
    g.setTransform(dpr,0,0,dpr,0,0)
    g.fillStyle='#123a4d';g.fillRect(0,0,w,h)
    g.save();plane.transform(g);g.lineJoin='round';g.lineCap='round'
    g.fillStyle='#22303f';g.fill(land);g.strokeStyle='#72b3c5';g.lineWidth=1.4/k;g.stroke(land)
    if(k>.16){g.fillStyle='#40566a';g.fill(blocks)}
    const line=Math.max(1.1/k,Math.min(7,3/k))
    g.strokeStyle='#8fa1b0';g.lineWidth=line;g.stroke(streets)
    g.strokeStyle='#c4d0d6';g.lineWidth=Math.max(line,Math.min(12,4.5/k));g.stroke(wide)
    if(state.route.length>1){
      for(const [ink,width] of [['#3a2508',8],['#ffb13d',4.6]] as const){
        g.beginPath();state.route.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.strokeStyle=ink;g.lineWidth=width/k;g.stroke()
      }
    }
    g.restore()
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
    const face=(size:number)=>'600 '+size+'px "PingFang TC","Noto Sans TC",system-ui,sans-serif'
    for(const n of names?.choose(p=>plane.screen(p),k,w,h,(text,size)=>{g.font=face(size);return g.measureText(text).width})??[]){
      g.save();g.translate(n.x,n.y);g.rotate(n.turn);g.font=face(n.size)
      g.lineWidth=3.6;g.strokeStyle='#172431e6';g.strokeText(n.text,0,0)
      g.fillStyle=n.kind==='place'?'#ffd79a':'#eaf2f5';g.fillText(n.text,0,0);g.restore()
    }
    // What can be had where: paint, food, clothes, a race.
    for(const q of state.places??[]){
      const [x,y]=plane.screen([q.x,q.z]);if(x<-20||y<-20||x>w+20||y>h+20||k<.3&&(q.kind==='food'||q.kind==='wear'))continue
      const z=q.kind==='food'?2.4:2;g.save();g.translate(x,y);g.scale(z,z);badge(g,q.kind);g.restore()
    }
    const pin=(p:Point,ink:string,edge:string)=>{
      const [x,y]=plane.screen(p)
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-4,y-12,x-13,y-17,x-13,y-27);g.arc(x,y-27,13,Math.PI,0);g.bezierCurveTo(x+13,y-17,x+4,y-12,x,y)
      g.fillStyle=ink;g.fill();g.lineWidth=2;g.strokeStyle=edge;g.stroke()
      g.beginPath();g.arc(x,y-27,4.6,0,7);g.fillStyle=edge;g.fill()
    }
    if(state.task){
      const [x,y]=plane.screen(state.task)
      g.beginPath();g.moveTo(x,y-10);g.lineTo(x+10,y);g.lineTo(x,y+10);g.lineTo(x-10,y);g.closePath()
      g.fillStyle='#ffc475';g.fill();g.lineWidth=2;g.strokeStyle='#49331f';g.stroke()
    }
    const {player}=state,[x,y]=plane.screen([player.x,player.z]),[u,v]=plane.screen([player.x+Math.sin(player.yaw),player.z+Math.cos(player.yaw)])
    g.save();g.translate(x,y)
    g.beginPath();g.arc(0,0,20,0,7);g.fillStyle='#73f1d038';g.fill()
    g.rotate(Math.atan2(v-y,u-x)+Math.PI/2)
    g.beginPath();g.moveTo(0,-13);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath()
    g.fillStyle='#87f7d9';g.fill();g.lineWidth=2;g.strokeStyle='#12303a';g.stroke();g.restore()
    if(marker)pin(marker,'#ff6b4a','#fff4e6')
  }
  function refresh(){
    if(!state)return
    const {player,driving,going}=state
    const far=marker&&Math.hypot(marker[0]-player.x,marker[1]-player.z)
    const at=marker&&state.places?.find(q=>q.x===marker![0]&&q.z===marker![1])
    hint.textContent=far===undefined?'喺地圖上輕按，放低標記':(at?titles[at.kind]:'標記')+' · 直線 '+metres(far)
    go.textContent=going?'停止自動前往':driving?'自動揸去呢度':'自動行去呢度'
    go.disabled=!marker&&!going
    clear.hidden=!marker||going;task.hidden=!state.task
    paint()
  }
  /** A badge under the finger: the marker goes to the very place. */
  function near([x,y]:Point):Point|undefined{
    let best:Point|undefined,least=18
    for(const q of state?.places??[]){
      if(plane.scale<.3&&(q.kind==='food'||q.kind==='wear'))continue
      const [u,v]=plane.screen([q.x,q.z]),d=Math.hypot(u-x,v-y);if(d<least){least=d;best=[q.x,q.z]}
    }
    return best
  }
  function place(p:Point|undefined){
    if(state?.going)act.stop()
    if(state){state.going=false;state.route=[]}
    marker=p;act.mark(p);refresh()
  }
  // One finger moves the map, two pinch, and a touch that stays put marks.
  const fingers=new Map<number,Point>()
  let travel=0,many=false
  const spot=(e:PointerEvent|WheelEvent):Point=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
  canvas.onpointerdown=e=>{
    if(!fingers.size){travel=0;many=false}
    fingers.set(e.pointerId,spot(e));if(fingers.size>1)many=true
    try{canvas.setPointerCapture(e.pointerId)}catch{/* A synthetic touch has nothing to capture. */}
  }
  canvas.onpointermove=e=>{
    const old=fingers.get(e.pointerId)
    if(!old)return
    const now=spot(e)
    if(fingers.size===1){
      travel+=Math.hypot(now[0]-old[0],now[1]-old[1])
      if(travel>9||many)plane.move(now[0]-old[0],now[1]-old[1])
    }else{
      const other=[...fingers].find(([id])=>id!==e.pointerId)![1]
      const before=Math.hypot(old[0]-other[0],old[1]-other[1]),after=Math.hypot(now[0]-other[0],now[1]-other[1])
      plane.move((now[0]-old[0])/2,(now[1]-old[1])/2)
      if(before>8&&after>8)plane.zoom(after/before,[(now[0]+other[0])/2,(now[1]+other[1])/2])
    }
    fingers.set(e.pointerId,now);paint()
  }
  const lift=(e:PointerEvent,tap:boolean)=>{
    if(!fingers.delete(e.pointerId)||fingers.size)return
    if(tap&&!many&&travel<=9)place(near(spot(e))??plane.metric(spot(e)))
  }
  canvas.onpointerup=e=>lift(e,true);canvas.onpointercancel=e=>lift(e,false)
  canvas.onwheel=e=>{e.preventDefault();plane.zoom(Math.exp(-clamp(e.deltaY,-120,120)*.0035),spot(e));paint()}
  nearer.onclick=()=>{plane.zoom(1.6);paint()};further.onclick=()=>{plane.zoom(1/1.6);paint()}
  here.onclick=()=>{if(state){plane.center([state.player.x,state.player.z]);paint()}}
  task.onclick=()=>{if(state?.task){place([...state.task]);plane.center(state.task);paint()}}
  clear.onclick=()=>place(undefined)
  const hide=()=>{if(dialog.open)dialog.close();fingers.clear()}
  const leave=()=>{hide();act.close()}
  go.onclick=()=>{
    if(state?.going){act.stop();state.going=false;state.route=[];refresh();return}
    if(!marker)return
    const to=marker
    leave();act.go(to)
  }
  shut.onclick=leave
  guide.onclick=()=>{leave();act.guide()}
  dialog.oncancel=e=>{e.preventDefault();leave()}
  dialog.onkeydown=e=>{if(e.code==='KeyM'&&!e.repeat){e.preventDefault();e.stopPropagation();leave()}}
  const resize=new ResizeObserver(paint);resize.observe(canvas)
  return {
    get active(){return dialog.open},
    open(next:TownMapState){
      build();state=next;marker=next.marker
      placed=false;plane=new AtlasPlane(1,1)
      dialog.showModal();refresh()
    },
    dispose(){hide();resize.disconnect();dialog.remove()},
  }
}

/** A line under the task that says where the hero is taking themselves. */
export function makeErrandBar(stop:()=>void,hurry:()=>void){
  const bar=node('div','errand'),text=node('span','errandText'),halt=node('button','errandStop','停止'),faster=node('button','errandPace')
  bar.setAttribute('role','status');bar.append(text,faster,halt);bar.hidden=true
  document.getElementById('hud')!.append(bar)
  halt.onclick=stop;faster.onclick=hurry
  return {
    show(words:string|undefined,running?:boolean){
      faster.hidden=running===undefined;faster.textContent=running?'慢慢行':'跑過去'
      if(bar.hidden!==(words===undefined))bar.hidden=words===undefined
      if(words!==undefined&&text.textContent!==words)text.textContent=words
    },
    dispose(){bar.remove()},
  }
}
