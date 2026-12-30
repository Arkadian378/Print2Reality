import type {Folder} from './library'

export type NotebookFolder=Folder & {
  queryPermission(options:{mode:'read'}):Promise<PermissionState>
  requestPermission(options:{mode:'read'}):Promise<PermissionState>
}

// Store only the browser's structured-cloneable directory handle, never its contents.
export function savedFolder(value?:NotebookFolder|null):Promise<NotebookFolder|undefined>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('p2r-journal',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('folders')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      try{
        const tx=db.transaction('folders',value===undefined?'readonly':'readwrite')
        const store=tx.objectStore('folders')
        const key=location.pathname
        const read=value===undefined?store.get(key):undefined
        if(value===null)store.delete(key)
        else if(value)store.put(value,key)
        tx.oncomplete=()=>resolve(read?.result)
        tx.onabort=()=>reject(tx.error)
      }catch(e){reject(e)}
      finally{db.close()}
    }
  })
}

export async function allowed(folder:NotebookFolder,interactive=false){
  const options={mode:'read'} as const
  const state=await folder.queryPermission(options)
  if(state==='granted')return true
  return interactive&&state==='prompt'&&await folder.requestPermission(options)==='granted'
}
