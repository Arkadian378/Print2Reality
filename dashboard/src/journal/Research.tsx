import {useEffect,useRef,useState} from 'react'
import {FlaskConical,Play} from 'lucide-react'
import {Timeline} from './Timeline'
import {useURL} from './media'
import {Table} from './Reader'
import {atTime,samples,type Study} from './experiments'
import type {Library,Note} from './library'
import type {Summary} from '../archive'

function Trace({study,files}:{study:Study,files:Map<string,File>}){
  const {record:r}=study
  const file=files.get(r.telemetry??'')
  const url=useURL(files.get(r.video??''))
  const video=useRef<HTMLVideoElement>(null)
  const [trace,set]=useState<ReturnType<typeof samples>>({signals:[],time:undefined})
  const [column,select]=useState(0)
  const [index,focus]=useState(0)
  const [error,fail]=useState(false)
  useEffect(()=>{
    let active=true
    select(0);focus(0);fail(false);set({signals:[],time:undefined})
    if(file)file.text().then(text=>{if(active)set(samples(text))},()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[file])
  const {signals,time}=trace
  const signal=signals[column]
  const times=time?.values
  const offset=r.videoOffsetSeconds
  const synced=!!times&&typeof offset==='number'&&Number.isFinite(offset)
  const values=signal?.values??[]
  const low=values.reduce((a,b)=>Math.min(a,b),Infinity)
  const high=values.reduce((a,b)=>Math.max(a,b),-Infinity)
  const x=(i:number)=>times?600*(times[i]-times[0])/(times.at(-1)!-times[0]||1):600*i/(values.length-1||1)
  const y=(v:number)=>high===low?70:135-130*(v-low)/(high-low)
  const stride=Math.max(1,Math.ceil(values.length/1400))
  const points=[]
  for(let i=0;i<values.length;i+=stride)points.push(x(i)+','+y(values[i]))
  return <div className="jTrace">
    {url&&<><video controls src={url} ref={video} onTimeUpdate={e=>{
      if(synced)focus(atTime(times,e.currentTarget.currentTime+offset))
    }}/><small>{synced?'Aligned using recorded time offset':'Independent video · no time alignment'}</small></>}
    {(error||(r.telemetry&&!file)||(r.video&&!url))&&<p role="alert">Some linked data is unavailable.</p>}
    {signal&&<>
      <div className="jActions">
        <select aria-label="Recorded signal" value={column} onChange={e=>select(Number(e.target.value))}>
          {signals.map(({key},i)=><option value={i} key={i}>{key}</option>)}
        </select>
        <output>{values[index]}　·　{times?times[index]+' s':'Row '+(index+1)}</output>
      </div>
      <svg viewBox="0 0 600 140" role="img" aria-label={signal.key+' from '+low+' to '+high}>
        <polyline fill="none" stroke="var(--gold)" strokeWidth="1.5" points={points.join(' ')}/>
        <path stroke="var(--mint)" d={'M'+x(index)+' 0v140'}/>
        <circle cx={x(index)} cy={y(values[index])} r="4" fill="var(--mint)"/>
      </svg>
      <input type="range" min="0" max={values.length-1} aria-label="Sample" value={index} onChange={e=>{
        const i=Number(e.target.value)
        focus(i)
        if(video.current&&synced)video.current.currentTime=Math.max(0,times[i]-offset)
      }}/>
    </>}
  </div>
}

export function Research({book,project,notes,open,runs,play}:{
  book:Library,project:string,notes:Note[],open:(n:Note|string)=>void,runs:Summary[],play:(id:number)=>void
}){
  const studies=book.studies.filter(s=>s.record.project===project)
  const metrics=[...new Set(studies.flatMap(s=>Object.keys(s.record.metrics??{})))]
  const [index,select]=useState(0)
  const study=studies[index]??studies[0]
  const r=study?.record
  return <>
    <section className="panel jRegister">
      <h2><FlaskConical/> Experiments</h2>
      {study?<><Table rows={[['ID','Source','Controller','Seed',...metrics],...studies.map(({record:a})=>
        [a.id,a.source??'Unknown',a.controller??'—',String(a.seed??'—'),...metrics.map(m=>String(a.metrics?.[m]??'—'))])]}/>
        <div className="jActions">
          <select aria-label="Experiment" value={study.path} onChange={e=>select(studies.findIndex(s=>s.path===e.target.value))}>
            {studies.map(s=><option key={s.path} value={s.path}>{s.record.id}</option>)}
          </select>
          <button onClick={()=>open(study.path)}>Configuration</button>
          {project==='rolllab'&&runs.some(run=>run.id===r.runId)&&<button onClick={()=>play(r.runId!)}><Play/> Demo replay</button>}
        </div>
        <Trace key={study.path} study={study} files={book.files}/>
      </>:<p>No experiments recorded. Hypotheses and observations appear separately below.</p>}
    </section>
    <h2 className="jSub">Research notes</h2>
    {notes.some(n=>n.research)?<Timeline notes={notes.filter(n=>n.research)} open={open}/>:<p>No research notes in this project.</p>}
  </>
}
