/** Which names the town map has room for at its present scale. */
import type {Point} from '../world/types.ts'
type Way={zh?:string;points:readonly Point[];width:number;tunnel?:boolean}
type Place={zh?:string;points:readonly Point[]}
export type Name={text:string;at:Point;x:number;y:number;turn:number;kind:'road'|'place';size:number}
type Street={text:string;total:number;wide:number;ways:{at:Point;to:Point;length:number}[]}

const middle=(points:readonly Point[])=>{
  let total=0;const lengths:number[]=[]
  for(let i=1;i<points.length;i++){const l=Math.hypot(points[i]![0]-points[i-1]![0],points[i]![1]-points[i-1]![1]);lengths.push(l);total+=l}
  let left=total/2
  for(let i=0;i<lengths.length;i++){
    if(left<=lengths[i]!){
      const [a,b]=points[i]!,[c,d]=points[i+1]!,t=lengths[i]?left/lengths[i]!:0
      return {at:[a+(c-a)*t,b+(d-b)*t] as Point,to:[c+(c-a)*.01,d+(d-b)*.01] as Point,length:total}
    }
    left-=lengths[i]!
  }
}
/** Names in brackets are second names; the map has no room for them. */
const short=(s:string)=>s.replace(/[（(].*$/,'').trim()

export class MapNames{
  readonly streets:Street[]
  readonly places:{text:string;at:Point;area:number}[]
  constructor(roads:readonly Way[],buildings:readonly Place[]){
    const by=new Map<string,Street>()
    for(const r of roads){
      const text=r.zh&&short(r.zh)
      if(!text||r.tunnel||r.points.length<2)continue
      const m=middle(r.points)
      if(!m)continue
      const s=by.get(text)??{text,total:0,wide:0,ways:[]};by.set(text,s)
      s.total+=m.length;s.wide=Math.max(s.wide,r.width);s.ways.push(m)
    }
    this.streets=[...by.values()].sort((a,b)=>b.wide*20+b.total-a.wide*20-a.total)
    for(const s of this.streets)s.ways.sort((a,b)=>b.length-a.length)
    const seen=new Set<string>()
    this.places=buildings.flatMap(b=>{
      const text=b.zh&&short(b.zh)
      if(!text||text.length>11||b.points.length<3)return []
      let area=0,x=0,z=0
      b.points.forEach(([a,c],i)=>{const [e,f]=b.points[(i+1)%b.points.length]!;area+=a*f-e*c;x+=a;z+=c})
      return [{text,at:[x/b.points.length,z/b.points.length] as Point,area:Math.abs(area)/2}]
    }).sort((a,b)=>b.area-a.area).filter(p=>!seen.has(p.text)&&seen.add(p.text))
  }
  /** Greedy: the broad streets first, then the great buildings, never over one another. */
  choose(screen:(p:Point)=>Point,scale:number,width:number,height:number,measure:(text:string,size:number)=>number):Name[]{
    const out:Name[]=[],taken:[number,number,number,number][]=[]
    const fits=(x:number,y:number,w:number,h:number)=>{
      if(x-w<4||x+w>width-4||y-h<4||y+h>height-4||taken.some(([a,b,c,d])=>Math.abs(a-x)<c+w&&Math.abs(b-y)<d+h))return false
      taken.push([x,y,w,h]);return true
    }
    const road=(s:Street,limit:number)=>{
      const size=s.wide>=10?13:12,w=measure(s.text,size)
      if(s.total*scale<w*1.25)return
      let count=0
      for(const way of s.ways){
        if(way.length*scale<w*.55||count>=limit)break
        const [x,y]=screen(way.at),[u,v]=screen(way.to)
        if(x<0||y<0||x>width||y>height)continue
        let turn=Math.atan2(v-y,u-x)
        if(turn>Math.PI/2)turn-=Math.PI;else if(turn<=-Math.PI/2)turn+=Math.PI
        const c=Math.abs(Math.cos(turn)),n=Math.abs(Math.sin(turn))
        if(!fits(x,y,w/2*c+size*.7*n+5,w/2*n+size*.7*c+4))continue
        out.push({text:s.text,at:way.at,x,y,turn,kind:'road',size});count++
      }
    }
    const streets=this.streets.filter(s=>s.total*scale>50)
    for(const s of streets)if(s.wide>=9&&out.length<26)road(s,1)
    if(scale>.2)for(const p of this.places){
      if(p.area*scale*scale<(scale>1?500:900)||out.length>=54)break
      const [x,y]=screen(p.at),w=measure(p.text,12)
      if(fits(x,y,w/2+5,11))out.push({text:p.text,at:p.at,x,y,turn:0,kind:'place',size:12})
    }
    for(const s of streets)if(s.wide<9&&out.length<70)road(s,1)
    return out
  }
}
