import {progress} from './projects'
import {ArrowUpRight,Waypoints} from 'lucide-react'
import type {Library,Note} from './library'
import {dateLabel,NoteList} from './Timeline'

export function Journey({book,choose,open}:{book:Library,choose:(id:string)=>void,open:(n:Note)=>void}){
  return <section className="jJourney">
    <div className="jCode"><Waypoints/> Print2Reality　/　{book.projects.length} projects</div>
    <h1>Lab journey</h1>
    <div className="jShelf">{book.projects.map(p=>{
      const notes=book.notes.filter(n=>n.project===p.id)
      const {done,current}=progress(p.phases)
      const phase=p.phases[current]
      return <button className="panel" key={p.id} onClick={()=>choose(p.id)}>
        <span className="jCode">{p.serial} <ArrowUpRight/></span>
        <strong>{p.name}</strong><span>{p.subject}</span>
        <small>{phase?.state??(phase?'Planned':'Complete')}　/　{notes.length} entries</small>
        <progress aria-label={done+' of '+p.phases.length+' complete'} value={done} max={p.phases.length}/>
        {!!notes.length&&<small>Last entry · {dateLabel(notes[0].date)}</small>}
        {p.reuse&&<p>Potential reuse · {p.reuse}</p>}
      </button>
    })}</div>
    {book.notes.length>0&&<>
      <h2 className="jSub">Across projects</h2>
      <NoteList notes={book.notes.map(n=>({...n,kind:n.project+' / '+n.kind}))} open={open}/>
    </>}
  </section>
}

export function ConceptPlate({serial}:{serial:string}){
  return <div className="jConcept" aria-hidden="true">
    <svg viewBox="-200 -150 400 300" fill="none" stroke="currentColor">
      {[46,72,80,115,126].map(r=><circle key={r} r={r} opacity=".45"/>)}
      <circle r="99" strokeWidth="18" strokeDasharray="1 6" opacity=".8"/>
      <path d="M-180 0H180M0-140V140M-100-100L100 100M100-100L-100 100" strokeDasharray="3 5"/>
      <path d="M-115 0A115 115 0 0 1 0-115M80 0A80 80 0 0 1 0 80" strokeWidth="3"/>
      <text y="15" fontSize="48" stroke="none" fill="currentColor" textAnchor="middle">{serial.slice(-2)}</text>
    </svg>
  </div>
}
