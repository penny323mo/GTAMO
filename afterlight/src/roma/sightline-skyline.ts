import {Group} from 'three'
import type {Point} from '../world/types.ts'
import {anchors} from './sightline-anchors.ts'
import {edges,layer} from './sightline-kit.ts'
import type {Batch,Inventory,Library} from './sightline-kit.ts'

const gold=0xd4a54f,gunmetal=0x40454a,cap=0xbdbeb8,cream=0xe4d3aa
const clockwise=Math.PI*2

// Clip the round south pavilion from the upper envelope. OSM also includes
// this low pavilion in the site's full plan, so one extrusion would fill the gap.
function northOf(points:Point[],cut:number){
  const output:Point[]=[]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    if(a[1]<=cut)output.push(a)
    if((a[1]<=cut)!==(b[1]<=cut))output.push([a[0]+(b[0]-a[0])*(cut-a[1])/(b[1]-a[1]),cut])
  }
  return output
}

function glazedRound(b:Batch,x:number,z:number,r:number,bottom:number,top:number,period:number){
  b.cylinder(x,z,bottom,top,r,r,gold,'aurum')
  for(let i=0;i<36;i++){
    const a=clockwise*i/36,s=Math.sin(a),c=Math.cos(a)
    b.box(x+s*r,(top+bottom)/2,z+c*r,.054,top-bottom,.105,i%3?0x997947:0x584a38,'alloy',a)
    for(let y=bottom+period;y<top;y+=period)b.box(x+s*(r-.041),y,z+c*(r-.041),r*.176,.051,.073,0x9d814e,'alloy',a)
  }
}

function fins(b:Batch,x:number,z:number,r:number,y:number){
  for(let i=0;i<16;i++){
    const a=clockwise*i/16
    const p=(da:number,dy:number):[number,number,number]=>[x+Math.sin(a+da)*r,y+dy,z+Math.cos(a+da)*r]
    b.beam(p(0,0),p(.16,3.14),.19,gunmetal)
    b.beam(p(.33,0),p(.16,3.14),.19,gunmetal)
  }
}

function southernLantern(b:Batch){
  // Calibrated to the *high* round lantern behind the shorter, larger pavilion.
  // This is not the 116.7 m rectilinear tower and not the casino's northern corner.
  const x=318.96,z=-14.6,r=11.83
  glazedRound(b,x,z,r,4.1,57.65,3.1)
  b.cylinder(x,z,57.65,59.02,r,r+.22,0xe7e8df,'alloy')
  b.cylinder(x,z,59.02,60.93,r+.21,15.12,0x888a89,'alloy')
  b.cylinder(x,z,60.93,61.37,15.1,15.29,cap,'alloy')
  fins(b,x,z,7.59,61.3)
  b.cylinder(x,z,64.36,64.92,10.95,11.41,0x878b8b,'alloy')
  b.cylinder(x,z,64.92,65.45,11.41,11.57,cap,'alloy','sands:lantern')
  // Narrow black return and a recessed illuminated metal lattice against the gold glass.
  b.box(x-r-.05,30.03,z-2.93,2.13,56.51,5.07,gunmetal,'reveal')
  b.box(x-r-1.13,34.14,z-2.93,.13,44.29,3.82,0xb08751,'aurum')
  for(let i=0;i<7;i++)b.box(x-r-1.23,34.13,z-4.69+.59*i,.17,44.36,.085,0x6f624b,'alloy')
  for(let i=0;i<41;i++)b.box(x-r-1.24,12.25+i*1.08,z-2.93,.17,.072,3.92,0x75694e,'alloy')
  const sx=317.45,sz=4.12
  b.cylinder(sx,sz,.12,4.68,15.43,15.49,0x283336,'window')
  b.cylinder(sx,sz,4.65,5.32,15.62,15.86,cap,'alloy')
  glazedRound(b,sx,sz,15.55,5.32,23.02,3.4)
  b.cylinder(sx,sz,23.02,24.09,15.61,15.74,cream,'alloy')
  b.cylinder(sx,sz,24.09,25.24,15.73,17.43,0x848987,'alloy')
  b.cylinder(sx,sz,25.24,25.64,17.42,17.55,cap,'alloy')
}

export function sands(parent:Group,lib:Library,data:Inventory,visibleFromRoma:boolean){
  const base=data.get(164195448),wing=data.get(667429625),hotel=data.get(1201888817)
  if(!visibleFromRoma&&!base&&!wing&&!hotel)return
  const group=layer(parent,'sands'),b=lib.batch(group,'sands')
  const outer=base?.points??anchors[164195448],slab=hotel?.points??anchors[1201888817]
  const tip=wing?.points??anchors[667429625]
  const podium=base?.height??46.7,top=hotel?.height??116.7
  b.polygon(northOf(outer,-4),0,23.01,0x353b43,'reveal')
  b.polygon(northOf(outer,-14.1),23.01,podium,0x28333c,'window')
  // OSM's 667429625 overlaps the complex and does not carry a height.
  // Use its plan to fit the south flank and the salon bands, not a second solid hotel.
  for(const wall of edges(northOf(tip,-14.1))){
    if(wall.l<10||Math.abs(wall.u)>.9)continue
    for(const y of [5.1,21.1,35.2,44.8])b.panel(wall,wall.l/2,y,.24,wall.l,.86,.6,0xb5af9d,'alloy')
  }
  for(const wall of edges(outer)){
    if(base)b.wall(wall,wall.l/2,-.25,wall.l+.25,.56,23)
    if(wall.l<11||wall.z> -45)continue
    b.panel(wall,wall.l/2,18.8,.053,wall.l,22,.16,0xb98c4c,'aurum')
    for(const y of [5.43,30.1,45.71])b.panel(wall,wall.l/2,y,.17,wall.l,.71,.41,cap,'alloy')
  }
  // Broader rectangular hotel with narrow projecting gold fins.
  b.polygon(slab,podium,top,0x8f7148,'aurum')
  for(const wall of edges(slab)){
    if(wall.l<5)continue
    const panes=Math.round(wall.l/2.5)
    for(let i=0;i<panes;i++)b.panel(wall,wall.l*(i+.5)/panes,(podium+top)/2,.079,.081,top-podium,.18,0x6c6451,'alloy')
    for(let i=1;i<=18;i++){
      const y=podium+i*3.15
      b.panel(wall,wall.l/2,y,.11,wall.l,.18,.28,0x4a453e,'alloy')
      if(i%4===0)b.panel(wall,wall.l/2,y+.18,.172,wall.l,.106,.33,0xd9c299,'alloy')
    }
    b.panel(wall,wall.l/2,top-4.26,.26,wall.l,7.52,.63,gunmetal,'window')
    b.panel(wall,wall.l/2,top-.23,.222,wall.l,.46,.716,cap,'alloy')
    if((wall.v<-.74||wall.u>.58)&&wall.l>15){
      for(let j=0;j<4;j++){
        const a=wall.l*.47+(j-1.5)*3.11
        b.panel(wall,a,top/2,1.2,3.01,top,2.56,gunmetal,'alloy')
        b.panel(wall,a,top/2-.74,2.51,2.27,top-5.81,.185,0xd3a251,'aurum')
        b.panel(wall,a,top-.34,1.73,2.99,.67,3.64,cap,'alloy')
      }
    }
  }
  southernLantern(b)
}

export function encore(parent:Group,lib:Library,data:Inventory,visibleFromRoma:boolean){
  const source=data.get(192179934)
  if(!source&&!visibleFromRoma)return
  const points=source?.points??anchors[192179934],top=source?.height??177.5
  const group=layer(parent,'encore'),b=lib.batch(group,'encore')
  b.polygon(points,0,top,0x914b33,'bronze')
  for(const f of edges(points)){
    if(source)b.wall(f,f.l/2,-.2,f.l+.08,.47,top)
    if(f.l<1)continue
    const count=Math.max(1,Math.round(f.l/3.1))
    for(let i=0;i<count;i++){
      const ofs=f.l*(i+.5)/count
      b.panel(f,ofs,top/2,.092,f.l/count-.049,top-.5,.22,i%4===2?0x935437:0x844b35,'bronze')
    }
    for(let i=1;i<39;i++)b.panel(f,f.l/2,i*(top-3.2)/39,.247,f.l+.067,.157,.16,0xd3b992,'alloy')
    b.panel(f,f.l/2,top-.47,.19,f.l,.92,.56,0xd4b688,'alloy')
  }
}
