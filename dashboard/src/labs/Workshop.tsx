import {useEffect,useState} from 'react'
import {records,type Records,type RecordRow} from '../journal/records'
import type {Library} from '../journal/library'
import {budget,fields,ledgerCSV,numeric,validateRow,type Register,type Entry} from './registers'
import {DataTable,Tabs,useLocal,exportJSON} from './tools'
import {display,saveFile} from './Plot'

function Graph({edges}:{edges:RecordRow[]}){
  const vertices=[...new Set(edges.flatMap(e=>[e.subject,e.object]))].filter(Boolean)
  const [selected,focus]=useState('')
  const centre=vertices.includes(selected)?selected:vertices[0]
  const links=edges.filter(e=>e.subject===centre||e.object===centre)
  const [page,go]=useState(0)
  const visible=links.slice(page*8,page*8+8)
  function pick(name:string){focus(name);go(0)}
  if(!centre)return <p>Add a relationship to connect components, decisions and issues.</p>
  return <section className="panel labStack"><div className="labRow"><h2>Knowledge Graph</h2>
    <select aria-label="Focus node" value={centre} onChange={e=>pick(e.target.value)}>{vertices.map(n=><option key={n}>{n}</option>)}</select></div>
    <svg viewBox="0 0 760 395" className="heat" role="group" aria-label="Connected records">
      {visible.map((e,i)=>{
        const angle=i*Math.PI*2/visible.length
        const x=380+260*Math.cos(angle),y=198+155*Math.sin(angle)
        const other=e.subject===centre?e.object:e.subject
        return <g key={i} onClick={()=>pick(other)} style={{cursor:'pointer'}}>
          <line x1="380" y1="198" x2={x} y2={y} stroke="#725535" strokeWidth="2"/>
          <rect x={x-103} y={y-22} width="206" height="44" rx="8" fill="#28231e" stroke="#ad8051"/>
          <text x={x} y={y-3} textAnchor="middle" fill="#eee2cf" fontSize="14">{other.slice(0,25)}</text>
          <text x={x} y={y+14} textAnchor="middle" fill="#79d9be" fontSize="12">{(e.subject===centre?'→ ':'← ')+e.relation.slice(0,22)}</text>
          <title>{e.subject+' → '+e.relation+' → '+e.object}</title>
        </g>
      })}
      <rect x="275" y="170" width="210" height="56" rx="12" fill="#efbe73"/>
      <text x="380" y="203" textAnchor="middle" fontSize="15">{centre.slice(0,23)}</text>
    </svg>
    <div className="labActions"><button disabled={!page} onClick={()=>go(page-1)}>Previous</button>
      {links.length} links<button disabled={(page+1)*8>=links.length} onClick={()=>go(page+1)}>Next</button></div>
  </section>
}

const modes=Object.keys(fields) as Register[]
export function Workshop({book}:{book:Library}){
  const [entries,save,error]=useLocal<Entry[]>('workshop.v1',[])
  const [project,select]=useState('rolllab')
  const [kind,show]=useState<Register>('Print Manager')
  const [form,set]=useState<RecordRow>({})
  const [warning,warn]=useState('')
  const [editing,edit]=useState(-1)
  const [ledger,load]=useState<Records>({Costs:[],Manufacturing:[]})
  const [failed,fail]=useState(false)
  useEffect(()=>{
    let active=true
    load({Costs:[],Manufacturing:[]});fail(false)
    records(book.files,book.ledgers,project).then(r=>{if(active)load(r)}).catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[project,book])
  function reset(){set({});edit(-1);warn('')}
  const local=entries.filter(e=>e.project===project)
  const matches=entries.map((e,i)=>({...e,i})).filter(e=>e.kind===kind&&(kind==='Component Library'||e.project===project))
  const rows=matches.map(e=>e.row)
  const sums=budget(kind==='Budget Planner'?rows:[],ledger.Costs)
  const columns=fields[kind]
  const inventory=kind==='Component Library'
  const edges:RecordRow[]=[
    ...book.notes.filter(n=>n.project===project).map(n=>({subject:project,relation:n.kind,object:n.title})),
    ...book.studies.filter(s=>s.record.project===project).map(s=>({subject:project,relation:'experiment',object:s.record.id})),
    ...local.map(({row,kind:k})=>k==='Knowledge Graph'?row:{subject:project,relation:k,object:row.component||row.part})
  ]
  return <>
    <div className="labRow"><h1>Workshop</h1>
      <select aria-label="Workshop project" value={project} onChange={e=>{select(e.target.value);reset()}}>{book.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
    <Tabs active={kind} items={modes} select={k=>{show(k);reset()}}/>
    <small>Browser records stay separate from the read-only journal. The component library spans all projects. Export a copy before clearing site data.</small>
    {(error||failed)&&<p role="alert">{error||'Notebook records unavailable.'}</p>}
    {kind==='Budget Planner'&&<section className="panel labStats">
      {Object.entries(sums).map(([k,v])=><div key={k}>{k}<strong>{display(v,' €')}</strong></div>)}
      <div>Actual − planned<strong>{display(sums.actual===undefined?undefined:sums.actual-sums.planned,' €')}</strong></div>
    </section>}
    {kind==='Knowledge Graph'&&<Graph key={project} edges={edges}/>}
    <div className="labGrid">
      <form className="panel labStack" onSubmit={e=>{
        e.preventDefault()
        try{
          const next={kind,project:editing<0?project:entries[editing].project,row:validateRow(kind,form)}
          save(editing<0?[...entries,next]:entries.map((entry,i)=>i===editing?next:entry));reset()
        }catch(e){warn((e as Error).message)}
      }}>
        <h2>{kind}</h2>
        {kind==='Budget Planner'&&<small>Quote per unit. Count shipping once. Actual spending comes from the project cost ledger.</small>}
        {columns.map(k=><label key={k}>{k.replaceAll('_',' ')}
          <input type={numeric.has(k)?'number':k==='date'||k==='next_check'?'date':'text'} step="any" min={numeric.has(k)?0:undefined}
            required={!['notes','next_check'].includes(k)} value={form[k]??''} onChange={e=>set({...form,[k]:e.target.value})}/>
        </label>)}
        <div className="labActions"><button className="gold">{editing<0?'Add record':'Update'}</button>
          <button type="button" onClick={reset}>Clear form</button></div>
        {warning&&<p role="alert">{warning}</p>}
      </form>
      <section className="panel labStack"><h2>Local records · {rows.length}</h2>
        {kind==='Print Manager'&&<small>{rows.reduce((n,r)=>n+Number(r.mass_g),0)} g · {rows.reduce((n,r)=>n+Number(r.duration_min),0)} min including failed attempts</small>}
        <DataTable columns={['Actions',...(inventory?['Project']:[]),...columns]} rows={matches.map(e=>[
          <div className="labActions"><button onClick={()=>{set(e.row);edit(e.i)}}>Edit</button>
            <button onClick={()=>{if(window.confirm('Remove this local record?')){save(entries.filter((_,i)=>i!==e.i));reset()}}}>Remove</button></div>,
          ...(inventory?[e.project]:[]),...columns.map(k=>e.row[k])])}/>
        <div className="labActions">
          <button disabled={!rows.length} onClick={()=>saveFile('records.csv',ledgerCSV(['project',...columns],matches.map(e=>({...e.row,project:e.project}))),'text/csv')}>Export CSV</button>
          <button disabled={!entries.length} onClick={()=>exportJSON('workshop',entries)}>Export all JSON</button>
        </div>
      </section>
    </div>
    {kind==='Print Manager'&&ledger.Manufacturing.length>0&&<section className="panel labStack"><h2>Journal · recorded prints</h2>
      <DataTable columns={columns} rows={ledger.Manufacturing.map(r=>columns.map(k=>r[k]??'—'))}/></section>}
  </>
}
