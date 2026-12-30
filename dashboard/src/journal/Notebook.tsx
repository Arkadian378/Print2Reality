import {useRef,useState} from 'react'
import {FolderOpen,LockKeyhole,RefreshCw,Unplug} from 'lucide-react'
import {collect,empty,readLibrary,type Folder} from './library'

export function useNotebook(){
  const [book,setBook]=useState(empty)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const handle=useRef<Folder|null>(null)
  const input=useRef<HTMLInputElement>(null)
  const picker=(window as Window & {showDirectoryPicker?:()=>Promise<Folder>}).showDirectoryPicker
  async function load(refresh=false,snapshot?:File[]){
    if((!picker||(refresh&&!handle.current))&&!snapshot){input.current?.click();return}
    setBusy(true);setError('')
    try{
      const dir=snapshot?null:refresh?handle.current:await picker!.call(window)
      const files=dir?await collect(dir):new Map(snapshot!.map(f=>[f.webkitRelativePath.split('/').slice(1).join('/'),f]))
      const next=await readLibrary(files)
      handle.current=dir
      setBook(next)
    }catch(e){
      if(!(e instanceof DOMException&&e.name==='AbortError'))setError('Select the notebook folder containing a valid journal.json and check read access.')
    }finally{setBusy(false)}
  }
  const connected=book!==empty
  const control=<div className="jConnect">
    <input ref={input} hidden type="file" {...{webkitdirectory:''}} onChange={e=>{
      const list=Array.from(e.target.files??[])
      e.target.value=''
      if(list.length)void load(false,list)
    }}/>
    {connected?<><small><LockKeyhole/> Private · on device</small>
      <button disabled={busy} aria-label="Refresh notebook" title="Refresh notebook" onClick={()=>load(true)}><RefreshCw/></button>
      <button disabled={busy} aria-label="Disconnect notebook" title="Disconnect notebook" onClick={()=>{
        handle.current=null;setBook(empty);setError('')
      }}><Unplug/></button></>:
      <button disabled={busy} onClick={()=>load()}><FolderOpen/>{busy?'Opening…':'Open notebook'}</button>}
    {error&&<p role="alert">{error} {picker&&<button onClick={()=>input.current?.click()}>Select folder snapshot</button>}</p>}
    {!!book.missing.length&&<p role="status">{book.missing.length} missing attachments</p>}
  </div>
  return {book,control,connected}
}
