import type {Mesh,MeshStandardMaterial} from 'three'
import {schoolWall} from './school-wall.ts'
import {schoolFoot} from './school-foot.ts'
/** 教業中學, Rua de Roma, Escola Kao Yip.
 * Original visual reconstruction with the supplied OpenStreetMap footprint.
 * © OpenStreetMap contributors, ODbL 1.0. No source images or third-party marks.
 */
import type {Building,Point} from '../world/types.ts'
import {Face} from './hang-kei-kit.ts'
import {Campus} from './school-surfaces.ts'
import {jaime,roma,xian} from './school-faces.ts'
import {court,interiors} from './school-court.ts'

export const schoolIds:number[]=[192179930]
function nearest(b:Building,x:number,z:number):Point{
 return b.points.reduce((a,p)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(a[0]-x,a[1]-z)?p:a)
}

export function createSchool(buildings:Building[],worn=false){
 const group=new Campus()
 const b=buildings.find(item=>item.id===schoolIds[0]&&item.points.length>=6)
 if(!b)return group.finish()
 const [ne,nw,sw,bend,far,se]=[[127,7],[11,6],[11,22],[73,22],[73,63],[127,63]].map(([x,z])=>nearest(b,x,z))
 const cap=b.height??24.6
 group.sheet('trim').top(b.points,cap,0x958f84)
 const corners=[ne,nw,sw,bend,far,se]
 for(let i=0;i<corners.length;i++){
   const edge=new Face(group,corners[i],corners[(i+1)%corners.length])
   edge.plane('trim',0,edge.length,-.065,.105,0,0x534d47)
 }
 const front=new Face(group,ne,nw)
 // The opaque interior slab backs cut windows and prevents the sun projecting through the block.
 front.plane('trim',.11,front.length-.119,.08,cap-.1,-5.3,0x413f3b)
 const right=new Face(group,se,ne)
 right.plane('trim',.121,right.length-.113,.08,cap-.1,-5.323,0x413f3b)
 roma(front,cap)
 const end=new Face(group,nw,sw)
 jaime(end,cap,worn)
 xian(right,cap)
 court(new Face(group,sw,bend),cap,false)
 court(new Face(group,bend,far),cap,true)
 court(new Face(group,far,se),cap,false,true)
 interiors(front,sw[1],far[1])
 const done=group.finish(),wall=worn?schoolWall((u,y,d)=>end.point(u,y,d),end.length-5.1,cap-.3):undefined
 if(wall)done.add(wall)
 const bays=right.length*.5+.971-9.424,foot=worn?schoolFoot((u,y,d)=>right.point(u,y,d),.06,bays-.06):undefined
 if(foot)done.add(foot)
 // Fired clay a few summers old, not fresh orange paint.
 if(worn)for(const m of done.children)if(m.name==='school-tile')((m as Mesh).material as MeshStandardMaterial).color.setRGB(.72,1.06,1.5)
 return done
}
