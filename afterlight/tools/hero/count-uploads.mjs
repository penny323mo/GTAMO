// Optional WebGL2 test instrumentation. Installed before boot on an
// isolated test page only. Do not include driver allocations in the count.
export function countUploads(){
 const gl=globalThis.WebGL2RenderingContext?.prototype
 if(!gl)return
 const write=gl.bufferSubData
 const bins=globalThis.__uploadBins=Object.create(null)
 gl.bufferSubData=function(target,dstOffset,src,offset=0,length=0){
   const result=Reflect.apply(write,this,arguments)
   if(target===this.ARRAY_BUFFER&&src instanceof Float32Array){
     const row=bins[src.byteLength]??={calls:0,bytes:0,max:0}
     // length=0 means the remainder of the source view, in elements.
     const bytes=(length||src.length-offset)*src.BYTES_PER_ELEMENT
     row.bytes+=bytes
     row.max=Math.max(row.max,bytes)
     row.calls++
   }
   return result
 }
}
