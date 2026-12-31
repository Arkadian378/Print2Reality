import {useEffect,useMemo,useState} from 'react'
import {metrics,curve,training,type Metric,type LogRow} from './training'
import {readText} from './telemetry'
import {Plot,display,saveFile} from './Plot'
import {useURL} from '../journal/media'
import type {Library} from '../journal/library'

function identity(r:LogRow){return JSON.stringify([r.run,r.seed,r.step,r.checkpoint])}
function Checkpoint({rows,side}:{rows:LogRow[],side:number}){
  const [selected,select]=useState('')
  const [video,attach]=useState<File>()
  const row=rows.find(r=>identity(r)===selected)??rows[side]??rows[0]
  const id=identity(row)
  useEffect(()=>attach(undefined),[id])
  const url=useURL(video)
  return <section className="panel labStack">
    <label>Checkpoint {side+1}<select value={id} onChange={e=>select(e.target.value)}>
      {rows.map(r=><option key={identity(r)} value={identity(r)}>{r.run} · seed {r.seed} · {r.step} · {r.checkpoint}</option>)}
    </select></label>
    <p>{row.host||'Host unspecified'} · {row.params||'No hyperparameters supplied'}</p>
    <div className="labStats">{(Object.keys(row.values) as Metric[]).map(k=><div key={k}><small>{metrics[k]}</small><strong>{display(row.values[k])}</strong></div>)}</div>
    <label>Attach rollout video<input key={id} type="file" accept="video/*" onChange={e=>attach(e.target.files?.[0])}/></label>
    {url&&<video controls src={url} style={{width:'100%'}}/>}
  </section>
}

export function Training({book}:{book:Library}){
  const [file,pick]=useState<File>()
  const [path,watch]=useState('')
  const [rows,set]=useState<LogRow[]>([])
  const [error,warn]=useState('')
  const [selected,select]=useState<string[]>([])
  const [seed,filter]=useState('')
  const [metric,choose]=useState<Metric>('reward')
  const input=path?book.files.get(path):file
  useEffect(()=>{
    let active=true
    warn('')
    if(input)readText(input).then(training).then(next=>{
      if(!active)return
      set(next)
      const runs=[...new Set(next.map(r=>r.run))]
      select(prev=>prev.some(r=>runs.includes(r))?prev.filter(r=>runs.includes(r)):runs.slice(0,3))
    }).catch(e=>{if(active){set([]);warn(e.message)}})
    else set([])
    return ()=>{active=false}
  },[input])
  const runs=useMemo(()=>[...new Set(rows.map(r=>r.run))],[rows])
  const subset=rows.filter(r=>selected.includes(r.run)&&(!seed||r.seed===seed))
  const checkpoints=subset.filter(r=>r.checkpoint).reverse()
  return <>
    <div className="labRow"><h1>Training Center</h1><span className="jCode">Log monitor / Read only</span></div>
    <section className="panel labStack">
      <p>Inspect a local or remote training export. Include run, seed, step and one or more metrics. Attach a .training.csv to your notebook for automatic updates while this page is open.</p>
      <div className="labActions">
        <button onClick={()=>saveFile('schema.training.csv',
          ['run','seed','step',...Object.keys(metrics),'checkpoint','host','params'].join(',')+'\n','text/csv')}>Download CSV header</button>
        <label>Snapshot<input type="file" accept=".csv" onChange={e=>{
          const f=e.target.files?.[0]
          if(f){pick(f);watch('');filter('');select([]);set([])}
          e.target.value=''
        }}/></label>
        <select aria-label="Notebook training log" value={path} onChange={e=>{watch(e.target.value);filter('');select([]);set([])}}>
          <option value="">Use file snapshot</option>
          {[...book.files.keys()].filter(k=>k.endsWith('.training.csv')).map(k=><option key={k}>{k}</option>)}
        </select>
      </div>
      {error&&<p role="alert">{error}</p>}
      {input&&<small>{input.name} · {new Date(input.lastModified).toLocaleString()} · {rows.length} rows</small>}
      <div className="labActions">{runs.map(run=><button key={run} aria-pressed={selected.includes(run)}
        disabled={selected.length>=6&&!selected.includes(run)} onClick={()=>select(selected.includes(run)?selected.filter(r=>r!==run):[...selected,run])}>{run}</button>)}</div>
      <div className="labActions">
        <label>Metric<select value={metric} onChange={e=>choose(e.target.value as Metric)}>{Object.entries(metrics).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
        <label>Seed<select value={seed} onChange={e=>filter(e.target.value)}><option value="">All seeds</option>{[...new Set(rows.map(r=>r.seed))].map(s=><option key={s}>{s}</option>)}</select></label>
      </div>
    </section>
    {!!rows.length&&<>
      <Plot title={metrics[metric]} axis="Training step" lines={selected.map(run=>curve(subset.filter(r=>r.run===run),metric,run))}/>
      <small>Mean across available seeds at each step. Shading shows a pointwise 95% Student t interval when every step has at least two independent seeds.</small>
      {checkpoints.length>0?<div className="labGrid" key={path||file?.name}><Checkpoint side={0} rows={checkpoints}/><Checkpoint side={1} rows={checkpoints}/></div>:<p>No named checkpoints in this selection.</p>}
    </>}
  </>
}
