export type Wardrobe=readonly [coat:number,trim:number,pants:number,skin:number,hair:number,height:number,build:number,style:number]
export const tint=(a:number,b:number,t:number)=>{
  const channel=(k:number)=>Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t)
  return (channel(16)<<16)|(channel(8)<<8)|channel(0)
}
