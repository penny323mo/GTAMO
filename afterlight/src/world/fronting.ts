import type {District,Road} from './types.ts'
/** Streets that houses turn their fronts to: those with cars and those without. */
export const fronting=(d:Pick<District,'roads'|'paths'>)=>[...d.roads,...(d.paths as readonly Road[]).filter(p=>p.kind==='pedestrian'&&p.points.length>1)]
/** Lanes known for one shop after another. */
export const tradingLanes=new Set(['官也街','大三巴街','福隆新街','賣草地街','高尾街','木鐸街','連理街','板樟堂街','十月初五日街','關前正街','草堆街','大堂街'])
