import {condenser,type Batch,type BuildingCollider,type BuildingPlacement,type Detail} from './architecture.ts'
import {boards,type ShopAnchor,type SignFaces} from './shop-signs.ts'
import {backs,th,tiles,tw,wallOf,type StockFaces,type Tile} from './shop-stock.ts'
import type {Shop,Trade} from './trades.ts'

const eats=new Set(['cafe','noodles','bakery','tea']),wears=new Set(['clothes','shoes'])
const recess=2.75,lower=4.25,head=2.62
/** The sign over a shop: how wide it is and how high. */
export const signSize=(w:number)=>({w:Math.min(w-.12,8.4),h:1.04})
type Look={frame:number;base:number;ink:number;stone:number;clear:boolean}
const hex=(s:string)=>parseInt(s.slice(1),16)
const frames=[0x9aa1a3,0x3a3d42,0xb8bdbe,0x4b3524,0x6f8578],bases=[0xa9cdbb,0x3f7f5f,0xd9ddd8,0x5b4030,0xb33a2e,0x2f6ea5,0xc9b48c,0x7a8a90]
const stones=[0x8f857a,0x6b625b,0xa39a8c,0x55504c,0x9b7f70,0x7f8a88]
const looks:Look[]=boards.map((b,i)=>({frame:frames[i%5]!,base:bases[(i*3)%8]!,ink:hex(i%3?b.ground:b.band),stone:stones[(i*5)%6]!,clear:i%4===2}))
const food=new Set<Trade>(['cafe','noodles']),counterTrades=new Set<Trade>(['pharmacy','bakery','phones','optician','pawn','tea','laundry','property'])

/** One shop with its own depth: a step, glazing or an open front, stock and
 * furniture behind it, a full-width sign, and often the door to the flats. */
export function emitFront(p:BuildingPlacement&{shop:Shop},b:Batch,detail:Detail,signs?:SignFaces,stock?:StockFaces,
  colliders?:BuildingCollider[],anchors?:ShopAnchor[]){
  b.place(p)
  const {shop,seed}=p,w=p.width,front=p.depth/2,inner=front-recess,look=looks[shop.look]!,arcade=shop.front==='arcade'
  const gate=w>7.6?1.3:0,side=seed%2?1:-1,W=w-.4-gate,cx=-side*gate/2
  const glass=arcade?inner+.62:front-.24,L=cx-W/2,R=cx+W/2
  const bays=Math.max(2,Math.round(W/1.6)),bw=W/bays,door=Math.min(bays-1,1+(seed>>>4)%Math.max(1,bays-1))
  const shut=shop.front==='shut',open=shop.front==='open',floor=.17
  const doorX=L+(door+.5)*bw
  const spots=arcade?[]:Array.from({length:bays},(_,i)=>i).filter(i=>i!==door).map(i=>b.point(L+(i+.5)*bw,front+.42))
  anchors?.push({zh:shop.zh,pt:shop.pt,...b.point(doorX,arcade?inner+1.2:front+.7),yaw:p.yaw,seed,front:{trade:shop.trade,shut,spots}})
  if(colliders){
    if(arcade){
      const n=Math.max(1,Math.round((w-.44)/4.2))
      for(let i=0;i<=n;i++)colliders.push({kind:'column',...b.point((w-.44)*(i/n-.5),front-.29),width:.44,depth:.52,yaw:p.yaw,seed})
      colliders.push({kind:'column',...b.point(0,inner+.33),width:w,depth:.66,yaw:p.yaw,seed})
    }else colliders.push({kind:'column',...b.point(0,front-.32),width:w,depth:.56,yaw:p.yaw,seed})
  }
  // Printed surfaces are the same at every distance, so nothing pops.
  if(stock){
    const wall=wallOf(shop.trade),z=inner+.05,parts=Math.max(1,Math.round(W/5.4)),pw=W/parts
    if(shut){
      // One roller to about three metres, every other one turned round, with a guide rail between.
      const sheets=Math.max(1,Math.round(W/3.1)),sw=W/sheets,t=seed%3?tiles.shutter:tiles.shutterOld
      for(let i=0;i<sheets;i++){
        const l=L+i*sw,r=l+sw,turned=(i+seed)%2===1,from:Tile=turned?[t[0]+t[2],t[1],-t[2],t[3]]:t
        stock.outside.front(p,(l+r)/2,0,glass,sw,head,from)
        if(i)stock.outside.front(p,l,0,glass+.03,.11,head,tiles.dark)
      }
      // Whatever has been stuck on since it closed, at its real size and rarely level.
      for(let i=0,n=1+(seed>>>2)%4,x=-W*.36+(seed>>>5)%5*.12;i<n&&x<W*.4;i++){
        const t=[tiles.rent,tiles.notice,tiles.poster2,tiles.rent,tiles.offer,tiles.price][(seed>>>(i*3+4))%6]!,h=t===tiles.rent?.72:.44+(seed>>>i)%3*.08,wide=h*t[2]/t[3]
        const y=1.12+(seed>>>(i*2+1))%5*.13,tip=((seed>>>(i+7))%5-2)*.022,l=cx+x,z=glass+.018+i*.002
        stock.outside.quad(p,[[l,y,z],[l+wide,y+tip,z],[l+wide-tip,y+h+tip,z],[l-tip,y+h,z]],t)
        x+=wide+.1+(seed>>>(i*3+2))%6*.2
      }
    }
    else{
      for(let i=0;i<parts;i++)stock.front(p,L+(i+.5)*pw,floor,z,pw,2.72,wall)
      if(!arcade){
        const s:Tile=food.has(shop.trade)||shop.trade==='salon'?tiles.plain:[wall[0],wall[1],wall[2]*.5,wall[3]]
        stock.quad(p,[[L,floor,glass],[L,floor,z],[L,2.89,z],[L,2.89,glass]],s);stock.quad(p,[[R,floor,z],[R,floor,glass],[R,2.89,glass],[R,2.89,z]],s)
      }
      stock.quad(p,[[L,2.89,glass],[R,2.89,glass],[R,2.89,z],[L,2.89,z]],tiles.plain)
      stock.quad(p,[[L,floor,glass],[R,floor,glass],[R,floor,z],[L,floor,z]],tiles.floor,1,1)
      if(!open)for(let i=0,n=seed%4;i<n;i++){
        const k=(seed>>>(3+i*3))%bays;if(k===door)continue
        // A chemist does not put up a menu, nor a noodle shop a picture of a summer dress.
        const own=eats.has(shop.trade)?tiles.menu:wears.has(shop.trade)?tiles.poster2:tiles.offer
        const t=[tiles.notice,tiles.offer,tiles.poster,own,tiles.price,own][(seed>>>(i*4+5))%6]!,h=.62,wide=Math.min(bw*.8,h*t[2]/t[3])
        stock.front(p,L+(k+.5)*bw,1.05+((seed>>>i)%3)*.16,glass-.035,wide,h,t)
      }
    }
    if(!shut&&!arcade&&stocked(shop.trade)){
      const from=islandOf(shop.trade,wall)
      for(const [i,x] of islands(L,R,doorX).entries()){
        const slip=(seed>>>i*2)%4*.12*tw,t:Tile=[from[0]+slip,from[1],from[2],from[3]],front=(inner+glass)/2+.36
        stock.front(p,x,floor+.1,front,1.06,1.26,t)
      }
    }
    if(gate){
      const gx=side*(w/2-.2-gate/2),gz=arcade?inner+.62:front-.34
      stock.outside.front(p,gx,.12,gz,gate-.16,2.3,tiles.gate);stock.outside.front(p,gx,2.46,gz+.02,gate-.16,.42,tiles.vent)
      stock.outside.quad(p,[[side*(w/2-.2),1,gz+.02],[side*(w/2-.2),1,Math.min(front-.05,gz+.6)],[side*(w/2-.2),1.8,Math.min(front-.05,gz+.6)],[side*(w/2-.2),1.8,gz+.02]],tiles.mail)
    }
    if(open&&!shut){
      // Goods set out on the step, tilted towards the pavement.
      const t:Tile=shop.trade==='flowers'?[wall[0]+tw*.04,wall[1]+th*.68,tw*.4,th*.32]:shop.trade==='fruit'?tiles.fruit:tiles.boxes,n=Math.max(1,Math.round(W/2.6)),k=(W-1.3)/n
      for(let i=0;i<n;i++){const x=L+(i+.5)*k,h=k*.46;stock.quad(p,[[x-h,.52,front+.02],[x+h,.52,front+.02],[x+h,.98,front-.78],[x-h,.98,front-.78]],t)}
    }
  }
  const sign=signSize(w),sy=3.62
  signs?.face(p,0,sy,front+.262,sign.w,sign.h,0)
  // The band over the opening, the full width of the building's bay.
  b.box(0,sy,front+.11,w-.02,sign.h+.08,.28,look.ink)
  b.box(0,(head+3.08)/2,front-.12,w,3.08-head+.02,.34,look.stone)
  // Party walls between neighbours.
  for(const x of [-1,1])b.box(x*(w/2-.1),lower/2,front-.22,.2,lower,.46,look.stone)
  if(gate)b.box(side*(w/2-.2-gate),head/2+.1,arcade?inner+.4:front-.24,.12,head+.2,arcade?.7:.42,look.stone)
  if(arcade){
    const n=Math.max(1,Math.round((w-.44)/4.2))
    for(let i=0;i<=n;i++){
      const x=(w-.44)*(i/n-.5)
      b.box(x,lower/2,front-.29,.44,lower,.52,seed%2?0xc9c0ae:look.stone)
      if(!detail)b.box(x,.24,front-.29,.52,.48,.6,look.stone)
    }
  }
  if(detail===2)return
  const metal=look.frame
  // Step and threshold.
  if(!arcade)b.box(cx,.085,front-.1,W+.1,.17,.74,look.stone)
  else b.box(0,.085,inner+.45,w-.2,.17,.6,look.stone)
  b.box(cx,head,glass,W,.1,.1,metal,'iron')
  if(!open||shut)for(let i=0;i<=bays;i++)if(!shut||!i||i===bays)b.box(L+i*bw,head/2+.08,glass,.07,head,.09,metal,'iron')
  if(!open&&!shut){
    for(let i=0;i<bays;i++){
      const x=L+(i+.5)*bw
      b.box(x,head/2+.1,glass,bw-.06,head-.1,.018,0xcfe0e2,'pane')
      if(i===door)continue
      if(!look.clear)b.box(x,floor+.3,glass+.01,bw-.06,.6,.05,look.base)
      b.box(x,look.clear?floor+.06:floor+.62,glass,bw,.07,.1,metal,'iron')
    }
    // The door stands a little open in some shops.
    b.box(doorX,2.22,glass,bw,.07,.1,metal,'iron')
    const ajar=seed%3===0?.5:0
    if(detail===0){
      for(const s of [-1,1])b.box(doorX+s*(bw/2-.09)*(s>0&&ajar?.35:1),1.19,glass-(s>0?ajar:0),.06,2.02,.06,metal,'iron')
      b.box(doorX+(bw/2-.2)*(ajar?.3:1),1.12,glass+.07-ajar,.035,.62,.045,0xd9dcdb,'iron')
    }
  }
  if(detail)return
  // Tubes on the ceiling, seen through the glass all day.
  const depth=glass-inner
  if(!shut)for(let i=0,n=Math.max(1,Math.round(W/3));i<n;i++)b.box(L+(i+.5)*W/n,2.82,inner+depth*.55,Math.min(1.5,W/n*.7),.05,.16,0xfffbee,seed%3?'cool':'warm')
  if(shut){b.box(cx,.06+floor,glass+.03,W,.09,.06,0x5a5f60,'iron');b.box(cx,.62,glass+.05,.16,.1,.05,0x33383a,'iron')}
  else if(!arcade)furnish(b,shop.trade,L,R,inner,glass,doorX,seed,look)
  if(open)for(let i=0,n=Math.max(1,Math.round(W/2.6)),k=(W-1.3)/n;i<n;i++){
    const x=L+(i+.5)*k
    b.box(x,.48,front-.38,k*.92,.86,.78,0x76552f,'masonry',0,0)
    b.box(x,.56,front+.03,k*.94,.16,.05,0x9a7443)
  }
  // Rolled shutter box, bracket lamp and cable run on the band.
  b.box(cx,head+.24,front+.06,W*.98,.26,.2,0x9da3a3,'iron')
  b.box(0,sy+sign.h/2+.07,front+.2,w-.02,.05,.5,look.stone)
  if(seed%2)for(let i=0,n=Math.round(w/2.4);i<n;i++){const x=(i+.5-n/2)*w/n;b.box(x,sy+.64,front+.52,.03,.03,.56,0x3b4142,'iron');b.box(x,sy+.6,front+.82,.24,.1,.16,0xe7e2cf,'warm',0,.5)}
  if(seed%5===1)awning(b,cx,W,front,look.ink>0xd00000?0x9b3b34:look.ink)
}
function awning(b:Batch,cx:number,W:number,z:number,color:number){
  const n=Math.max(4,Math.round(W/.62))
  for(let i=0;i<n;i++){const x=cx+(i+.5-n/2)*W/n,t=i%2?color:0xefe8d6
    b.box(x,2.83,z+.72,W/n+.004,.04,1.32,t,'masonry',0,.3);b.box(x,2.56,z+1.34,W/n+.004,.2,.03,t)}
}
/** Trades with free-standing shelves in the middle of the floor. */
const stocked=(t:Trade)=>!food.has(t)&&!counterTrades.has(t)&&t!=='salon'&&t!=='clothes'
function islands(L:number,R:number,doorX:number){
  const n=Math.max(1,Math.floor((R-L)/2.1)),out:number[]=[]
  for(let i=0;i<n;i++){const x=L+(i+.5)*(R-L)/n;if(Math.abs(x-doorX)>=.85)out.push(x)}
  return out
}
/** A piece of the shop's own wall, as wide and high as the shelves standing in front of it. */
function islandOf(trade:Trade,[x,y]:Tile):Tile{
  const w=.19*tw,h=.42*th
  return trade==='flowers'?[x+tw*.02,y+th*.57,w,h]:trade==='electric'?[x+tw*.02,y+th*.60,w*1.3,h*.95]:trade==='fruit'?[x+tw*.02,y+th*.56,w,h]:trade==='hardware'?[x+tw*.51,y+th*.5,w*.7,h]:[x+tw*.02,y+th*.45,w,h]
}
function furnish(b:Batch,trade:Trade,L:number,R:number,inner:number,glass:number,doorX:number,seed:number,look:Look){
  const W=R-L,mid=(inner+glass)/2,y=.17
  if(food.has(trade)){
    for(let i=0,n=Math.floor(W/1.55);i<n;i++){
      const x=L+(i+.5)*W/n
      if(Math.abs(x-doorX)<.65)continue
      const z=mid+(i%2?.35:.1),seat=[0xa83a2c,0x2f6b57,0xc48a3a][seed%3]!
      b.box(x,y+.74,z,.7,.04,.7,0xe9e0cd);b.box(x,y+.37,z,.07,.74,.07,0x6a6d6d,'iron')
      for(const s of [-1,1]){b.box(x,y+.45,z+s*.52,.36,.05,.32,seat,'drum');b.box(x,y+.22,z+s*.52,.05,.44,.05,0x55595a,'iron')}
      b.box(x-.16,y+.83,z+.1,.07,.15,.07,0xc9302c,'drum');b.box(x+.1,y+.8,z-.1,.09,.1,.09,0xf4f1e6,'drum')
    }
    return
  }
  if(trade==='salon'){
    for(let i=0,n=Math.floor(W/1.5);i<n;i++){const x=L+(i+.5)*W/n;if(Math.abs(x-doorX)<.6)continue
      b.box(x,y+.5,mid+.1,.56,.12,.54,0x1f1d20);b.box(x,y+.86,mid+.36,.54,.66,.1,0x1f1d20);b.box(x,y+.24,mid+.1,.09,.44,.09,0xb9bfc1,'iron')}
    return
  }
  if(trade==='clothes'){
    for(let i=0,n=Math.floor(W/1.3);i<n;i++){const x=L+(i+.5)*W/n;if(Math.abs(x-doorX)<.62)continue
      const t=[0xc94f4f,0x2f4a6d,0xe8dfcc,0x4d6b52,0xd9a441,0x222226][(seed+i)%6]!
      // A dressed torso on a stand near the glass.
      b.box(x,y+1.22,glass-.5,.4,.58,.24,t);b.box(x,y+.8,glass-.5,.44,.36,.26,[0x2b2d38,0xb99c7c,t][i%3]!);b.box(x,y+.32,glass-.5,.05,.64,.05,0x8d9296,'iron');b.box(x,y+1.62,glass-.5,.16,.22,.17,0xe8d6c3,'drum')
      b.box(x,y+.02,glass-.5,.36,.03,.36,0x8d9296,'drum')}
    return
  }
  if(counterTrades.has(trade)){
    const cw=W*.62,x=doorX>(L+R)/2?L+cw/2+.1:R-cw/2-.1
    b.box(x,y+.46,mid+.15,cw,.92,.5,look.base);b.box(x,y+.95,mid+.15,cw+.06,.06,.58,0xeae5d8)
    b.box(x-cw*.3,y+1.1,mid+.15,.34,.26,.3,0x2a2e30);b.box(x-cw*.3,y+1.3,mid+.12,.32,.2,.04,0x15181a)
    for(let i=0;i<4;i++)b.box(x+cw*(-.1+i*.13),y+1.04,mid+.18,.16,.12+.05*((seed>>>i)%3),.14,[0xd8332e,0xf1b51d,0x2c7fc4,0x2f9e5b][(i+seed)%4]!)
    return
  }
  // Island shelving that leaves the way in clear.
  for(const x of islands(L,R,doorX)){
    b.box(x,y+.68,mid+.1,1.14,1.36,.48,0xb7ab95);b.box(x,y+1.38,mid+.1,1.18,.04,.54,0xd8d2c4)
    b.box(x,y+.05,mid+.1,1.18,.1,.54,0x6f6a62)
  }
}

/** The wall left between a shop and the corner of its building: tiled or
 * rendered, with a stone foot, pipes, meter boxes, bills and a back door. */
/** Which of the painted walls stands here: a pattern over the map, and one half
 * of them to each side of a shop, so no two that touch are alike. */
export function backOf(p:{x:number;z:number;yaw:number},along:number){
  const x=p.x+along*Math.cos(p.yaw),z=p.z-along*Math.sin(p.yaw)
  // Stepping through the eight in turn halves the repeats a random pick gives within a stone's throw.
  return ((Math.floor(x/2.5)*2+Math.floor(z/2.5))%8+8)%8*2+(along>0?1:0)
}
export function emitReturn(p:{x:number;z:number;yaw:number;seed:number},l:number,r:number,b:Batch,detail:Detail,stock?:StockFaces){
  const w=r-l,seed=Math.abs(p.seed),old=seed%3===0,x=(l+r)/2
  if(w<.2)return
  const stone=stones[(seed>>>4)%6]!
  if(stock){
    // One owner to about three metres. Neighbours along a street never match.
    const n=Math.max(1,Math.round(w/3)),k=w/n,at=backOf(p,x)
    for(let i=0;i<n;i++){
      const t=backs[(at+i*3)%16]!,share=Math.min(1,k/2.7),cut:Tile=[t[0]+(1-share)*t[2]/2,t[1],t[2]*share,t[3]]
      stock.outside.front(p,l+(i+.5)*k,.42,.03,k,2.7,cut)
    }
    if(w>.8&&seed%3===0){const t=seed%2?tiles.notice:tiles.rent;stock.outside.front(p,w>2?r-.75:x,1.2,.045,.5*t[2]/t[3],.5,t)}
  }
  b.place(p)
  b.box(x,.21,.05,w,.42,.12,stone)
  b.box(x,3.66,.05,w,1.18,.16,old?0x9c968a:0xc3bcae)
  if(detail===2)return
  b.box(x,3.06,.09,w,.1,.24,stone)
  if(detail)return
  const px=seed%2?r-.16:l+.16
  b.box(px,2.1,.13,.09,4.2,.09,old?0x8b8f8c:0xd8d5c8,'drum')
  for(const y of [.8,2,3.3])b.box(px,y,.09,.15,.04,.14,0x6b6f6d,'iron')
  // What stands out from the paint, matched to the wall it belongs to.
  if(w>1.8&&stock){
    const n=Math.max(1,Math.round(w/3)),k=w/n,at=backOf(p,x),u=Math.max(1,k/2.7)*2.7/256
    for(let i=0;i<n;i++){
      const kind=(at+i*3)%16,cx=l+(i+.5)*k,px=(v:number)=>cx+(v-128)*u,y=(v:number)=>.42+(256-v)*2.7/256
      if(kind===0)for(const [a,q,ww,hh] of [[110,30,130,4],[110,122,130,4],[46,76,4,94],[174,76,4,94]] as const)b.box(px(a),y(q),.16,ww*u,hh*.0105,.26,0x7a7f7b,'iron')
      else if(kind===1)b.box(cx,y(150),.09,k*.86,.07,.09,0x7c5a44,'drum')
      else if(kind===2)b.box(px(136),y(34),.16,100*u,.07,.3,0x8a8d88)
      else if(kind===6)b.box(px(209),(y(150)+4.2)/2,.17,46*u,4.2-y(150),.28,0x9aa1a2,'iron')
      else if(kind===8)b.box(px(109),y(52),.16,158*u,.2,.26,0x6f7a80,'iron')
      else if(kind===12)b.box(px(128),.5,.14,116*u,.12,.3,0x77736a)
      else if(kind===15)b.box(px(196),2.1,.12,9*u,4.2,.1,0xa92a20,'drum')
      else if(kind===7)b.box(px(187),y(60),.12,80*u,.05,.2,0x7d887f)
    }
  }
  if(w>2.4)condenser(b,x-w*.12,3.6,.1)
}
