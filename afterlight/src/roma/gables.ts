import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,type Material} from 'three'
import {gableWalls} from './gable-walls.ts'

/** Puts a lived-in back on the big bare walls between the offices: stacks of
 * kitchen and bathroom windows, stair lights, pipes and condensers. Each stack
 * keeps one kind of room all the way up, as the plumbing does. */
type Wall=typeof gableWalls[number]
type Stack='kitchen'|'bath'|'stair'|'bare'
const wide=3,tall=3.2
const mixed=(n:number)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return (n^(n>>>15))>>>0}
const plans:readonly (readonly Stack[])[]=[
  ['kitchen','bath','bath','kitchen','bare'],['bath','bare','stair','bare','bath','kitchen'],
  ['kitchen','kitchen','bare','bath'],['bare','bath','kitchen','stair','kitchen','bath','bare'],
]
const seedOf=(w:Wall)=>mixed(Math.round(w[0]*7+w[2]*13+w[5]*101))
export const stackAt=(w:Wall,column:number):Stack=>{const s=seedOf(w),p=plans[s&3]!;return p[(column+(s>>>4))%p.length]!}

class Sheet{
  readonly at:number[]=[];readonly normal:number[]=[];readonly color:number[]=[];readonly uv:number[]=[];readonly index:number[]=[]
  quad(p:readonly (readonly [number,number,number])[],n:readonly [number,number,number],c:readonly [number,number,number],uv?:readonly [number,number,number,number]){
    const i=this.at.length/3
    p.forEach((q,k)=>{this.at.push(...q);this.normal.push(...n);this.color.push(...c);if(uv)this.uv.push(uv[k===1||k===2?2:0],uv[k>1?3:1])})
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  mesh(material:Material,name:string){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.at,3));g.setAttribute('normal',new Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new Float32BufferAttribute(this.color,3));if(this.uv.length)g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.index);g.computeBoundingSphere()
    const m=new Mesh(g,material);m.name=name;m.receiveShadow=true;return m
  }
}
/** What the foot of a wall holds in one three metre stretch, where the wall
 * comes down to the pavement and nothing else stands against it. */
export type Foot='door'|'shutter'|'louvre'|'bars'|'meters'|'bare'
const feet:readonly (readonly Foot[])[]=[['shutter','bare','door','bars','bare','louvre','shutter','meters'],['door','louvre','bare','shutter','shutter','bare','bars','door','meters'],['bars','bars','bare','door','meters','shutter','bare']]
export const footAt=(w:Wall,column:number):Foot=>{
  if(!(w[7]>>>column&1))return 'bare'
  const s=seedOf(w),p=feet[s%3]!;return p[(column+(s>>>6))%p.length]!
}
export function dressGables(glass:Material,walls:readonly Wall[]=gableWalls){
  const panes=new Sheet(),parts=new Sheet()
  for(const w of walls){
    const [from,low,out,nx,nz,cols,mask]=w,s=seedOf(w)
    const at=(u:number,y:number,d:number)=>[u*nz+(out+d)*nx,y,-u*nx+(out+d)*nz] as const
    // Front, top and both ends; nobody sees the rest from the street.
    const box=(u:number,y:number,ww:number,h:number,d:number,c:readonly [number,number,number],under=false)=>{
      const a=u-ww/2,b=u+ww/2,t=y+h
      parts.quad([at(a,y,d),at(b,y,d),at(b,t,d),at(a,t,d)],[nx,0,nz],c)
      if(h<2)parts.quad([at(a,t,d),at(b,t,d),at(b,t,0),at(a,t,0)],[0,1,0],c)
      if(under)parts.quad([at(a,y,0),at(b,y,0),at(b,y,d),at(a,y,d)],[0,-1,0],c)
      parts.quad([at(a,y,0),at(a,y,d),at(a,t,d),at(a,t,0)],[-nz,0,nx],c);parts.quad([at(b,y,d),at(b,y,0),at(b,t,0),at(b,t,d)],[nz,0,-nx],c)
    }
    const frame:readonly [number,number,number]=[[.62,.6,.55],[.5,.51,.5],[.7,.67,.6]][s>>>9&1]! as [number,number,number]
    const pane=(u:number,y:number,ww:number,h:number,n:number)=>{
      const col=n%8,row=1+(n>>>3)%7,tone=.4+(n>>>7)%8*.022
      panes.quad([at(u-ww/2,y,.03),at(u+ww/2,y,.03),at(u+ww/2,y+h,.03),at(u-ww/2,y+h,.03)],[nx,0,nz],[tone*.93,tone,tone*1.02],[col/8,row/8,(col+1)/8,(row+1)/8])
      box(u,y-.09,ww+.18,.09,.17,frame,true)
    }
    for(let c=0;c<cols;c++){
      const kind=footAt(w,c),u=from+(c+.5)*wide,n=mixed(s+c*37)
      if(kind==='bare')continue
      const paint=([[.2,.3,.27],[.34,.37,.39],[.36,.2,.15],[.25,.32,.4],[.45,.43,.38]] as const)[n%5]!,dark=[.07,.075,.08] as const
      const shade=(k:number)=>[paint[0]*k,paint[1]*k,paint[2]*k] as [number,number,number]
      if(kind==='door'){
        box(u,.12,1.3,2.35,.06,frame);box(u,.12,1.06,2.2,.09,paint);box(u,1.5,.5,.55,.1,dark);box(u+.42,1.05,.05,.2,.16,[.75,.73,.68],true)
        box(u,0,1.7,.13,.42,[.5,.49,.46]);box(u,2.62,1.7,.09,.6,shade(.9),true);box(u,2.42,.3,.12,.18,[1,.93,.74],true)
      }else if(kind==='shutter'){
        box(u,.1,2.6,2.75,.03,dark);box(u,2.7,2.74,.3,.28,shade(1.15),true)
        for(let k=0;k<13;k++)box(u,.14+k*.197,2.44,.165,.075,shade(k%2?1:.93),true)
        for(const e of [-1.28,1.28])box(u+e,.1,.1,2.62,.12,shade(.7))
      }else if(kind==='louvre'){
        box(u,.9,2.1,1.5,.05,dark);for(let k=0;k<10;k++)box(u,.93+k*.147,2,.07,.1,shade(1.3),true)
        box(u,.82,2.24,.08,.14,frame,true);box(u,2.38,2.24,.08,.14,frame,true)
      }else if(kind==='bars'){
        pane(u,1.15,1.7,1.25,n);for(let k=0;k<9;k++)box(u-.8+k*.2,1.1,.03,1.35,.13,[.62,.62,.58]);for(const y of [1.1,1.75,2.42])box(u,y,1.7,.035,.14,[.62,.62,.58])
      }else{
        for(let k=0;k<4;k++){const y=.95+(k>>1)*.62;box(u-.36+(k&1)*.72,y,.62,.54,.2,k===n%4?shade(1.3):[.55,.57,.55],true);box(u-.36+(k&1)*.72,y+.3,.22,.14,.21,dark)}
        box(u-.9,.15,.09,3,.12,[.5,.48,.44]);box(u+.95,.15,.13,3.1,.16,[.42,.41,.38])
      }
    }
    const free=(c:number,r:number)=>c>=0&&c<cols&&!!(mask[r]!>>>c&1)
    for(let c=0;c<cols;c++){
      const kind=stackAt(w,c),u=from+(c+.5)*wide,turn=mixed(s+c*7)
      for(let r=0;r<mask.length;r++){
        if(!free(c,r))continue
        const y=low+r*tall,n=mixed(s+c*131+r*17)
        if(kind==='kitchen'){
          pane(u-.2,y+1,1.35,1.25,n)
          if(y<46&&n%5<2){box(u+(n&32?.95:-.05),n&32?y+1.05:y+.2,.78,.54,.36,[.68,.68,.64],true)}
        }else if(kind==='bath'){pane(u-.62,y+1.35,.56,.72,n);pane(u+.62,y+1.35,.56,.72,n>>>5)}
        else if(kind==='stair')pane(u,y+(r%2?.5:.9),.9,1.1,n)
      }
      // A soil pipe beside the wet rooms, as long as the wall stays clear.
      if(kind==='bath'||kind==='kitchen'&&turn%3===0)for(let r=0;r<mask.length;r++){
        if(!free(c,r))continue
        let end=r;while(end+1<mask.length&&free(c,end+1))end++
        const tone=[.5,.42,.58][turn%3]!
        box(u+(kind==='bath'?0:1.36),low+r*tall,.13,(end-r+1)*tall,.17,[tone,tone*.97,tone*.9])
        r=end
      }
    }
  }
  const trim=new MeshStandardMaterial({name:'gable trim',vertexColors:true,roughness:.8})
  return {trim,meshes:[panes.mesh(glass,'gable windows'),parts.mesh(trim,'gable pipes and sills')]}
}
