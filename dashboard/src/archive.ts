import {csv,type Sample} from './model'

export type Run={id:number,samples:Sample[]}
export type Summary={id:number,count:number,controller:string,task:string}
function open(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('p2r-rolllab',1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('runs',{keyPath:'id'})
      req.result.createObjectStore('index',{keyPath:'id'})
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
async function transaction<T>(mode:IDBTransactionMode,work:(tx:IDBTransaction)=>IDBRequest<T>) {
  const db=await open()
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(['runs','index'],mode)
      const request=work(tx)
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(tx.error)
    })
  } finally {db.close()}
}
export const listRuns=():Promise<Summary[]>=>transaction('readonly',tx=>tx.objectStore('index').getAll())
export const readRun=(id:number):Promise<Run>=>transaction('readonly',tx=>tx.objectStore('runs').get(id))
export const saveRun=(samples:Sample[])=>transaction('readwrite',tx=>{
  const id=Date.now()
  const {controller,task}=samples.at(-1)!
  tx.objectStore('runs').add({id,samples})
  return tx.objectStore('index').add({id,controller,task,count:samples.length})
})
export const deleteRun=(id:number)=>transaction('readwrite',tx=>{
  tx.objectStore('runs').delete(id)
  return tx.objectStore('index').delete(id)
})
export function download(samples:Sample[]){
  const link=document.createElement('a')
  link.download='rolllab-demo-'+Date.now()+'.csv'
  link.href=URL.createObjectURL(new Blob([csv(samples)],{type:'text/csv'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
