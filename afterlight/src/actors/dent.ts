import type {BufferGeometry,Mesh} from 'three'

/** Push the sheet metal in where a blow landed. The first dent gives this one
 * vehicle a copy of the shared mesh; the rest reuse it. */
export function dent(skins:readonly Mesh[],owned:Set<BufferGeometry>,x:number,y:number,z:number,dx:number,dz:number,depth:number){
  const reach=.55+depth*2.1,seed=x*31.7+z*17.3
  for(const [layer,skin] of skins.entries()){
    if(!owned.has(skin.geometry)){skin.geometry=skin.geometry.clone();owned.add(skin.geometry)}
    const g=skin.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color')
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i)
      const d=Math.hypot(px-x,(py-y)*.62,pz-z)
      if(d>=reach||py<.17)continue
      const f=(1-d/reach)**1.25
      // Creases: neighbouring points fold by different amounts, but every
      // copy of one corner moves alike, so that no seam opens.
      const u=Math.round(px*50),v=Math.round(py*50),w=Math.round(pz*50)
      const fold=Math.sin(u*.61+seed)*Math.sin(v*.83-seed)*Math.cos(w*.57+seed*.5)
      const k=depth*f*(.78+.55*fold)
      p.setXYZ(i,px+dx*k+fold*.035*f,py-depth*.16*f+fold*.05*f*Math.min(1,depth*3),pz+dz*k-fold*.03*f)
      if(n)n.setXYZ(i,...unit(n.getX(i)+fold*1.3*f,n.getY(i)+fold*.9*f,n.getZ(i)-fold*1.2*f))
      if(c){
        const dark=layer===2?1-.93*Math.min(1,f*2.2):1-.5*Math.max(0,f-.35)*(1+fold)
        c.setXYZ(i,c.getX(i)*dark,c.getY(i)*dark,c.getZ(i)*dark)
      }
    }
    p.needsUpdate=true
    if(n)n.needsUpdate=true
    if(c)c.needsUpdate=true
  }
}
function unit(x:number,y:number,z:number):[number,number,number]{
  const l=Math.hypot(x,y,z)||1
  return [x/l,y/l,z/l]
}
