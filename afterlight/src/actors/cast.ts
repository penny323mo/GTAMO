/** Everyone who can be drawn. Built by tools/people from tools/people/cast.json. */
export const playable=['male-10','police-male-05','suit','clerk','dark-shirt','black-tee','uncle','cap','polo','grandpa','male-08',
  'purple','brown-dress','pink-jacket','tee-jeans','auntie','sporty','office','cardigan','female-08'] as const
export type FigureId=typeof playable[number]
/** The street cast by the resident's stored variant, which also settles
 * whether it is a man or a woman. The person's own number picks the look. */
const residents:FigureId[][]=[['suit','clerk'],['pink-jacket','cardigan'],['dark-shirt','cap'],['tee-jeans','purple'],
  ['uncle','polo'],['auntie','brown-dress'],['office','sporty'],['grandpa','black-tee']]
/** Visitors from further away: about one passer-by in twelve. */
const visitors:FigureId[]=['male-08','female-08']
const women=new Set([1,3,5,6])
export const residentFigure=(variant:number,id=0):FigureId=>{
  const v=Math.abs(Math.trunc(variant))%residents.length,n=Math.abs(Math.imul(Math.trunc(id)|0,0x9e3779b1)>>>12)
  if(id&&n%12===5)return visitors[women.has(v)?1:0]
  // Few people wear a suit to the shops in this heat.
  if(v<2)return residents[v]![(n>>>4)%3?1:0]!
  if(v===6)return residents[6][(n>>>4)%3?1:0]
  return residents[v][(n>>>4)%residents[v].length]
}
/** The variant to give somebody so that nobody near them has the same body and
 * clothes: the one they were born with where that is free, else the one whose
 * nearest wearer is furthest off. */
export function unlike(id:number,variant:number,x:number,z:number,others:readonly {id:number;variant:number;figure?:string;x:number;z:number}[],reach=14){
  const near=others.map(o=>({who:o.figure??residentFigure(o.variant,o.id),d:Math.hypot(o.x-x,o.z-z)})).filter(o=>o.d<reach)
  let best=variant,far=-1
  for(let k=0;k<residents.length;k++){
    const v=(variant+k*3)%residents.length,who=residentFigure(v,id)
    const d=near.reduce((m,o)=>o.who===who?Math.min(m,o.d):m,Infinity)
    if(d===Infinity)return v
    if(d>far){far=d;best=v}
  }
  return best
}
