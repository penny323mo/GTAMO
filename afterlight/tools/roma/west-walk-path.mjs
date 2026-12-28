// Browser QA route only. Coordinates stay on the surveyed graph. No in-game warp.
export const westRoute=paths=>footwayRoute(paths,[[751608925,6,0],[1230745078,0,2],[826813145,11,4],[826813144,1,0]])

export function footwayRoute(paths,segments){
 const points=[],parts=[]
 let length=0
 for(const [id,first,last] of segments){
  const path=paths.find(p=>p.id===id)
  if(!path||path.kind!=='footway'||path.layer!==0||path.tunnel||path.bridge)throw Error('Missing ground footway '+id)
  const start=length
  for(let i=first;;i+=Math.sign(last-first)){
   const xz=path.points[i],node=path.nodes[i],prev=points.at(-1)
   if(!xz||!Number.isFinite(node))throw Error('Missing surveyed point '+id)
   const d=prev?Math.hypot(xz[0]-prev.xz[0],xz[1]-prev.xz[1]):0
   if(prev&&i===first){
    if(d!==0||node!==prev.node)throw Error('Disconnected footway '+id)
   }else{
    if(prev&&!(d>0))throw Error('Zero length segment '+id)
    length+=d
    points.push({node,xz,s:length})
   }
   if(i===last)break
  }
  parts.push({id,start,end:length})
 }
 return {parts,points,length}
}

export function westPose({points,length},metres){
 // Ease to a stop on the last footway 0.76 m before the entrance marker.
 // At the marker the near edge of the 3.14 m board fills more than the lens.
 const progress=Math.min(length,Math.max(0,metres))
 const s=progress-.76*(Math.max(0,progress-length+2)/2)**2
 const i=points.findIndex((v,i)=>i&&v.s>=s),a=points[i-1],b=points[i]
 const mix=(u,v,t)=>u+(v-u)*t,t=(s-a.s)/(b.s-a.s)
 const x=mix(a.xz[0],b.xz[0],t),z=mix(a.xz[1],b.xz[1],t)
 const smooth=(start,end)=>{
  const f=Math.max(0,Math.min(1,(s-start)/(end-start)))
  return f*f*(3-2*f)
 }
 // Follow EP6, turn towards the glazed canopy and lift the view up to the sign.
 const ep=Math.atan2(-1009.9-x,-254-z)
 let p4=Math.atan2(-964-x,-303.15-z)
 if(p4>0)p4-=2*Math.PI
 const sign=Math.atan2(-963.061-x,-302.61-z)
 if(s>length-2)p4=mix(p4,sign,smooth(length-2,length))
 return {s,x,y:1.67,z,yaw:mix(ep,p4,smooth(29,53)),pitch:.072+.572*smooth(length-7,length-.76)}
}
