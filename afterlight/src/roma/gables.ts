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
