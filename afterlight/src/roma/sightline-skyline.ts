import {Group} from 'three'
import type {Point} from '../world/types.ts'
import {Form} from './furnish-form.ts'
import {signs} from './sands-signs.ts'
import {glazing,monteCarlo,mount,reflectedFronts} from './sands-glass.ts'
import {arrivalWalls,crest,entries,sides} from './sands-frontage.ts'
import {anchors} from './sightline-anchors.ts'
import {edges,layer} from './sightline-kit.ts'
import type {Batch,Inventory,Library} from './sightline-kit.ts'

const gunmetal=0x40454a,cap=0xbdbeb8,cream=0xe4d3aa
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

function fins(b:Batch,x:number,z:number,r:number,y:number){
  for(let i=0;i<16;i++){
    const a=clockwise*i/16
    const p=(da:number,dy:number):[number,number,number]=>[x+Math.sin(a+da)*r,y+dy,z+Math.cos(a+da)*r]
    b.beam(p(0,0),p(.16,3.14),.19,gunmetal)
    b.beam(p(.33,0),p(.16,3.14),.19,gunmetal)
  }
}

function southernLantern(b:Batch,glass:Form,trim:Form){
  // Calibrated to the *high* round lantern behind the shorter, larger pavilion.
  // This is not the 116.7 m rectilinear tower and not the casino's northern corner.
  const x=318.96,z=-14.6,r=11.83
  glazing(glass,x,z,r,5.35,57.65,36,17)
  trim.column(x,z,[[57.65,r],[59.02,r+.22]],0xe7e8df,36)
  trim.column(x,z,[[59.02,r+.21],[60.93,15.12],[61.37,15.29]],0xaaaead,36)
  fins(b,x,z,7.59,61.3)
  trim.column(x,z,[[64.36,10.95],[64.92,11.41]],0x878b8b,36)
  b.cylinder(x,z,64.92,65.45,11.41,11.57,cap,'alloy','sands:lantern')
  // Narrow black return and a recessed illuminated metal lattice against the gold glass.
  b.box(x-r-.05,31.8,z-2.93,2.13,52.95,5.07,gunmetal,'reveal')
  b.box(x-r-1.13,34.14,z-2.93,.13,44.29,3.82,0xb08751,'aurum')
  for(let i=0;i<7;i++)b.box(x-r-1.23,34.13,z-4.69+.59*i,.17,44.36,.085,0x6f624b,'alloy')
  for(let i=0;i<41;i++)b.box(x-r-1.24,12.25+i*1.08,z-2.93,.17,.072,3.92,0x75694e,'alloy')
  const sx=317.45,sz=4.12
  trim.column(sx,sz,[[5.35,15.62],[6.02,15.86]],cap,36)
  glazing(glass,sx,sz,15.55,6.02,23.02,36,5)
  trim.column(sx,sz,[[23.02,15.61],[24.09,15.74]],cream,36)
  trim.column(sx,sz,[[24.09,15.73],[25.24,17.43],[25.64,17.55]],0x999c9b,36)
}

// A Roma-only load still needs the skyline east of the museum. Keep the
// surveyed crown heights and centres, without allocating a street atlas,
// entrance hardware or collision for a parcel that isn't resident yet.
function skylineDrums(b:Batch){
  const x=318.96,z=-14.6
  b.cylinder(x,z,5.35,57.65,11.83,11.83,0xc39a50,'aurum')
  b.cylinder(x,z,57.65,59.02,11.83,12.05,cream,'alloy')
  b.cylinder(x,z,59.02,61.37,12.04,15.29,cap,'alloy')
  fins(b,x,z,7.59,61.3)
  b.cylinder(x,z,64.36,64.92,10.95,11.41,0x878b8b,'alloy')
  b.cylinder(x,z,64.92,65.45,11.41,11.57,cap,'alloy','sands:lantern')
  const sx=317.45,sz=4.12
  b.cylinder(sx,sz,5.35,23.02,15.55,15.55,0xb88947,'aurum')
  b.cylinder(sx,sz,23.02,25.64,15.61,17.55,cap,'alloy')
  const nx=362.34,nz=-252.55
  b.cylinder(nx,nz,5.35,51.46,20.8,20.8,0xd0a356,'aurum')
  b.cylinder(nx,nz,51.46,55.02,20.93,26.98,cap,'alloy')
  fins(b,nx,nz,12.2,55)
  b.cylinder(nx,nz,58.12,60.25,12.16,12.63,gunmetal,'window')
  b.cylinder(nx,nz,60.25,61.8,12.63,15.83,cap,'alloy')
  for(const [u,v,r,h] of [[x,z,11.83,57.65],[nx,nz,20.8,51.46],[sx,sz,15.55,23.02]]){
    for(let i=0;i<36;i++){
      const angle=clockwise*i/36
      b.box(u+r*Math.sin(angle),(h+5.35)/2,v+r*Math.cos(angle),.085,h-5.35,.12,
        i%3===0?0x665336:0x907546,'alloy',angle)
    }
  }
}

// The north/south split is tied to this exact audited ring order.
function footprint(data:Inventory,id:number){
  const measured=anchors[id],raw=data.get(id)?.points
  return raw?.length===measured.length&&raw.every(([x,z],i)=>x===measured[i][0]&&z===measured[i][1])?raw:measured
}

export function sands(parent:Group,lib:Library,data:Inventory,visibleFromRoma:boolean){
  const base=data.get(164195448),wing=data.get(667429625),hotel=data.get(1201888817)
  const resident=base||wing||hotel||data.has(1418312721)
  if(!visibleFromRoma&&!resident)return
  const group=layer(parent,'sands'),b=lib.batch(group,'sands')
  const outer=footprint(data,164195448),slab=footprint(data,1201888817),tip=footprint(data,667429625)
  const podium=base?.height??46.7,highest=hotel?.height??116.7
  const plan:Point[]=[...outer.slice(0,5),[350,-255],[362,-239],...outer.slice(20)]
  b.polygon(northOf(plan,-4),5.35,23.01,0x353b43,'reveal')
  b.polygon(northOf(plan,-14.1),23.01,podium,0x28333c,'window')
  // OSM's 667429625 overlaps the complex and does not carry a height.
  // Use its plan to fit the south flank and the salon bands, not a second solid hotel.
  for(const wall of edges(northOf(tip,-14.1))){
    if(wall.l<10||Math.abs(wall.u)>.9)continue
    for(const y of [5.87,21.1,35.2,44.8])b.panel(wall,wall.l/2,y,.24,wall.l,.86,.6,0xb5af9d,'alloy')
  }
  arrivalWalls(b,!!base)
  for(const wall of edges(outer)){
    if(wall.l<11||wall.z> -45)continue
    b.panel(wall,wall.l/2,18.8,.053,wall.l,22,.16,0xb98c4c,'aurum')
    for(const y of [5.43,30.1,45.71])b.panel(wall,wall.l/2,y,.17,wall.l,.71,.41,cap,'alloy')
  }
  // Shallow roof wave nested between the full-height folded fins.
  const top=highest-5.18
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
    b.panel(wall,wall.l/2,top-2.87,.26,wall.l,4.82,.63,gunmetal,'window')
    b.panel(wall,wall.l/2,top-.23,.222,wall.l,.46,.716,cap,'alloy')
    if((wall.v<-.74||wall.u>.58)&&wall.l>15){
      for(let j=0;j<4;j++){
        const a=wall.l*.47+(j-1.5)*3.11
        const out=1.3+.42*j
        b.panel(wall,a,(highest+5.35)/2,out,3.01,highest-5.35,out*2+.15,gunmetal,'alloy')
        b.panel(wall,a,(highest-.46)/2,out*2+.16,2.27,highest-11.16,.185,0xd3a251,'aurum')
        b.panel(wall,a,highest-.34,out,2.99,.67,2*out+.42,cap,'alloy')
      }
    }
  }
  if(!resident){skylineDrums(b);return}
  const glass=new Form(),trim=new Form()
  const near=lib.batch(group,'sands',[322,-128,315])
  monteCarlo(glass,trim)
  entries(b,near,trim,!!base)
  sides(b,near)
  reflectedFronts(glass,near)
  crest(trim,highest)
  southernLantern(b,glass,trim)
  signs(b,trim)
  mount(b,glass,'glass',true)
  mount(b,trim,'metal')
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
