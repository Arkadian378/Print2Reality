import {Media,useURL} from './media'
import {useContext,useState} from 'react'
import {ArrowDownWideNarrow,ArrowUpWideNarrow,ChevronRight,Search,Paperclip} from 'lucide-react'
import {matching,type Note} from './library'

export function dateLabel(date:string){
  if(!date||!Number.isFinite(Date.parse(date)))return date||'Undated'
  return new Date(date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'})
}

function Still({file}:{file:File}){
  const url=useURL(file)
  return url?<img loading="lazy" decoding="async" src={url} alt=""/>:null
}

function Frames({note}:{note:Note}){
  const files=useContext(Media)
  const images=note.attachments.filter(path=>files.has(path)&&/\.(png|jpe?g|webp)$/i.test(path)).slice(0,3)
  if(!note.attachments.length)return null
  return <>
    {images.length>0&&<span className="jFrames" data-count={images.length}>
      {images.map(path=><Still file={files.get(path)!} key={path}/>)}
    </span>}
    <span className="jFiles"><Paperclip/>{note.attachments.length} linked {note.attachments.length===1?'file':'files'} · {note.attachments.map(p=>p.split('/').pop()).join('  /  ')}</span>
  </>
}

export function NoteList({notes,open}:{notes:Note[],open:(n:Note)=>void}){
  return <div className="jLog">{notes.map(n=>
    <button key={n.path} onClick={()=>open(n)}>
      <time dateTime={n.date}>{dateLabel(n.date)}</time>
      <div><span className="jCode">{n.phase!==undefined?'M'+n.phase+'　/　':''}{n.kind}{n.phaseState&&<span className="jDecision">{n.phaseState}</span>}</span>
        <strong>{n.title}</strong><p>{n.body}</p>
        <Frames note={n}/>
      </div><ChevronRight/>
    </button>)}</div>
}

export function Timeline({notes,open}:{notes:Note[],open:(n:Note)=>void}){
  const [query,search]=useState('')
  const [kind,filter]=useState('')
  const [phase,choose]=useState('')
  const [old,reverse]=useState(false)
  const found=matching(notes,query,kind,phase)
  if(!notes.length)return <section className="panel"><h2>Timeline</h2><p>Open a notebook to read local entries. The files stay on this device.</p></section>
  return <section>
    <div className="jFilters">
      <label><Search/><input type="search" placeholder="Search entries, dates and files" value={query} onChange={e=>search(e.target.value)}/></label>
      <select aria-label="Category" value={kind} onChange={e=>filter(e.target.value)}>
        <option value="">All categories</option>{[...new Set(notes.map(n=>n.kind))].map(k=><option key={k}>{k}</option>)}
      </select>
      <select aria-label="Milestone" value={phase} onChange={e=>choose(e.target.value)}>
        <option value="">All milestones</option>{[...new Set(notes.map(n=>n.phase))].sort((a,b)=>a!-b!).map(i=>i!==undefined&&<option key={i} value={i}>M{i}</option>)}
      </select>
      <button onClick={()=>reverse(!old)}>{old?<ArrowUpWideNarrow/>:<ArrowDownWideNarrow/>}{old?'Oldest':'Newest'} first</button>
      <small>{found.length} / {notes.length}</small>
    </div>
    {!found.length&&<button onClick={()=>{search('');filter('');choose('')}}>No matches · Reset filters</button>}
    <NoteList notes={old?found.reverse():found} open={open}/>
  </section>
}
