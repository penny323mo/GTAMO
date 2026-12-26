// Stored values are ordinal IDs. Append choices without renumbering earlier ones.
export const shapes={
  face:['清朗','方正','柔和','修長'],eyes:['杏眼','狹長','圓眼','自然'],
  nose:['直挺','小巧','寬鼻','柔線'],mouth:['微揚','薄唇','飽滿','平唇'],
  ears:['貼耳','小耳','闊耳','自然'],hair:['斜瀏海','微分','高側梳','蓬鬆','短碎','流風'],
} as const
export const palette={
  fabric:[['深海藍','#24405d'],['松石綠','#39878f'],['墨黑','#25262c'],['雲白','#e3e3d9'],
    ['酒紅','#942f40'],['沙金','#c9a66b'],['橄欖綠','#627057'],['赤陶','#cc633d'],
    ['冰藍','#91b8cf'],['丁香灰','#9087aa'],['石板灰','#626870'],['咖啡','#664638']],
  hair:[['墨黑','#201e1d'],['黑茶','#372821'],['栗棕','#67412f'],['琥珀','#9e673c'],
    ['銀灰','#9b9da0'],['鉛灰','#4d5054'],['棗紅','#65282c'],['冷棕','#665451']],
  iris:[['琥珀','#bb793d'],['深啡','#774534'],['海藍','#5ca6e3'],['青玉','#55ae96'],['霧紫','#ad7cd4'],['鋼灰','#8293a6']],
  skin:[['瓷白','#f2d0b7'],['米杏','#e9bd9b'],['暖膚','#d9a581'],['蜜糖','#c58d68'],
    ['古銅','#ad7555'],['小麥','#905d43'],['深棕','#764a36'],['可可','#5e392c']],
} as const
export const colourChoices={shirt:'fabric',pants:'fabric',shoes:'fabric',bag:'fabric',hairColor:'hair',skin:'skin',iris:'iris'} as const
export const limits={height:[155,198],build:[-100,100],shoulders:[-100,100],muscle:[0,100]} as const
export const builds=[
  {name:'纖瘦',build:-76,shoulders:-42,muscle:14},
  {name:'勻稱',build:-8,shoulders:8,muscle:28},
  {name:'健碩',build:22,shoulders:64,muscle:84},
  {name:'厚實',build:84,shoulders:43,muscle:38}
] as const
export type Feature=keyof typeof shapes
export type Dye=keyof typeof colourChoices
export type Measure=keyof typeof limits
export type Look={version:1}&Record<Feature|Dye|Measure,number>
export const originalLook:Readonly<Look>=Object.freeze({
  version:1,face:3,eyes:3,nose:3,mouth:3,ears:3,hair:3,
  skin:2,hairColor:0,iris:2,shirt:1,pants:0,shoes:5,bag:7,
  height:179,build:0,shoulders:0,muscle:0,
})
export const baseLook:Readonly<Look>=Object.freeze({
  version:1,face:0,eyes:0,nose:0,mouth:0,ears:0,hair:5,
  skin:2,hairColor:0,iris:0,shirt:0,pants:6,shoes:3,bag:7,
  height:179,build:-8,shoulders:8,muscle:28,
})
export function choices(key:Feature|Dye){
  return Object.hasOwn(shapes,key)?shapes[key as Feature].length:palette[colourChoices[key as Dye]].length
}
export function readLook(raw:unknown):Look{
  const look={...baseLook}
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!('version' in raw)||raw.version!==1)return look
  for(const key of Object.keys(look) as (Feature|Dye|Measure|'version')[]){
    if(key==='version'||!Object.hasOwn(raw,key))continue
    const n=(raw as Partial<Look>)[key]
    if(typeof n!=='number'||!Number.isFinite(n))continue
    if(Object.hasOwn(limits,key)){
      const [min,max]=limits[key as Measure]
      look[key]=Math.max(min,Math.min(max,Math.round(n)))||0
    }else if(Number.isInteger(n)&&n>=0&&n<choices(key as Feature|Dye))look[key]=n
  }
  return look
}
export function randomLook():Look{
  const result={...baseLook}
  for(const key of Object.keys({...shapes,...colourChoices}) as (Feature|Dye)[])
    result[key]=Math.floor(Math.random()*choices(key))
  for(const key of Object.keys(limits) as Measure[]){
    const [min,max]=limits[key]
    result[key]=Math.round(min+(max-min)*(.5*Math.random()+.5*Math.random()))||0
  }
  return result
}
export function proportions(look:Look){
  const height=look.height/100
  const scale=height/1.785669
  const radius=(.303+look.build*.00026+look.shoulders*.00015+look.muscle*.00010)*scale
  return {height,scale,radius}
}
