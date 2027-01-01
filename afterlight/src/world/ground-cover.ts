import {landUse} from './greens.ts'

// General-use polygons include squares, paths, galleries and playing surfaces.
// The smaller, independently mapped planting polygons retain their own finish.
export function isLawn(id:number){
  if(id===168020944)return false // Praça de Ponte e Horta is a stone terrace.
  const t=landUse[id]
  if(t==='playground'||t==='recreation_ground')return false
  if(t==='park')return ![192180025,307049831,307049970,244524327].includes(id)
  return true
}
export const isGardenPath=(id:number)=>id===542097315||id===1031306889
