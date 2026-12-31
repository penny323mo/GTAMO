import type {BufferGeometry,Mesh} from 'three'

/** Push the sheet metal in where a blow landed. The first dent gives this one
 * vehicle a copy of the shared mesh; the rest reuse it. */
export function dent(skins:readonly Mesh[],owned:Set<BufferGeometry>,x:number,y:number,z:number,dx:number,dz:number,depth:number){
  const reach=.55+depth*2.1,seed=x*31.7+z*17.3
  for(const [layer,skin] of skins.entries()){
    if(!owned.has(skin.geometry)){skin.geometry=skin.geometry.clone();owned.add(skin.geometry)}
    const on=skin.geometry.userData.mounted as [number,number]|undefined
    const stiff=(skin.geometry.userData.stiff??[]) as [number,number,number,number,number][]
    const g=skin.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color')
    for(const s of stiff){
      const [from,to,px,py,pz]=s,at=(e:number)=>Math.max(0,1-Math.hypot(px+e-x,(py-y)*.62,pz-z)/reach)**1.25
      // A flat part comes to rest on whatever stands out furthest behind it.
      const f=Math.min(at(0),at(-.26),at(.26))
      if(!f)continue
      const wave=Math.sin(px*7.3+seed)*Math.sin(py*8.1-seed)*Math.cos(pz*6.7+seed*.5)
      const k=depth*f*(.86+.3*wave)-.03*Math.min(1,f*3),mx=dx*k+wave*.02*f,my=-depth*.16*f,mz=dz*k-wave*.018*f
      for(let i=from;i<to;i++)p.setXYZ(i,p.getX(i)+mx,p.getY(i)+my,p.getZ(i)+mz)
      s[2]+=mx;s[3]+=my;s[4]+=mz
    }
    for(let i=0;i<p.count;i++){
      if(stiff.some(s=>i>=s[0]&&i<s[1]))continue
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i)
      const d=Math.hypot(px-x,(py-y)*.62,pz-z)
      if(d>=reach||py<.17)continue
      const f=(1-d/reach)**1.25
      // Creases: neighbouring points fold by different amounts, but every
      // copy of one corner moves alike, so that no seam opens.
      const u=Math.round(px*50),v=Math.round(py*50),w=Math.round(pz*50)
      const fold=Math.sin(u*.61+seed)*Math.sin(v*.83-seed)*Math.cos(w*.57+seed*.5)
      // The metal itself bends in broad waves. Lamps and plates sit on it, so
      // they have to read the same wave or the panel comes through them.
      const wave=Math.sin(px*7.3+seed)*Math.sin(py*8.1-seed)*Math.cos(pz*6.7+seed*.5)
      const k=depth*f*(.86+.3*wave)-(on&&i>=on[0]&&i<on[1]?.022*Math.min(1,f*3):0)
      p.setXYZ(i,px+dx*k+wave*.02*f,py-depth*.16*f+wave*.024*f*Math.min(1,depth*3),pz+dz*k-wave*.018*f)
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
