/** Rua de Roma, between the residential courtyards and the garden crossing.
 * © OpenStreetMap contributors, ODbL 1.0. See design/roma-west-garden.md. */
import {BufferAttribute,Group,Mesh} from 'three'
import type {Building,Point} from '../world/types.ts'
import {type Batch,type Edge} from './sightline-kit.ts'
import {Sheet,rnd} from './west-kit.ts'
import {serviceFront} from './roma-west-service.ts'
import {counterSide,goldSide} from './roma-west-market.ts'

export type Row={f:Edge;b:Batch;d:Batch;metal:Sheet;trim:Sheet;tile:Sheet;atX:(x:number)=>number;finish:(s:Sheet,id:string)=>void}

function ring(source:Building,a:number,b:number,z:number):Point[]|undefined{
  const input=source.points,back:Point[]=[]
  const step=Math.sign(z)*3.63
  const onFront=([x,v]:Point,target:number)=>Math.abs(x-target)<.01&&Math.abs(v-z)<.24
  let corners=0
  for(let i=0;i<input.length;i++){
    const p=input[i],next=input[(i+1)%input.length],prev=input[(i+input.length-1)%input.length]
    const other=onFront(p,a)?b:onFront(p,b)?a:undefined
    if(other===undefined){back.push(p);continue}
    const towardsNext=onFront(next,other)
    if(!towardsNext&&!onFront(prev,other))return
    const neighbour=towardsNext?prev:next,span=neighbour[1]-p[1]
    // At the oblique party wall, end the terrace exactly where that wall
    // meets the new building line. A vertical cut here crosses the corner.
    if(Math.sign(step)*span>Math.abs(step)){
      back.push([p[0]+(neighbour[0]-p[0])*step/span,p[1]+step])
    }else{
      const inset:Point=[p[0],p[1]+step]
      if(towardsNext)back.push(p,inset)
      else back.push(inset,p)
    }
    corners++
  }
  return corners===2?back:undefined
}

export function westGarden(b:Batch,pink:boolean,base?:Building,tower?:Building){
  if(!base||!tower||base.id!==(pink?328757047:328757027)||tower.id!==(pink?192179976:192179982))return
  const ledge=ring(base,pink?-95.87:-101.05,pink?-66.68:-67.10,pink?9.14:-16.35)
  if(!ledge||!tower.points.some(([x,z])=>pink?x===-95.87&&z===9.3:x===-101.05&&z===-16.26))return
  const group=new Group(),metal=new Sheet(),trim=new Sheet(),tile=new Sheet()
  group.name='roma:garden:'+(pink?'south':'north');b.group.add(group)
  const d=b.lib.batch(group,'residences',[-100,pink?9:-16,96])
  const alloy=b.lib.material('residences','alloy',0xfefeff)
  alloy.vertexColors=true
  function bake(sheet:Sheet,tier:Group,id:string){
    const n=tier.children.length
    const surface=sheet===tile?b.lib.material('residences','masonry',0xfffefd):alloy
    surface.vertexColors=true
    sheet.bake(tier,surface,sheet===tile)
    const m=tier.children[n]
    if(!(m instanceof Mesh))return
    m.name='roma:garden:'+id;m.receiveShadow=true
    const g=m.geometry,a=g.attributes.normal
    g.deleteAttribute('uv1')
    if(sheet!==tile)g.deleteAttribute('uv')
    const data=new Int8Array(a.array.length)
    for(let i=0;i<data.length;i++)data[i]=Math.round(a.array[i]*127)
    g.setAttribute('normal',new BufferAttribute(data,3,true))
  }
  const row=(f:Edge):Row=>({f,b,d,metal,trim,tile,atX:x=>(x-f.x)/f.u,finish:(sheet,id)=>bake(sheet,id==='arches'?group:d.group,id)})
  const street=(f:Edge)=>(pink?-f.u:f.u)>.99&&Math.abs(f.z-(pink?9.3:-16.3))<.8
  const party=(f:Edge)=>pink&&Math.abs(f.x+95.5)<.5&&Math.abs(f.v)>.99&&f.l>53
  return {
    platform(top:number){
      const brick=pink?0xc7a9a2:0xa6a5a2
      b.polygon(base.points,4.58,9.62,brick)
      b.polygon(ledge,9.62,top,brick)
    },
    baseFront(f:Edge){
      if(party(f))return true // Shared south podium/office wall. No internal shops.
      if(!street(f)||Math.max(f.x,f.x+f.l*f.u)>-66.6)return false
      b.wall(f,f.l*.5,.105,f.l+.025,.65,13.55)
      if(Math.max(f.x,f.x+f.l*f.u)>-68)serviceFront(row(f),pink)
      else if(!pink)counterSide(row(f))
      return true
    },
    officeFront(f:Edge,high:number){
      if(party(f)){
        // The shared lower storeys meet at one party wall. Its upper return
        // above the central terrace belongs to the office.
        b.wall(f,f.l/2,.028,f.l,.58,high)
      }
      if(!street(f)&&!(f.v<-.98&&f.l>50))return false
      if(pink&&street(f)){
        b.wall(f,f.l/2,.028,f.l,.58,high)
        goldSide(row(f))
      }
      curtain(row(f),pink,high)
      return true
    },
    finish(){
      bake(tile,group,pink?'pink-tile':'grey-tile')
      bake(metal,group,pink?'bronze':'shutters')
      bake(trim,d.group,pink?'terrace':'screens')
    }
  }
}

function curtain({b,f,metal}:Row,pink:boolean,high:number){
  const mid=f.l*.5,bottom=pink?13.12:13.5
  const count=Math.max(2,Math.round(f.l/(pink?1.745:3.17))),pitch=f.l/count
  // The gold square grid on the southeast block continues around its return.
  // Office spandrel spacing is a visual fit, not a floor count.
  if(pink){
    const lower=high*.638
    for(let i=0;i<count;i++){
      const x=(i+.5)*pitch,y=lower+(i<=1||i>count-3?0:i>count*.62?6.35:12.69)
      const tint=[0xa59b83,0xad9e83,0xa7a08c,0x9f9989][i%4]
      b.panel(f,x,(y+bottom)/2,.104,pitch-.032,y-bottom,.177,tint,'bronze')
      b.panel(f,x,(high+y)/2,.089,pitch-.032,high-y,.158,i%4?0x588598:0x6796a4,'window')
      for(let j=0;j<4;j++){
        const k=1+j*5+Math.floor(rnd(i*37+j*31)*5)
        const lo=bottom+k*1.71
        metal.face(f,x-pitch*.45,x+pitch*.45,lo+.048,lo+1.65,.199,rnd(i*61+j)>.45?0x8e9285:0xb7ab90)
      }
    }
    for(let j=1;j<43;j++)metal.trim(f,mid,bottom+1.71*j,.24,f.l,.055,.111,0x54534e)
  }else{
    const rise=(high-bottom-.89)/19
    for(let j=0;j<19;j++){
      const y=bottom+j*rise
      b.panel(f,mid,y+.418,.111,f.l,.84,.298,j%4===0?0xafada0:0x928e83)
      for(let k=0;k<count;k++){
        const x=(k+.5)*pitch
        b.panel(f,x,y+rise*.58,.058,pitch-.117,rise-.77,.087,[0x536669,0x627272,0x71817f,0x455c61][(k+3*j)%4],rnd(k*61+j*122)>.957?'lit':'window')
        metal.face(f,x-.034,x+.034,y+.82,y+rise,.146,0x93948d)
        if((k+3*j)%7===0)metal.face(f,x-pitch*.48,x+pitch*.48,y+rise*.72,y+rise-.025,.125,0x888b80)
      }
      metal.trim(f,mid,y+.84,.267,f.l,.091,.172,0x6d6964)
    }
  }
  for(let i=0;i<=count;i++){
    const rib=!pink&&(i%4===0||i===count)
    b.panel(f,i*pitch,(high+bottom)/2,rib?.216:.206,rib?.341:.072,high-bottom,rib?.479:.123,rib?0xc0b8a8:0x4b5352,'alloy')
  }
  b.panel(f,mid,high-.426,.224,f.l,.851,.51,pink?0x747c78:0xbcb5a5)
  metal.trim(f,mid,high-.067,.56,f.l+.17,.13,.632,0x98998d)
}
