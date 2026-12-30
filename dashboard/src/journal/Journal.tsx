import {Media} from './media'
import {SearchPanel} from './SearchPanel'
import {Journey,ConceptPlate} from './Journey'
import {Research} from './Research'
import type {Summary} from '../archive'
import {Registers} from './Registers'
import {useEffect,useState} from 'react'
import {Search,ArrowRight,ChevronRight,Milestone,BookOpen,Layers3,Waypoints} from 'lucide-react'
import type {useNotebook} from './Notebook'
import {Timeline,NoteList} from './Timeline'
import {Reader,ArchiveView} from './Reader'
import type {Note} from './library'
import {dependencies,progress,type Project} from './projects'
import {Plate} from './Plate'
import './journal.css'

const views=['Journey','Overview','Roadmap','Timeline','Research','Manufacturing','Costs','Archive'] as const
type View=typeof views[number]

function MapView({project,index,select,notes,open}:{project:Project,index:number,select:(n:number)=>void,notes:Note[],open:(n:Note)=>void}){
  const {phases}=project
  const phase=phases[index]
  const needs=dependencies(phases,index)
  const pending=needs.filter(i=>phases[i].state!=='Complete')
  const decision=notes.find(n=>n.phase===index&&n.phaseState)
  return <div className="jMap">
    <div className="jSteps">{phases.map((p,i)=>
      <button key={i} aria-pressed={index===i} onClick={()=>select(i)}>
        <span className="jCode">M{i}</span>{p.title}{p.state&&<small>{p.state}</small>}<ChevronRight/>
      </button>)}</div>
    <article className="panel jChapter" key={index}>
      <div className="jCode">M{index}　/　{phase.state??'Planned'}</div>
      <h2>{phase.title}</h2><p>{phase.goal}</p>
      {decision&&<button className="jLink" onClick={()=>open(decision)}>Status entry · {decision.title}<ChevronRight/></button>}
      {pending.length>0&&phase.state!=='Complete'&&<small>Waiting for {pending.map(i=>'M'+i).join(', ')}</small>}
      <h3>Verification</h3><p>{phase.check}</p>
      {needs.length>0&&<><h3>Depends on</h3><div className="jActions">{needs.map(i=>
        <button key={i} onClick={()=>select(i)}>M{i} · {phases[i].title}</button>)}</div></>}
      <div className="jActions">
        {index>0&&<button onClick={()=>select(index-1)}>Previous</button>}
        {index<phases.length-1&&<button onClick={()=>select(index+1)}>Next milestone <ArrowRight/></button>}
      </div>
      <NoteList notes={notes.filter(n=>n.phase===index)} open={open}/>
    </article>
  </div>
}

export function Journal({notebook,runs,play,initialProject}:{initialProject?:string,notebook:ReturnType<typeof useNotebook>,runs:Summary[],play:(id:number)=>void}){
  const {projects}=notebook.book
  const [selectedId,setProject]=useState(initialProject??projects[0].id)
  const project=projects.find(p=>p.id===selectedId)??projects[0]
  const id=project.id
  const notes=notebook.book.notes.filter(n=>n.project===project.id)
  const [selection,open]=useState<Note|string>()
  const note=typeof selection==='string'?selection:notebook.book.notes.find(n=>n.path===selection?.path)
  const [searching,setSearch]=useState(false)
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(!note&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();setSearch(true)
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[note])
  const [view,setView]=useState<View>('Overview')
  const [phase,setPhase]=useState(0)
  const {phases}=project
  const {done,current:next,ready}=progress(phases)
  const current=next<0?phases.length-1:next
  function openPhase(i:number){setPhase(i);setView('Roadmap');window.scrollTo(0,0)}
  function choose(id:string){setProject(id);setView('Overview');setPhase(0);window.scrollTo(0,0)}
  return <main className="wrap journal">
    <div className="jBar">
      <div className="jBrand"><BookOpen/> Journal
        <select aria-label="Project" value={project.id} onChange={e=>choose(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button aria-label="Search all projects" title="Search all projects (⌘ K / Ctrl K)" onClick={()=>setSearch(true)}><Search/></button>
      </div>
      {notebook.control}
      <div className="jTabs">{views.map(v=><button key={v} aria-pressed={v===view} onClick={()=>setView(v)}>{v}</button>)}</div>
    </div>
    <Media.Provider value={notebook.book.files}>
    <div key={view} className="jPage">
      {view==='Journey'&&<Journey book={notebook.book} choose={choose} open={open}/>}
      {view==='Overview'&&<>
        <section className="jHero">
          <div className="jCaption">
            <div className="jCode">{project.serial}　/　{project.subject}</div>
            <h1>{project.name}</h1>
            <p>{project.intro}</p>
            <button className="jPrimary" onClick={()=>openPhase(current)}>Explore roadmap <ArrowRight/></button>
          </div>
          {project.id==='rolllab'?<Plate/>:<ConceptPlate serial={project.serial}/>}
        </section>
        <section className="panel jRoute">
          <div className="row"><h2><Waypoints/> Project roadmap</h2><small>{done} / {phases.length} complete</small></div>
          <progress aria-label="Completed milestones" value={done} max={phases.length}/>
          <div className="jTrack">{phases.map((p,i)=>
            <button key={i} title={p.title+' · '+(p.state??(ready[i]?'Ready':'Waiting'))} aria-current={i===next?'step':undefined} aria-label={'M'+i+' '+p.title} data-state={p.state} onClick={()=>openPhase(i)}>
              <span/>M{i}
            </button>)}</div>
        </section>
        <div className="jGrid">
          <section className="panel"><h2><Milestone/> {next<0?'Final milestone':'Current milestone'}</h2>
            <button className="jLink" onClick={()=>openPhase(current)}>M{current} · {phases[current].title}<ChevronRight/></button>
            <p>{phases[current].check}</p>
          </section>
          <section className="panel"><h2><Layers3/> Milestone status</h2>
            {phases.map((p,i)=>(p.state||ready[i])&&<button className="jLink" key={i} onClick={()=>openPhase(i)}>M{i} · {p.title}<small>{p.state??'Ready'}</small></button>)}
          </section>
        </div>
        {!!notes.length&&<section className="panel jLatest"><div className="row"><h2><BookOpen/> Latest entries</h2>
          <button onClick={()=>setView('Timeline')}>Timeline <ArrowRight/></button></div>
          <NoteList notes={notes.slice(0,3)} open={open}/></section>}
      </>}
      {view==='Roadmap'&&<MapView project={project} index={phases[phase]?phase:current} select={openPhase} notes={notes} open={open}/>}
      {(view==='Manufacturing'||view==='Costs')&&<Registers book={notebook.book} project={id} view={view}/>}
      {view==='Research'&&<Research key={id} book={notebook.book} project={id} notes={notes} open={open} runs={runs} play={play}/>}
      {view==='Archive'&&<ArchiveView notes={notes} files={notebook.book.files} show={open}/>}
      {view==='Timeline'&&<Timeline notes={notes} open={open}/>}
    </div>
    </Media.Provider>
    {searching&&<SearchPanel book={notebook.book} close={()=>setSearch(false)} select={hit=>{
      setSearch(false)
      choose(hit.project)
      if(hit.phase!==undefined)openPhase(hit.phase)
      if(hit.entry!==undefined){
        setView(hit.section==='Experiment'?'Research':hit.section==='File'?'Archive':'Timeline')
        open(hit.entry)
      }
    }}/>}
    {note&&<Reader files={notebook.book.files} entry={note} close={()=>open(undefined)}/>}
  </main>
}
