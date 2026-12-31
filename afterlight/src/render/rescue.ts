/** What to do when the graphics device goes away or the street stays black.
 * three.js then stops drawing for good while the rest of the game runs on, so
 * the page has to be entered again, with a lighter picture if need be. */
export type Relief=0|1|2
type Note={build:string;level:Relief;why:string;at:number}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
const key='gtamo.picture.v1',back='gtamo.return.v1'
/** Highest pixel density at each level. The first keeps the full picture. */
export const densest=[2,1.5,1] as const

function read(build:string,store:Store):Note|undefined{
  try{
    const note=JSON.parse(store.getItem(key)??'null')
    // A new release gets a fresh chance at the full picture.
    if(note?.build===build&&[0,1,2].includes(note.level)&&typeof note.why==='string'&&typeof note.at==='number')return note
  }catch{/* Blocked storage: always the full picture. */}
}
export const relief=(build:string,store:Store=localStorage):Relief=>{try{return read(build,store)?.level??0}catch{return 0}}
export const reliefReason=(build:string,store:Store=localStorage)=>{try{return read(build,store)?.why}catch{return undefined}}

/** Record a lost picture. False when there is nothing lighter left to try, or
 * nowhere to remember it: entering again would only go round in circles. */
export function lighten(build:string,why:string,away:boolean,now=Date.now(),store:Store=localStorage){
  try{
    const old=read(build,store),level=old?.level??0,recent=!!old&&now-old.at<120000
    // The system takes the device from a page nobody is looking at. That says
    // nothing about the picture, unless it keeps happening.
    const next=away&&!recent?level:level+1
    if(next>2)return false
    store.setItem(key,JSON.stringify({build,level:next,why:why.slice(0,160),at:now}))
    return read(build,store)?.level===next
  }catch{return false}
}
export type Return={start?:string;fresh:boolean}
export function comeBack(to:Return,store:Store=sessionStorage){
  try{store.setItem(back,JSON.stringify(to))}catch{/* The title screen still offers the saved game. */}
}
/** Read once: a later reload by the player shows the title as usual. */
export function returning(store?:Store):Return|undefined{
  try{
    const s=store??sessionStorage,row=JSON.parse(s.getItem(back)??'null')
    s.removeItem(back)
    if(row&&typeof row.fresh==='boolean')return {fresh:row.fresh,...(typeof row.start==='string'?{start:row.start}:{})}
  }catch{/* Start from the title. */}
}

/** Nothing at all on the picture, not even a lit window. RGBA bytes. */
export function blank(pixels:ArrayLike<number>){
  for(let i=0;i<pixels.length;i+=4)if(pixels[i]!>5||pixels[i+1]!>5||pixels[i+2]!>5)return false
  return pixels.length>0
}
/** Looks at the first seconds of the street. Call straight after painting,
 * while the canvas still holds its frame. */
export class BlackWatch{
  private frames=0
  private dark=0
  private done=false
  private small?:CanvasRenderingContext2D|null
  step(canvas:HTMLCanvasElement):boolean{
    if(this.done||++this.frames%45)return false
    if(this.small===undefined){
      const c=document.createElement('canvas');c.width=24;c.height=16
      this.small=c.getContext('2d',{willReadFrequently:true})
    }
    if(!this.small){this.done=true;return false}
    try{
      this.small.drawImage(canvas,0,0,24,16)
      this.dark=blank(this.small.getImageData(0,0,24,16).data)?this.dark+1:0
    }catch{this.done=true;return false}
    // Two looks in a row. Past ten seconds the picture has proved itself.
    if(this.dark>=2){this.done=true;return true}
    if(this.frames>600)this.done=true
    return false
  }
}
