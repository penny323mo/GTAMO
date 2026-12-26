import {baseLook,readLook,type Look} from './appearance.ts'

// Store one local outfit. No authentication or other game save is read or erased here.
function transaction(writing?:Look):Promise<unknown>{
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
        op.onsuccess=()=>{
          if(!writing)return
          if(op.result?.version>1)tx.abort()
          else store.put(readLook(writing),'lead')
        }
        tx.oncomplete=()=>resolve(op.result)
        tx.onabort=fail
      }catch{fail()}finally{db.close()}
    }
  })
}
export async function loadLook(){
  try{return readLook(await transaction())}
  catch{return {...baseLook}}
}
export async function saveLook(look:Look){
  await transaction(look)
}
