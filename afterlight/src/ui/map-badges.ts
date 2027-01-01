import type {Position} from '../world/types.ts'

/** What a place is for, as the maps show it. */
export type Badge='spray'|'food'|'wear'|'race'
export type Place=Position&{kind:Badge}
export const titles:Record<Badge,string>={spray:'油站 · 噴漆修車',food:'小食檔',wear:'服裝店',race:'計時賽起點'}
type Pen=Pick<CanvasRenderingContext2D,'beginPath'|'arc'|'fill'|'stroke'|'fillRect'|'moveTo'|'lineTo'|'closePath'|'fillStyle'|'strokeStyle'|'lineWidth'>
const tau=Math.PI*2,ground:Record<Badge,string>={spray:'#37b9a0',food:'#f0a63c',wear:'#7a6fd6',race:'#fff'}
/** A round badge about the origin, some five units across. */
export function badge(g:Pen,kind:Badge){
  if(kind==='race'){
    g.fillStyle='#fff';g.fillRect(-4.6,-4.6,9.2,9.2);g.fillStyle='#14181c'
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(!((i+j)%2))g.fillRect(-3.9+i*2.6,-3.9+j*2.6,2.6,2.6)
    return
  }
  const r=kind==='food'?3.5:5.2
  g.beginPath();g.arc(0,0,r,0,tau);g.fillStyle=ground[kind];g.fill();g.lineWidth=1.2;g.strokeStyle=kind==='food'?'#4a2608':'#fff';g.stroke()
  if(kind==='food'){g.beginPath();g.moveTo(-2.6,0);g.lineTo(2.6,0);g.stroke();return}
  g.fillStyle='#fff'
  if(kind==='spray'){g.fillRect(-2.4,-1.4,3,4.2);g.fillRect(-1.8,-2.9,1.8,1);for(const [q,w] of [[1.4,-3],[2.6,-2],[2.6,-3.8]] as const)g.fillRect(q,w,.9,.9);return}
  // A shirt: neck, sleeves, hem.
  g.beginPath();[[-1.1,-2.9],[0,-2],[1.1,-2.9],[3.6,-1.4],[2.6,.3],[1.8,-.1],[1.8,3],[-1.8,3],[-1.8,-.1],[-2.6,.3],[-3.6,-1.4]].forEach(([x,y],i)=>i?g.lineTo(x!,y!):g.moveTo(x!,y!));g.closePath();g.fill()
}
