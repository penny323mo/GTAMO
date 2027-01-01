import './mission.css'
import {Vector3,type Camera} from 'three'
import {markerPlace} from './marker-place.ts'
import {pursuit} from './pursuit.ts'
import type {Line,Outcome} from '../life/mission.ts'

const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6Z"/></svg>'
export type Notice={task:string;metres?:number;stars:number;lost:boolean;/** A unit has seen the player since the first call. */found?:boolean;held?:boolean;grip:number;cooling:number;left?:number;/** Time of a lap so far. */ran?:string}
export type Verdict={title:string;text:string;outcome?:Outcome;choices:{label:string;run:()=>void}[]}
const badge='<svg class="badge" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6 14.5 4l3.4-.5 1 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-1 3.3-3.4-.5L12 22l-2.5-2.6-3.4.5-1-3.3-3-1.7 1.3-3.2L2.1 8.5l3-1.7 1-3.3 3.4.5Z"/><path class="in" d="m12 6.6 1.6 3.4 3.8.4-2.8 2.5.8 3.7-3.4-1.9-3.4 1.9.8-3.7-2.8-2.5 3.8-.4Z"/></svg>'
const minutes=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function set(node:HTMLElement,text:string){if(node.textContent!==text)node.textContent=text}

/** The task, the wanted level, what people say and the result. */
export class MissionView{
  private readonly quest=document.createElement('div')
  private readonly goal=document.createElement('div')
  private readonly edge=document.createElement('div')
  private stars=0
  private given=0
  /** Seconds the good news still has to stay up. */
  private relief=0
  private readonly speech=document.createElement('div')
  private readonly verdict=document.createElement('section')
  private lines:Line[]=[]
  private shown=0
  private readonly at=new Vector3()
  constructor(){
    this.quest.id='quest';this.edge.id='pursued';this.edge.hidden=true;this.edge.append(document.createElement('i'));this.goal.id='goal';this.speech.id='speech';this.verdict.id='verdict'
    this.quest.innerHTML='<p role="status"><span></span><b></b></p><div class="clock"></div><div class="stars" role="img"></div><div class="grip"><i></i></div><div class="cooling"><i></i></div>'
    this.quest.querySelector('.stars')!.innerHTML=badge+'<span class="row">'+star.repeat(3)+'</span><em></em>'
    this.goal.innerHTML='<i></i><span></span>';this.speech.setAttribute('role','status')
    this.verdict.setAttribute('role','dialog');this.verdict.setAttribute('aria-modal','true')
    this.quest.hidden=this.goal.hidden=this.speech.hidden=this.verdict.hidden=true
    document.getElementById('hud')!.append(this.edge,this.quest,this.goal,this.speech);document.body.append(this.verdict)
  }
  /** Somebody who got away has to be told so: the edge going dark says too little. */
  relieved(shaken:number){if(shaken>this.given)this.relief=3.6;this.given=shaken;return this.relief>0}
  show(n:Notice|undefined){
    this.quest.hidden=!n;this.edge.hidden=!n?.stars
    if(!n?.stars)this.stars=0
    if(!n)return
    const [text,clock,stars,grip,cooling]=this.quest.children as unknown as HTMLElement[]
    if(n.stars)this.relief=0
    const away=this.relief>0
    text.hidden=!n.task
    set(text.children[0] as HTMLElement,n.task)
    set(text.children[1] as HTMLElement,n.metres===undefined?'':Math.round(n.metres)+' 米')
    clock.hidden=n.left===undefined&&n.ran===undefined
    if(n.ran!==undefined){set(clock,n.ran);clock.classList.remove('soon')}
    else if(n.left!==undefined){set(clock,minutes(n.left));clock.classList.toggle('soon',n.left<30)}
    stars.hidden=!n.stars&&!away
    if(away){set(stars.children[2] as HTMLElement,'甩咗警察，安全喇');stars.dataset.state='clear'}
    stars.classList.toggle('lost',n.lost);stars.setAttribute('aria-label',away?'甩咗警察':'通緝 '+n.stars+' 星')
    for(const [i,s] of [...stars.children[1].children].entries()){
      s.classList.toggle('on',i<n.stars)
      if(i>=this.stars&&i<n.stars){s.classList.remove('new');void s.getBoundingClientRect();s.classList.add('new')}
    }
    if(n.stars){
      const p=pursuit(n)
      set(stars.children[2] as HTMLElement,p.words)
      if(stars.dataset.state!==p.state)stars.dataset.state=this.edge.dataset.state=p.state
    }
    this.stars=n.stars
    // How much longer to stay out of sight.
    cooling.hidden=!n.stars||!n.lost||n.cooling<=.01
    if(!cooling.hidden){(cooling.children[0] as HTMLElement).style.transform='scaleX('+(1-n.cooling).toFixed(2)+')'}
    grip.hidden=n.grip<=.02
    ;(grip.firstChild as HTMLElement).style.transform='scaleX('+n.grip.toFixed(2)+')'
  }
  /** Keep the marker on the screen: at the edge when its place is out of view. */
  point(target:{x:number;y:number;z:number}|undefined,camera:Camera,metres=0,foe=false){
    this.goal.hidden=!target
    if(!target)return
    const p=this.at.set(target.x,target.y,target.z).applyMatrix4(camera.matrixWorldInverse),behind=p.z>-.1
    p.applyMatrix4(camera.projectionMatrix)
    const place=markerPlace(p.x,p.y,behind,metres,foe)
    if(!place){this.goal.hidden=true;return}
    const {x,y}=place
    this.goal.style.transform='translate('+((x+1)*50).toFixed(2)+'vw,'+((1-y)*50).toFixed(2)+'vh) translate(-50%,-100%)'
    set(this.goal.children[1] as HTMLElement,metres>12?Math.round(metres)+' 米':'')
  }
  say(lines:readonly Line[]){this.lines=[...lines];this.shown=0;this.next()}
  get speaking(){return !this.speech.hidden}
  /** Who has the word, and how many lines there have been before. */
  speaker=''
  turn=0
  private next(){
    const line=this.lines.shift()
    this.speech.hidden=!line
    if(!line)return
    const who=document.createElement('b');who.textContent=line[0]
    this.speaker=line[0];this.turn++
    this.speech.replaceChildren(who,line[1]);this.shown=1.5+line[1].length*.135
  }
  tick(dt:number){this.relief=Math.max(0,this.relief-dt);if(!this.speech.hidden&&(this.shown-=dt)<=0)this.next()}
  hush(){this.lines=[];this.speech.hidden=true}
  end(v:Verdict){
    const box=document.createElement('div'),h=document.createElement('h2'),p=document.createElement('p')
    h.textContent=v.title;h.id='verdictTitle';p.textContent=v.text;box.append(h,p)
    this.verdict.setAttribute('aria-labelledby',h.id)
    this.verdict.className=v.outcome?.passed?'passed':'failed'
    if(v.outcome){
      const o=v.outcome,dl=document.createElement('dl')
      const rows=[['用時',minutes(o.seconds)],['中拳',o.blows+' 次'],['車損',Math.round(o.damage*100)+'%'],['路上犯事',o.crimes+' 次'],
        ...o.passed?[['人工','MOP '+o.pay],['評級',o.grade]]:[]]
      for(const [name,value] of rows){
        const dt=document.createElement('dt'),dd=document.createElement('dd')
        dt.textContent=name;dd.textContent=value;if(name==='評級')dd.className='grade';dl.append(dt,dd)
      }
      box.append(dl)
    }
    const choices=document.createElement('div');choices.className='choices'
    for(const c of v.choices){
      const b=document.createElement('button');b.type='button';b.textContent=c.label
      b.onclick=()=>{this.verdict.hidden=true;c.run()};choices.append(b)
    }
    box.append(choices);this.verdict.replaceChildren(box);this.verdict.hidden=false
    choices.querySelector('button')!.focus({preventScroll:true})
  }
  get deciding(){return !this.verdict.hidden}
  dispose(){for(const n of [this.edge,this.quest,this.goal,this.speech,this.verdict])n.remove()}
}
