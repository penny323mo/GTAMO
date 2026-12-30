/** One small container for the street figures and their motions: a JSON
 * directory followed by aligned typed arrays. Read by src/actors/figure-pack.ts. */
export function pack(meta,arrays){
  const list=[];let at=0
  for(const [name,a] of Object.entries(arrays)){
    list.push({name,type:a.constructor.name,at,length:a.length});at+=Math.ceil(a.byteLength/4)*4
  }
  const text=Buffer.from(JSON.stringify({...meta,arrays:list})),head=Math.ceil((text.length+4)/4)*4
  const out=Buffer.alloc(head+at,32);out.fill(0,head);out.writeUInt32LE(head-4,0);text.copy(out,4)
  for(const [i,a] of Object.values(arrays).entries())Buffer.from(a.buffer,a.byteOffset,a.byteLength).copy(out,head+list[i].at)
  return out
}
