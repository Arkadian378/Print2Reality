import {useEffect,useRef,useState} from 'react'
import {FolderOpen,LockKeyhole,RefreshCw,Unplug} from 'lucide-react'
import {reconcileFiles,collect,empty,readLibrary} from './library'
import {allowed,savedFolder,type NotebookFolder} from './connection'

export function useNotebook(active:boolean){
  const [book,setBook]=useState(empty)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [folder,remember]=useState<NotebookFolder>()
  const [temporary,setTemporary]=useState(false)
  const disconnected=useRef(false)
  const input=useRef<HTMLInputElement>(null)
  const picker=(window as Window & {showDirectoryPicker?:()=>Promise<NotebookFolder>}).showDirectoryPicker
  const connected=book!==empty

  useEffect(()=>{
    if(disconnected.current||!active||connected||folder||!picker)return
    let cancelled=false
    setBusy(true)
    void (async()=>{
      try{
        const dir=await savedFolder()
        if(!dir||cancelled)return
        const granted=await allowed(dir)
        try{
          const next=granted?await readLibrary(await collect(dir)):empty
          if(!cancelled)setBook(next)
        }finally{if(!cancelled)remember(dir)}
      }catch{
        if(!cancelled)setError('Could not restore a saved notebook. Open the folder to reconnect.')
      }finally{if(!cancelled)setBusy(false)}
    })()
    return ()=>{cancelled=true;setBusy(false)}
  },[active,connected,folder,picker])

  useEffect(()=>{
    if(!active||!connected||busy||!folder)return
    let cancelled=false,running=false
    const dir=folder
    async function check(){
      if(document.hidden||running||cancelled)return
      running=true
      try{
        if(!await allowed(dir)){
          if(!cancelled){setBook(empty);setError('Read access expired. Reconnect to continue.')}
          return
        }
        const files=reconcileFiles(book.files,await collect(dir))
        if(!cancelled&&files!==book.files){
          const next=await readLibrary(files)
          if(!cancelled)setBook(next)
        }
        if(!cancelled)setError('')
      }catch{
        if(!cancelled)setError('Showing the last readable version. Retrying automatically.')
      }finally{running=false}
    }
    void check()
    const timer=window.setInterval(check,5000)
    document.addEventListener('visibilitychange',check)
    window.addEventListener('focus',check)
    return ()=>{
      cancelled=true
      clearInterval(timer)
      document.removeEventListener('visibilitychange',check)
      window.removeEventListener('focus',check)
    }
  },[active,connected,busy,folder,book.files])

  async function load(existing?:NotebookFolder,snapshot?:File[]){
    if(!snapshot&&(!picker||(connected&&!existing))){input.current?.click();return}
    setBusy(true);setError('')
    try{
      const dir=snapshot?undefined:existing??await picker!.call(window)
      if(existing&&!await allowed(existing,true)){
        setError('Read access is unavailable. Select the folder again.')
        setBook(empty)
        return
      }
      const files=dir?await collect(dir):new Map(snapshot!.map(f=>[f.webkitRelativePath.split('/').slice(1).join('/'),f]))
      const next=await readLibrary(files)
      if(!existing){
        try{await savedFolder(dir??null);setTemporary(!dir)}
        catch{setTemporary(true)}
      }
      remember(dir)
      setBook(next)
    }catch(e){
      if(!(e instanceof DOMException&&e.name==='AbortError'))setError('Select the notebook folder containing a valid journal.json and check read access.')
    }finally{setBusy(false)}
  }

  async function disconnect(){
    setBusy(true);setError('')
    disconnected.current=true
    try{if(folder)await savedFolder(null)}
    catch{if(!temporary)setError('Unable to forget the folder. Clear the site permission in this browser.')}
    finally{remember(undefined);setBook(empty);setBusy(false)}
  }

  const control=<div className="jConnect">
    <input ref={input} hidden type="file" {...{webkitdirectory:''}} onChange={e=>{
      const list=Array.from(e.target.files??[])
      e.target.value=''
      if(list.length)void load(undefined,list)
    }}/>
    {connected?<><small><LockKeyhole/> Private · {folder?(temporary?'live this session':'auto-refresh'):'snapshot'}</small>
      <button disabled={busy} aria-label="Refresh notebook" title="Refresh notebook" onClick={()=>load(folder)}><RefreshCw/></button>
    </>:<>
      {folder&&<button disabled={busy} onClick={()=>load(folder)}>Reconnect</button>}
      <button disabled={busy} onClick={()=>load()}><FolderOpen/>{busy?'Opening…':folder?'Change folder':'Open notebook'}</button>
      {picker&&!folder&&<small>Remembers this folder on this device</small>}
    </>}
    {(connected||folder)&&<button disabled={busy} aria-label="Disconnect notebook" title="Disconnect and forget folder" onClick={disconnect}><Unplug/></button>}
    {error&&<p role="alert">{error} {picker&&<button onClick={()=>input.current?.click()}>Select folder snapshot</button>}</p>}
    {!!book.missing.length&&<p role="status">{book.missing.length} missing attachments</p>}
  </div>
  return {book,control,connected}
}
