import {useState} from 'react'
import {ArrowDownWideNarrow,ArrowUpWideNarrow,ChevronRight,Search} from 'lucide-react'
import {matching,type Note} from './library'

export function dateLabel(date:string){
  if(!date||!Number.isFinite(Date.parse(date)))return date||'Undated'
  return new Date(date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'})
}

export function NoteList({notes,open}:{notes:Note[],open:(n:Note)=>void}){
  return <div className="jLog">{notes.map(n=>
    <button key={n.path} onClick={()=>open(n)}>
      <time dateTime={n.date}>{dateLabel(n.date)}</time>
      <div><span className="jCode">{n.phase!==undefined?'M'+n.phase+'　/　':''}{n.kind}</span>
        <strong>{n.title}</strong><p>{n.body}</p>
      </div><ChevronRight/>
    </button>)}</div>
}

export function Timeline({notes,open}:{notes:Note[],open:(n:Note)=>void}){
  const [query,search]=useState('')
  const [kind,filter]=useState('')
  const [phase,choose]=useState('')
  const [old,reverse]=useState(false)
  const found=matching(notes,query,kind,phase)
  if(!notes.length)return <section className="panel"><h2>Timeline</h2><p>Open a notebook to read local entries. Only this browser tab can use the selected files.</p></section>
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
