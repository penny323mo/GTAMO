/** Roofs of the map that stand on posts with nothing but air below: taxi ranks,
 * bus stations, covered walks, petrol stations. A roof over a tower is none of these. */
export const isCanopy=(b:{kind?:string;base?:number;height:number|null})=>b.kind==='roof'&&(b.height===null||b.height-(b.base??0)<=12)
/** The posts below them all carry this number among the solids. */
export const postId=1957013296
