import {useEffect,useRef,useState} from 'react'
import {ChevronRight,Search,X} from 'lucide-react'
import type {Library} from './library'
import {searchLibrary,type Hit} from './search'

export function SearchPanel({book,select,close}:{book:Library,select:(h:Hit)=>void,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const [query,search]=useState('')
  const hits=searchLibrary(book,query)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog className="jReader jSearch" ref={ref} aria-label="Search all projects" onClose={close}>
    <div className="row">
      <label><Search/><input autoFocus type="search" value={query} aria-label="Search all projects"
        placeholder="Search all projects" onChange={e=>search(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&hits.length)select(hits[0])}}/></label>
      <button className="square" aria-label="Close search" onClick={close}><X/></button>
    </div>
    <small role="status">{query.trim()?hits.length+' results':'Projects, milestones, notes, filenames and experiments'}</small>
    {hits.map((hit,i)=><button key={i} className="jLink" onClick={()=>select(hit)}>
      <span><span className="jCode">{book.projects.find(p=>p.id===hit.project)?.name}　/　{hit.section}</span>
        {hit.title}<small>{hit.detail}</small></span><ChevronRight/>
    </button>)}
  </dialog>
}
