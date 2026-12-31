import {useState} from 'react'
import {initial,preview} from '../model'
import {readRun,type Summary} from '../archive'
import type {Library} from '../journal/library'
import {Plot,display} from './Plot'
import {response} from './analysis'
import {histogram,readText,telemetry,type Trial} from './telemetry'

function demo(){
  return (['PID','PPO','SAC'] as const).map(controller=>({
    label:'Demo · '+controller+' · Wave tracking',data:preview({...initial,controller}).samples
  }))
}
export function Experiments({runs,book}:{runs:Summary[],book:Library}){
  const [trials,set]=useState<Trial[]>([])
  const [error,warn]=useState('')
  const [busy,wait]=useState(false)
  const [choice,choose]=useState('')
  const [signal,select]=useState<'position'|'error'|'action'|'target'>('error')
  const studies=book.studies.filter(s=>s.record.project==='rolllab'&&book.files.has(s.record.telemetry??''))
  async function add(load:()=>Promise<Trial[]>){
    wait(true);warn('')
    try{
      const items=await load()
      if(items.length+trials.length>6)throw Error('Remove a trial before adding more than six.')
      set([...trials,...items])
    }catch(e){warn(e instanceof Error?e.message:'Could not open this trial.')}
    finally{wait(false)}
  }
  async function loadChoice(){
    const [kind,index]=choice.split('/')
    if(kind==='run'){
      const {id,samples}=await readRun(+index)
      const controllers=new Set(samples.map(s=>s.controller))
      return [{label:'Demo · '+(controllers.size===1?samples[0].controller:'Mixed')+' · '+new Date(id).toLocaleString(),data:samples}]
    }
    const {record:r}=studies[+index]
    return [telemetry(await readText(book.files.get(r.telemetry!)!),r.id+' · seed '+(r.seed??'—'))]
  }
  return <>
    <div className="labRow"><h1>Experiments</h1><span className="jCode">RollLab / Up to 6 trials</span></div>
    <section className="panel labStack">
      <div className="labActions">
        <select aria-label="Saved trial" value={choice} onChange={e=>choose(e.target.value)}>
          <option value="">Select a saved run or notebook trial</option>
          {runs.map(r=><option key={r.id} value={'run/'+r.id}>{r.controller} · {r.task} · {new Date(r.id).toLocaleString()}</option>)}
          {studies.map(({record:r},i)=><option key={i} value={'study/'+i}>{r.id} · {r.controller}</option>)}
        </select>
        <button disabled={busy||!choice} onClick={()=>add(loadChoice)}>Add trial</button>
        <button disabled={busy} onClick={()=>add(async()=>demo())}>Add three demos</button>
        <button disabled={busy||!trials.length} onClick={()=>{set([]);warn('')}}>Clear</button>
      </div>
      <label>Import telemetry CSV<input type="file" accept=".csv" multiple disabled={busy} onChange={e=>{
        const files=Array.from(e.target.files??[])
        e.target.value=''
        if(files.length>6-trials.length){warn('Select up to six trials in total.');return}
        void add(()=>Promise.all(files.map(async f=>telemetry(await readText(f),f.name))))
      }}/></label>
      <small>Use Workbench CSV or time_s, position_mm, target_mm, action_raw_deg. Each trace starts at its first sample. Verify matching tasks and duration before comparing. Demo PPO and SAC use illustrative feedback.</small>
      {error&&<p role="alert">{error}</p>}
      {trials.map(({label,data},i)=><div className="labRow" key={i}>
        <div>{i+1} · {label}<br/><small>{display(data.at(-1)!.t-data[0].t,' s')} · RMSE {display(response(data).rms,' mm')}</small></div>
        <button disabled={busy} onClick={()=>set(trials.filter((_,j)=>i!==j))}>Remove</button>
      </div>)}
    </section>
    {!!trials.length&&<>
      <div className="labActions">{(['error','position','target','action'] as const).map(s=><button key={s} aria-pressed={signal===s} onClick={()=>select(s)}>{s}</button>)}</div>
      <div className="labGrid">
        <Plot title={signal==='action'?'Command (°)':signal+' (mm)'} axis="Elapsed time (s)" lines={trials.map(({label,data},i)=>({
          name:(i+1)+' · '+label,points:data.map(s=>[s.t-data[0].t,signal==='error'?s.target-s.position:s[signal]])
        }))}/>
        <Plot title="Command frequency (%)" axis="Raw command (°) · rounded" lines={trials.map(({label,data},i)=>({name:(i+1)+' · '+label,points:histogram(data)}))}/>
      </div>
    </>}
  </>
}
