/** Original shop names. OSM building inscriptions are identified in
 * design/roma-west-lettering.md. No source photograph enters the atlas. */
export type Mark={zh:string;pt?:string;ink?:string;style?:'formal'|'neon'|'banner'|'vertical'|'menu'|'row'|'small'|'stamp'|'office'|'dishes'|'latin'}
export const milk='#fff3d6',gold='#ffd06c',aqua='#7df5e8',red='#ff5541'
const tc='"GTAmo UI TC","PingFang TC","Noto Sans CJK TC",sans-serif'
const formal='"Songti TC","GTAmo UI TC","PingFang TC",serif'
const roman='Georgia,"Times New Roman",serif',sans='"Avenir Next",Arial,sans-serif'

function menu(c:CanvasRenderingContext2D,w:number){
  c.fillStyle='#132d2c';c.fillRect(0,0,w,100)
  c.strokeStyle='#bd9753';c.lineWidth=1.2;c.strokeRect(2,2,w-4,96)
  c.fillStyle='#ffd383';c.font='800 12px '+tc;c.fillText('今日小菜',w*.226,13,w*.36)
  c.font='700 8px '+sans;c.fillText('PRATO DO DIA',w*.617,13,w*.41)
  c.fillText('MOP',w*.899,13,w*.142)
  const food=[['燒鴨','PATO ASSADO','38'],['牛肉麵','MASSA COM VACA','42'],['雙拼','DUAS CARNES','46'],['時菜','LEGUMES','16']]
  for(const [i,[zh,pt,price]] of food.entries()){
    const y=33+i*17.1
    c.fillStyle='#5d6752';c.fillRect(w*.047,y-9,w*.906,.48)
    c.fillStyle=milk;c.font='700 10.7px '+tc;c.fillText(zh,w*.203,y,w*.292)
    c.fillStyle='#bbd4c2';c.font='600 6.2px '+sans;c.fillText(pt,w*.59,y,w*.442)
    c.fillStyle='#ffb04b';c.font='800 12.4px '+sans;c.fillText(price,w*.896,y,w*.138)
  }
}

export function paintMark(c:CanvasRenderingContext2D,m:Mark,w:number){
  const {zh,pt,ink=milk,style}=m
  c.textAlign='center';c.textBaseline='middle'
  if(style==='menu'){menu(c,w);return}
  const chars=Array.from(zh)
  c.fillStyle=ink
  c.shadowColor='rgba(15,10,7,.53)';c.shadowOffsetY=1.2;c.shadowBlur=.7
  if(style==='office'){
    c.font='700 21px '+formal
    c.fillText(zh.slice(0,3),w/2,21,w*.81)
    c.fillText(zh.slice(3),w/2,46,w*.87)
    c.fillRect(w*.21,61,w*.58,.83)
    c.font='bold 7.1px '+roman
    c.fillText('TONG NAM AH',w/2,74,w*.88)
    c.fillText('CENTRAL COMÉRCIO',w/2,84,w*.88)
    return
  }
  if(style==='latin'){
    c.font='bold 79px '+roman;c.fillText(zh,w/2,53,w*.971);return
  }
  if(style==='dishes'){
    c.font='730 71px '+tc
    const centres=[.126,.463,.835]
    zh.split(' ').forEach((text,i)=>c.fillText(text,centres[i]*w,51,w*(i===2?.32:.254)))
    for(const x of [.298,.645]){
      c.beginPath();c.arc(x*w,51,6.3,0,2*Math.PI);c.fill()
    }
    return
  }
  if(style==='vertical'){
    const pitch=Math.min(90/chars.length,w*1.14)
    c.font='800 '+pitch*.885+'px '+tc
    for(const [i,ch] of chars.entries())c.fillText(ch,w/2,50+pitch*(i+.5-chars.length/2),w*.96)
    return
  }
  if(style==='stamp'){
    c.font='800 69px '+tc;c.fillText(zh,w/2,52,w*.79)
    return
  }
  if(style==='row'){
    const step=w/chars.length
    c.font='750 '+Math.min(81,step*.873)+'px '+tc
    chars.forEach((ch,i)=>c.fillText(ch,step*(i+.5),51,step*.88))
    return
  }
  const stone=style==='formal',spread=style==='banner'
  const title=pt?stone?66:38:51,subtitle=stone?18:82
  const size=Math.min(pt?stone?52:61:84,w/(chars.length+.28)*(stone?.86:1.04))
  const pitch=Math.min(size*(spread?1.62:stone?1.42:1.13),w/(chars.length+.08))
  if(style==='neon'){
    c.shadowColor=ink;c.shadowBlur=1.5;c.shadowOffsetY=0
  }
  c.font=(stone?'700 ':style==='neon'?'640 ':'780 ')+size+'px '+(stone?formal:tc)
  chars.forEach((ch,i)=>c.fillText(ch,w/2+pitch*(i+.5-chars.length/2),title,pitch*.982))
  if(pt){
    c.shadowBlur=.46;c.shadowColor='#21130f';c.shadowOffsetY=.6
    const colour=parseInt(ink.slice(1),16)
    const darkInk=(colour>>16)*.2126+((colour>>8)&255)*.7152+(colour&255)*.0722<107
    c.fillStyle=style==='neon'?aqua:stone||darkInk?ink:'#fff1cf'
    c.font=(stone?'bold 20px '+roman:'700 '+(style==='small'?17:21)+'px '+sans)
    c.fillText(pt,w/2,subtitle,w*.93)
  }
}
