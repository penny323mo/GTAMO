import {isGardenPath,isLawn} from '../world/ground-cover.ts'
import {AtlasPlane} from '../world/atlas.ts'
import {asPoint,clamp,type Point,type Position} from '../world/types.ts'
import type {Walk} from '../world/walks.ts'
import type {MapData} from '../world/stream.ts'
import {bridge,apron} from '../roma/coast-survey.ts'
import {lake,basin} from '../roma/plaza-profile.ts'

export function frameWalks(w:number,h:number,stops:Walk[]){
  const plane=new AtlasPlane(w,h)
  plane.dx=plane.dy=0;plane.scale=1
  const pixels=stops.map(s=>plane.screen(s.point))
  const xs=pixels.map(([x])=>x),ys=pixels.map(([,y])=>y)
  const x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y
  const pad=clamp(Math.min(w,h)*.17,43,95)
  plane.scale=Math.max(.05,Math.min((w-2*pad)/Math.max(1,dx),(h-2*pad)/Math.max(1,dy),2.7))
  plane.dx=w/2-(x+dx/2)*plane.scale
  plane.dy=h/2-(y+dy/2)*plane.scale-(h<330?10:0)
  return plane
}

// In compact layouts, move the touch area, never the actual destination.
export function pinPositions(plane:AtlasPlane,stops:Walk[]){
  const placed:Point[]=[]
  for(const s of stops){
    const [x,y]=plane.screen(s.point)
    let chosen:Point=[x,y]
    seek:for(let r=0;r<112;r+=5)for(let i=0;i<16;i++){
      const px=x+r*Math.cos(i*Math.PI/8),py=y+r*Math.sin(i*Math.PI/8)
      if(px<23||py<23||px>plane.width-23||py>plane.height-23)continue
      if(placed.some(([a,b])=>Math.hypot(px-a,py-b)<47||Math.max(Math.abs(px-a),Math.abs(py-b))<46))continue
      chosen=[px,py];break seek
    }
    placed.push(chosen)
  }
  return placed
}
export function drawChart(canvas:HTMLCanvasElement,data:MapData,player:Position,stops:Walk[],selected:Walk){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio)
  const plane=frameWalks(w,h,stops),pins=pinPositions(plane,stops)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  const g=canvas.getContext('2d')!
  const world=data.scenery!,d=world.ground??data.resident!.district
  g.scale(dpr,dpr)
  const sea=g.createLinearGradient(0,0,w,h)
  sea.addColorStop(0,'#1c4855');sea.addColorStop(1,'#0f2a3c')
  g.fillStyle=sea;g.fillRect(0,0,w,h)
  g.save()
  plane.transform(g)
  function path(points:Point[]){
    g.beginPath()
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
  }
  function fill(points:Point[],ink:string){
    path(points);g.closePath();g.fillStyle=ink;g.fill()
  }
  g.lineJoin='round';g.lineCap='round'
  for(const p of data.land){
    fill(p.points,'#1e3041')
    for(const [width,ink] of [[17,'#6493a122'],[7,'#7aabb031'],[1,'#8db6b9']] as const){
      g.lineWidth=width;g.strokeStyle=ink;g.stroke()
    }
  }
  for(const p of d.parks)if(isLawn(p.id))fill(p.points,'#2b544e')
  for(const p of d.water)fill(p.points,'#245261')
  for(const p of [lake,basin])fill(p,'#34778a')
  for(const p of [bridge,apron])fill(p,'#627879')
  for(const b of world.buildings){
    fill(b.points,(b.height??0)>62?'#425469':'#36495c')
    g.lineWidth=.73;g.strokeStyle='#52677a';g.stroke()
  }
  g.strokeStyle='#91c8b65c';g.lineWidth=1.35
  for(const p of d.paths){path(p.points);g.stroke()}
  for(const edge of [true,false])for(const r of world.roads){
    if(r.tunnel||isGardenPath(r.id))continue
    path(r.points)
    g.lineWidth=Math.max(1,r.width*(edge?.78:.58))
    g.strokeStyle=edge?'#192e3d':r.bridge?'#9da8b1':r.width>=8?'#7b8899':'#5c7083'
    g.stroke()
  }
  g.restore()
  const [cx,cy]=plane.screen(asPoint(player))
  const youHere=cx>0&&cy>0&&cx<w&&cy<h
  if(youHere){
    g.beginPath();g.arc(cx,cy,25,0,2*Math.PI);g.fillStyle='#73f1d030';g.fill()
    g.lineWidth=2;g.strokeStyle='#8cffe1';g.stroke()
    g.beginPath();g.arc(cx,cy,6,0,2*Math.PI);g.fillStyle='#87f7d9';g.fill();g.strokeStyle='#172d36';g.stroke()
  }
  const [tx,ty]=plane.screen(selected.point)
  const [px,py]=pins[stops.indexOf(selected)]
  g.strokeStyle='#ffcf8f8f';g.lineWidth=1
  g.beginPath();g.arc(tx,ty,30,0,Math.PI*2);g.stroke()
  for(let i=0;i<stops.length;i++){
    const [ax,ay]=plane.screen(stops[i].point),[bx,by]=pins[i]
    if(Math.hypot(bx-ax,by-ay)<3)continue
    g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()
    g.beginPath();g.arc(ax,ay,2,0,Math.PI*2);g.fillStyle='#ffcf8f';g.fill()
  }
  g.font='650 14px system-ui, sans-serif'
  const label=selected.zh,span=g.measureText(label).width+22
  const left=clamp(px-span/2,8,w-span-8)
  for(const top of [py-61,py+31]){
    if(top<6||top+31>h-7||pins.some(([x,y])=>x>left-23&&x<left+span+23&&y>top-23&&y<top+51))continue
    g.beginPath();g.roundRect(left,top,span,30,5);g.fillStyle='#0a192af2';g.fill()
    g.fillStyle='#ffe1ad';g.textBaseline='middle';g.fillText(label,left+11,top+15)
    break
  }
  const metres=[200,100,50,20,10].find(v=>v*plane.scale<Math.min(100,w*.24))??10
  return {pins,metres,scale:plane.scale,youHere}
}
