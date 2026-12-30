type Arrays=Record<string,Float32Array|Uint16Array|Int16Array|Uint8Array|Int8Array>
const kinds={Float32Array,Uint16Array,Int16Array,Uint8Array,Int8Array}
/** Reads the container written by tools/people/pack.mjs. */
export function unpack<Meta>(data:ArrayBuffer):{meta:Meta;arrays:Arrays}{
  const size=new DataView(data).getUint32(0,true)
  if(size+4>data.byteLength)throw Error('人物檔案不完整')
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)))
  const arrays:Arrays={}
  for(const {name,type,at,length} of meta.arrays as {name:string;type:keyof typeof kinds;at:number;length:number}[]){
    const Kind=kinds[type]
    if(!Kind)throw Error('人物檔案格式不符 '+type)
    arrays[name]=new Kind(data,size+4+at,length)
  }
  return {meta,arrays}
}
