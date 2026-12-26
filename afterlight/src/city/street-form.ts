/** Local-space mesh builder for swept posts, branches and hard-edged trim. */
import {BufferGeometry,Color,Float32BufferAttribute,Vector3} from 'three';
import type {Pose} from './street-placement.ts';
export type V3=[number,number,number];
export type Ring=[number,number,number,number];
export class Form {
  private points:number[]=[];private colors:number[]=[];
  private indices:number[]=[];private tex:number[]=[];
  private tint=new Color();
  private x=0;private z=0;private c=1;private s=0;
  at(p:Pose){
    this.x=p.x;this.z=p.z;this.c=Math.cos(p.yaw);this.s=Math.sin(p.yaw);
    return this;
  }
  vertex(x:number,y:number,z:number,color:number,shade=1,u=0,v=0) {
    this.points.push(this.x+this.c*x+this.s*z,y,this.z-this.s*x+this.c*z);
    this.tint.setHex(color);
    this.colors.push(this.tint.r*shade,this.tint.g*shade,this.tint.b*shade);
    this.tex.push(u,v);
    return this.points.length/3-1;
  }
  tri(a:number,b:number,c:number){this.indices.push(a,b,c);}
  face(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,a,c,d);}
  quad(a:V3,b:V3,c:V3,d:V3,color:number){
    this.face(this.vertex(...a,color),this.vertex(...b,color),this.vertex(...c,color),this.vertex(...d,color));
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
    this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],color);
    this.quad([r,b,n],[l,b,n],[l,t,n],[r,t,n],color);
    this.quad([r,b,f],[r,b,n],[r,t,n],[r,t,f],color);
    this.quad([l,b,n],[l,b,f],[l,t,f],[l,t,n],color);
    this.quad([l,t,f],[r,t,f],[r,t,n],[l,t,n],color);
    this.quad([l,b,n],[r,b,n],[r,b,f],[l,b,f],color);
  }
  rod(a:V3,b:V3,radius:number,color:number,sides=6){
    this.tube([[...a,radius],[...b,radius]],color,sides,0);
  }
  column(x:number,z:number,profile:[number,number][],color:number,sides=8){
    this.tube(profile.map(([y,r])=>[x,y,z,r]),color,sides,3);
  }
  /** Parallel-transport a section along a path. End mask 1, 2 or 3 seals either or both ends. */
  tube(path:Ring[],color:number,sides=7,caps=0,ridge=0) {
    let last:number[]=[];
    const t=new Vector3(),a=new Vector3(),b=new Vector3(),u=new Vector3(1,0,0),v=new Vector3();
    for(let j=0;j<path.length;j++){
      const [x,y,z,r]=path[j],ring:number[]=[];
      a.fromArray(path[Math.max(0,j-1)]);b.fromArray(path[Math.min(path.length-1,j+1)]);
      t.subVectors(b,a).normalize();
      if(Math.abs(u.dot(t))>.95)u.set(0,0,1);
      if(Math.abs(u.dot(t))>.95)u.set(0,1,0);
      u.addScaledVector(t,-u.dot(t)).normalize();
      v.crossVectors(t,u);
      for(let i=0;i<sides;i++){
        const theta=2*Math.PI*i/sides,grain=Math.sin(i*2.409+j*.31);
        const radius=r*(1+ridge*grain),du=Math.cos(theta)*radius,dv=Math.sin(theta)*radius;
        ring.push(this.vertex(x+du*u.x+dv*v.x,y+du*u.y+dv*v.y,z+du*u.z+dv*v.z,color,
          1+grain*ridge*2,theta*.48,j*.254));
      }
      if(j)for(let i=0;i<sides;i++){
        const k=(i+1)%sides;
        this.face(last[i],last[k],ring[k],ring[i]);
      }
      const first=j===0,final=j===path.length-1;
      if((first&&caps&1)||(final&&caps&2)){
        const center=this.vertex(x,y,z,color);
        for(let i=0;i<sides;i++){
          const k=(i+1)%sides;
          if(first)this.tri(center,ring[k],ring[i]);else this.tri(center,ring[i],ring[k]);
        }
      }
      last=ring;
    }
  }
  get empty(){return this.indices.length===0;}
  geometry(uv=false){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.points,3));
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    if(uv)g.setAttribute('uv',new Float32BufferAttribute(this.tex,2));
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}
