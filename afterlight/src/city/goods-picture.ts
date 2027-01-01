/** Shop walls modelled and lit in Blender (tools/blender/goods.py), sixteen on
 * one sheet. Until it has arrived, or if it never does, the drawn walls stay. */
export const goodsOrder=['grocer','pharmacy','books','clothes','shoes','bags','electric','phones','hardware','flowers','bakery','tea','toys','fruit','optician','watches'] as const
export type Goods=typeof goodsOrder[number]
/** Where a wall lies on the sheet, as shares of its width and height. */
export const goodsAt=(g:Goods)=>{const i=goodsOrder.indexOf(g);return [i%4/4,(i>>2)/4,.25,.25] as const}
let sheet:ImageBitmap|undefined,asked:Promise<void>|undefined
const waiting=new Set<(s:ImageBitmap)=>void>()
export function loadGoods(){
  return asked??=(async()=>{
    if(typeof createImageBitmap==='undefined')return
    try{const r=await fetch('./assets/goods.webp');if(!r.ok)return;sheet=await createImageBitmap(await r.blob());for(const w of waiting)w(sheet);waiting.clear()}catch{/* the drawn walls stay */}
  })()
}
/** Calls back at once when the sheet is here, otherwise when it lands. Gives back a way to stop waiting. */
export function withGoods(use:(s:ImageBitmap)=>void){
  if(sheet)use(sheet);else waiting.add(use)
  return ()=>{waiting.delete(use)}
}
export function drawGoods(c:CanvasRenderingContext2D,s:ImageBitmap,g:Goods,x:number,y:number,w:number,h:number,part:readonly [number,number,number,number]=[0,0,1,1]){
  const at=goodsAt(g),u=at[0]+part[0]*at[2],v=at[1]+part[1]*at[3],a=at[2]*part[2],b=at[3]*part[3]
  c.drawImage(s,u*s.width+1,v*s.height+1,a*s.width-2,b*s.height-2,x,y,w,h)
}
