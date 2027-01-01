import type {Surface,Point} from './mesh.ts'

export type CarStyle='saloon'|'hatch'|'mpv'|'taxi'|'electric'
const mix=(a:number,b:number,t:number)=>a+(b-a)*t,clamp=(v:number)=>Math.max(0,Math.min(1,v))
/** Where the tailgate stands at the waistline and at the roof, and how much taller the cabin is. */
const bodies={hatch:{waist:-1.93,roof:-1.5,rise:.07},mpv:{waist:-2.02,roof:-1.86,rise:.27}}
/** The saloon's rear glass runs from here at the waistline to here at the roof. */
const tail={waist:-1.167,roof:-.726,pillar:-.09}

/** Place one point of the saloon's glasshouse on a hatchback or people carrier. Only glass, pillars and
 * roof pass through here, so wheels, doors, lamps, collision and damage stay those of the saloon. */
export function fit(style:CarStyle|undefined,[x,y,z]:Point):Point{
  if(style!=='hatch'&&style!=='mpv')return [x,y,z]
  const b=bodies[style],k=clamp((y-.95)/.42)
  let to=z
  if(z<tail.pillar){
    const from=mix(tail.waist,tail.roof,k),next=mix(b.waist,b.roof,k)
    to=z>from?mix(tail.pillar,next,(z-tail.pillar)/(from-tail.pillar)):next+(z-from)*.45
  }
  return [x*(style==='mpv'?1+.07*k:1+.02*k),y+b.rise*k,to]
}

/** Open strokes on a 3 by 3 grid, numbered in reading order. */
const glyph:Record<string,string>={
  A:'618 35',B:'60286 35',C:'2068',E:'2068 34',M:'60428',N:'6082',P:'6025 53',R:'60253 48',S:'203586',T:'02 17',X:'08 26',Y:'04 24 47',I:'17','-':'35',
  0:'02860',1:'017 68',2:'025368',3:'0286 35',4:'035 28',5:'203586',6:'206853',7:'027',8:'02860 35',9:'53028',
}
const letters='ABCEMNPRSTXY'
/** An invented registration in the local pattern, two letters and four figures. */
export function registration(paint:number,style:CarStyle){
  let h=(paint^0x5f3a91)+{saloon:0,hatch:7919,mpv:15373,taxi:28657,electric:39119}[style]
  const next=(n:number)=>{h=Math.imul(h^h>>>15,0x2c1b3c6d)+0x9e3779b9|0;return (h>>>0)%n}
  const d=()=>String(next(10))
  return (next(3)?'M':'A')+letters[next(letters.length)]+'-'+d()+d()+'-'+d()+d()
}
/** Letters as flat strokes facing the given end of the car, centred on the given point. */
export function lettering(g:Surface,text:string,colour:number,[x,y,z]:Point,end:number,pitch:number,height:number,weight:number){
  const at=(i:string)=>[(Number(i)%3-1)*pitch*.34,(1-Math.floor(Number(i)/3))*height*.5]
  for(let i=0;i<text.length;i++)for(const path of glyph[text[i]].split(' '))for(let j=1;j<path.length;j++){
    const [a,b]=at(path[j-1]),[c,d]=at(path[j]),l=Math.hypot(c-a,d-b),dx=(c-a)/l*weight,dy=(d-b)/l*weight,o=(i-(text.length-1)/2)*pitch
    const p=(u:number,v:number,s:number,e:number):Point=>[x+end*(o+u+e*dx*.8-s*dy),y+v+e*dy*.8+s*dx,z]
    g.quad(colour,p(a,b,-1,-1),p(c,d,-1,1),p(c,d,1,1),p(a,b,1,-1))
  }
}
