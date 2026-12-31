import {useEffect,useState} from 'react'
import {preview} from '../model'
import type {Library} from '../journal/library'
import {health,identify,line} from './measurements'
import {readText,telemetry} from './telemetry'
import {display,Plot,saveFile} from './Plot'
import {Import,Tabs,exportJSON,useLocal} from './tools'

function Fit(){
  const [fit,set]=useState(()=>({name:'PID demo',...identify(preview().samples)}))
  return <>
    <section className="panel labStack">
      <Import label="Telemetry CSV" parse={(text,name)=>{
        const t=telemetry(text,name,'twin')
        set({name:t.label,...identify(t.data)})
      }}/>
      <h2>{fit.name}</h2>
      <p>Least squares · acceleration = gain × sin(tilt) − drag × previous velocity. Use one uninterrupted run with time_s, position_mm, angle_deg and velocity_mm_s.</p>
      <small>Excludes impulses marked in impulse_mm_s and samples touching ±150 mm. Check excitation, sampling noise and residuals before using estimates.</small>
      <div className="labStats">{[['Gain (mm/s²)',fit.gain],['Drag (s⁻¹)',fit.drag],['Fit RMSE (mm/s²)',fit.rms]].map(([k,v])=><div key={k}>{k}<strong>{display(Number(v))}</strong></div>)}</div>
      <button onClick={()=>exportJSON('fit',fit)}>Export fit</button>
    </section>
    <Plot title="Acceleration (mm/s²)" lines={[{name:'Finite difference',points:fit.fitted.map(r=>[r.t,r.y])},{name:'Fitted',points:fit.fitted.map(r=>[r.t,r.predicted])}]}/>
  </>
}
function Calibration(){
  const [step,go]=useState(0)
  const [unit,set]=useState('mm')
  const [data,edit]=useState(['','','','','',''])
  const [saved,store,error]=useLocal('calibration.v1',[] as {scale:number,offset:number,unit:string,residual:number,date:string}[])
  const [a,b,c,d,e,f]=data.map(Number)
  const ready=data.slice(0,4).every(s=>s.trim()&&Number.isFinite(+s))&&a!==c&&b!==d
  const fit=ready?line(a,c,b,d):undefined
  const residual=fit&&data[4]&&data[5]?e*fit.scale+fit.offset-f:undefined
  return <section className="panel labStack">
    <h2>Step {step+1} / 3 · {['First reference','Second reference','Independent check'][step]}</h2>
    <progress max={3} value={step+1}/>
    <p>Enter a raw reading and its independently measured reference. Keep the same units across all three points.</p>
    {!step&&<label>Output unit<select value={unit} onChange={e=>set(e.target.value)}>{['mm','°','V','A','°C'].map(s=><option key={s}>{s}</option>)}</select></label>}
    {['Sensor reading','Reference ('+unit+')'].map((name,i)=><label key={name}>{name}<input type="number" step="any" value={data[step*2+i]} onChange={e=>edit(data.map((s,k)=>k===step*2+i?e.target.value:s))}/></label>)}
    {step===1&&!ready&&<small>Both readings and both references must differ.</small>}
    {step===2&&fit&&<p>Output = reading × {display(fit.scale)} + {display(fit.offset)} · Check residual {display(residual,' '+unit)}</p>}
    <div className="labActions"><button disabled={!step} onClick={()=>go(step-1)}>Back</button>
      {step<2?<button disabled={step===0?!(data[0]&&data[1]):!ready} onClick={()=>go(step+1)}>Continue</button>:
        <button disabled={residual===undefined||e===a||e===c} onClick={()=>{
          store([...saved,{...fit!,unit,residual:residual!,date:new Date().toISOString()}]);go(0);edit(data.map(()=>''))
        }}>Save check locally</button>}
      <button disabled={!saved.length} onClick={()=>exportJSON('calibration',saved)}>Export checks · {saved.length}</button>
    </div>
    <small>Review the residual against your tolerances. No setting is applied to a device.</small>
    {error&&<p role="alert">{error}</p>}
  </section>
}
function Health({book}:{book:Library}){
  const [path,watch]=useState('')
  const [error,warn]=useState('')
  const [log,set]=useState<{name:string,lines:ReturnType<typeof health>}>()
  const file=book.files.get(path)
  const [limits,edit]=useState<Record<string,string>>({})
  useEffect(()=>{
    if(!path)return
    let active=true
    if(file)readText(file).then(health).then(lines=>{if(active){set({name:path,lines});warn('')}})
      .catch(()=>{if(active){warn('Log unreadable. Check the latest rows.');set(undefined)}})
    else {warn('Log no longer available.');set(undefined)}
    return ()=>{active=false}
  },[file,path])
  return <>
    <section className="panel labStack">
      <div className="labActions">
        <Import label="Health CSV" parse={(s,name)=>{const lines=health(s);watch('');set({name,lines});warn('')}}/>
        <select aria-label="Watch notebook log" value={path} onChange={e=>{watch(e.target.value);set(undefined);warn('')}}>
          <option value="">Select notebook log</option>{[...book.files.keys()].filter(k=>k.endsWith('.health.csv')).map(k=><option key={k}>{k}</option>)}
        </select>
        <button onClick={()=>saveFile('schema.health.csv','time_s,temperature_c,voltage_v,current_a\n','text/csv')}>Download header</button>
      </div>
      <small>File data only. Linked .health.csv attachments update with the notebook. Enter optional review thresholds. No automatic shutdown or hardware control.</small>
      {error&&<p role="alert">{error}</p>}
      {log&&<h2>{log.name} · last sample {log.lines[0].points.at(-1)![0]} s</h2>}
    </section>
    <div className="labTiles">{log?.lines.map(l=>{
      const lo=limits[l.key+'min'],hi=limits[l.key+'max']
      const out=l.points.filter(([,v])=>(lo&&v<+lo)||(hi&&v>+hi))
      return <div key={l.key} className="labStack">
        <Plot title={l.name} lines={[l]}/>
        <div className="labActions">{['min','max'].map(k=><label key={k}>{k}<input type="number" step="any" value={limits[l.key+k]??''} onChange={e=>edit({...limits,[l.key+k]:e.target.value})}/></label>)}</div>
        <p>Latest {display(l.points.at(-1)![1])} · {lo&&hi&&+lo>+hi?'Invalid limits':lo||hi?out.length+' outside range'+(out.length?' · last at '+out.at(-1)![0]+' s':''):'No thresholds'}</p>
      </div>
    })}</div>
  </>
}
const views=['System Identification','Hardware Health','Calibration Wizard'] as const
export function Instruments({book}:{book:Library}){
  const [mode,select]=useState<typeof views[number]>(views[0])
  return <><h1>Instruments</h1><Tabs items={views} active={mode} select={select}/>
    {mode===views[0]?<Fit/>:mode===views[1]?<Health book={book}/>:<Calibration/>}</>
}
