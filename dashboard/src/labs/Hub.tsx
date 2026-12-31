import {sections,slug} from './sections'
import {useEffect,useState} from 'react'
import {ArrowRight,ArrowUpRight,BookOpen} from 'lucide-react'
import type {useNotebook} from '../journal/Notebook'
import {Plate} from '../journal/Plate'
import {ConceptPlate} from '../journal/Journey'
import {progress,type Project} from '../journal/projects'
import {records,spent} from '../journal/records'
import type {Library} from '../journal/library'
import {MeshView} from '../journal/MeshView'

function ProjectCard({p,book,open}:{p:Project,book:Library,open:()=>void}){
  const [cost,setCost]=useState('—')
  useEffect(()=>{
    let active=true
    records(book.files,book.ledgers,p.id).then(({Costs})=>{
      const total=Costs.reduce((sum,r)=>sum+spent(r),0)
      if(active)setCost(!Costs.length?'—':Number.isFinite(total)?'€'+total.toFixed(2):'Check ledger')
    }).catch(()=>{if(active)setCost('Unavailable')})
    return ()=>{active=false}
  },[p.id,book])
  const {done,current}=progress(p.phases)
  const latest=book.notes.find(n=>n.project===p.id)
  return <button className="panel projectCard" onClick={open}>
    <span className="jCode">{p.serial} <ArrowUpRight/></span>
    <strong>{p.name}</strong>{p.subject}
    <progress aria-label="Completed milestones" value={done} max={p.phases.length}/>
    <small>{done}/{p.phases.length} complete · {p.phases[current]?.state??(current<0?'Complete':'Planned')}</small>
    <small>{cost} recorded · {book.studies.filter(s=>s.record.project===p.id).length} experiments</small>
    <small>{latest?latest.date+' · '+latest.title:'No journal entries'}</small>
  </button>
}

export function Hub({notebook,open,work}:{notebook:ReturnType<typeof useNotebook>,open:(id:string)=>void,work:()=>void}){
  const {book}=notebook
  const [id,select]=useState('rolllab')
  const project=book.projects.find(p=>p.id===id)??book.projects[0]
  const mesh=book.notes.filter(n=>n.project===project.id).flatMap(n=>n.attachments)
    .find(path=>/\.stl$/i.test(path)&&book.files.has(path))
  return <main className="wrap lab">
    <div className="labRow"><h2><BookOpen/>Project Hub</h2>{notebook.control}</div>
    <section className="jHero">
      <div className="jCaption">
        <div className="jCode">{project.serial}　/　{project.subject}</div>
        <h1>{project.name}</h1><p>{project.intro}</p>
        <div className="labActions">
          {project.id==='rolllab'&&<button className="jPrimary" onClick={work}>Open workbench <ArrowRight/></button>}
          <button onClick={()=>open(project.id)}>Read journal</button>
        </div>
      </div>
      {mesh?<MeshView key={mesh} file={book.files.get(mesh)!}/>:project.id==='rolllab'?<Plate/>:<ConceptPlate serial={project.serial}/>}
    </section>
    <div className="labTiles labShortcuts">{sections.map(([title,Icon,detail])=>
      <a key={title} href={'#labs/'+slug(title)}><Icon/><div><strong>{title}</strong><small>{detail}</small></div></a>)}</div>
    <div className="labRow"><h2>Projects · {book.projects.length}</h2><small>{notebook.connected?'Private notebook':'Open a notebook to include your projects and activity.'}</small></div>
    <div className="labTiles">{book.projects.map(p=><ProjectCard key={p.id} p={p} book={book}
      open={()=>{select(p.id);window.scrollTo(0,0)}}/>)}</div>
  </main>
}
