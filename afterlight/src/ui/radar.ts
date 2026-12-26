import {type District,type Point,type Position} from '../world/types.ts'
import {el} from './input.ts'
const angle=Math.atan2(.37578334,.92670755)
export function radar(d:District,p:Position,yaw:number,target:Point,route:Point[],vehicles:Position[]){
  const canvas=el<HTMLCanvasElement>('radar'),g=canvas.getContext('2d')!,r=canvas.width/2
  g.resetTransform()
  g.fillStyle='#0c1d2a';g.fillRect(0,0,r*2,r*2)
  g.translate(r,r);g.rotate(-angle);g.scale(1.6,1.6);g.translate(-p.x,-p.z)
  function path(points:Point[]){
    g.beginPath()
    points.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z))
  }
  g.lineJoin='round';g.lineCap='round'
  g.fillStyle='#233342'
  for(const land of d.land){path(land.points);g.fill()}
  for(const b of d.buildings){
    g.fillStyle='#2c4150';g.strokeStyle='#182d3c';g.lineWidth=.85
    path(b.points);g.closePath();g.fill();g.stroke()
  }
  g.fillStyle='#355a4a'
  for(const b of d.parks){path(b.points);g.fill()}
  for(const road of d.roads){
    g.strokeStyle=road.bridge?'#93abba':'#8495a3'
    g.lineWidth=Math.min(12,Math.max(road.width,2.5));path(road.points);g.stroke()
  }
  if(route.length>1){g.strokeStyle='#ffb676';g.lineWidth=3.6;path(route);g.stroke()}
  for(const v of vehicles){g.fillStyle='#cdffef';g.fillRect(v.x-2,v.z-2,4,4)}
  const dx=target[0]-p.x,dz=target[1]-p.z
  const k=Math.min(1,107/Math.max(1,Math.hypot(dx,dz)))
  g.save();g.translate(p.x+dx*k,p.z+dz*k);g.rotate(Math.PI/4+angle)
  g.fillStyle='#ffb065';g.strokeStyle='#382821';g.lineWidth=1.5
  g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);g.restore()
  g.translate(p.x,p.z);g.rotate(Math.PI-yaw)
  g.fillStyle='#86f6d3';g.strokeStyle='#0b2027';g.lineWidth=1.6
  path([[0,-12],[8,8],[0,5],[-8,8]]);g.closePath();g.fill();g.stroke()
}
