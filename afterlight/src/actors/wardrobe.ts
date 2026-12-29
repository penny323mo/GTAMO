import {baseLook,readLook,type Look} from './appearance.ts'
import type {FigureFinish} from './figure-adapter.ts'

// Store one local outfit. No authentication or other game save is read or erased here.
function transaction(finish:FigureFinish,writing?:Look):Promise<{look:Look;finish:FigureFinish}>{
  // Keep the v1 'lead' record unchanged. Each guest URL can independently
  // opt into the editable character in the same transaction as a real save.
  const marker=finish==='tee'||finish==='casual'?'created:'+finish:undefined
  return new Promise((resolve,reject)=>{
    let expired=false
    const timer=window.setTimeout(()=>{expired=true;reject(Error('本機儲存逾時'))},3000)
    const fail=()=>{clearTimeout(timer);reject(Error('未能使用本機儲存'))}
    const request=indexedDB.open('afterlight-wardrobe',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('looks')
    request.onerror=fail
    request.onsuccess=()=>{
      clearTimeout(timer)
      const db=request.result
      if(expired){db.close();return}
      try{
        const tx=db.transaction('looks',writing?'readwrite':'readonly')
        const store=tx.objectStore('looks')
        const op=store.get('lead')
        const selected=marker&&!writing?store.get(marker):undefined
        op.onsuccess=()=>{
          if(!writing)return
          if(op.result?.version>1){tx.abort();return}
          store.put(readLook(writing),'lead')
          if(marker)store.put(true,marker)
        }
        tx.oncomplete=()=>resolve({look:readLook(op.result),
          finish:selected?.result===true&&op.result?.version===1?'natural':finish})
        tx.onabort=fail
      }catch{fail()}finally{db.close()}
    }
  })
}
export async function loadWardrobe(finish:FigureFinish){
  try{return await transaction(finish)}
  catch{return {look:{...baseLook},finish}}
}
export async function loadLook(){
  return (await loadWardrobe('ink')).look
}
export async function saveLook(look:Look,finish:FigureFinish='ink'){
  await transaction(finish,look)
}
