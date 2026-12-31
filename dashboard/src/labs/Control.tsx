import {useMemo,useState} from 'react'
import {Demo,defaultGains,hz,initial,tasks,type Settings} from '../model'
import {response} from './analysis'
import {Plot,display} from './Plot'

const defaults={...defaultGains,kick:0,at:4,target:60,task:'Hold position' as Settings['task']}
const ranges={
  kp:[0,.5,.005,'Kp · °/mm'],ki:[0,.2,.001,'Ki · °/(mm·s)'],kd:[0,.2,.001,'Kd · °·s/mm'],
  target:[-120,120,1,'Reference · mm'],kick:[-500,500,10,'Impulse · mm/s'],at:[0,11,.1,'Impulse time · s']
} as const
const fields=Object.keys(ranges) as (keyof typeof ranges)[]
const storage='rolllab.control.v1'
function presets():Record<string,typeof defaults>{
  try{
    const list=JSON.parse(localStorage.getItem(storage)??'{}')
    return Object.fromEntries(Object.entries<typeof defaults>(list).filter(([,p])=>tasks.includes(p.task)&&
      fields.every(k=>Number.isFinite(p[k])&&p[k]>=ranges[k][0]&&p[k]<=ranges[k][1])))
  }catch{return {}}
}
export function Control({apply}:{apply:(s:Settings,at:number,kick:number)=>void}){
  const [config,set]=useState(defaults)
  const [saved,update]=useState(presets)
  const [name,rename]=useState('')
  const [error,warn]=useState(false)
  const {kp,ki,kd,task,target,kick,at}=config
  const settings={...initial,task,target,gains:{kp,ki,kd}}
  const data=useMemo(()=>{
    const source=new Demo()
    return Array.from({length:12*hz+1},(_,i)=>source.step(settings,i===Math.round(at*hz)?kick:0))
  },[config])
  const metrics=response(data)
  function persist(next:typeof saved){
    try{localStorage.setItem(storage,JSON.stringify(next));update(next);warn(false)}
    catch{warn(true)}
  }
  return <>
    <div className="labRow"><h1>Control Lab</h1><span className="jCode">RollLab / PID · 12 s demo · 50 Hz</span></div>
    <div className="labGrid">
      <section className="panel labStack">
        <h2>Controller & disturbance</h2>
        <label>Task<select value={task} onChange={e=>set({...config,task:e.target.value as Settings['task']})}>{tasks.map(t=><option key={t}>{t}</option>)}</select></label>
        {fields.map(k=>{
          const [min,max,step,label]=ranges[k]
          return <label key={k}>{label}<output>{config[k]}</output>
            <input type="range" aria-label={label} {...{min,max,step}} value={config[k]} onChange={e=>set({...config,[k]:+e.target.value})}/>
          </label>
        })}
        <div className="labActions">
          <button className="gold" onClick={()=>apply(settings,at,kick)}>Restart workbench with PID</button>
          <button onClick={()=>set(defaults)}>Reset</button>
        </div>
        <small>Restart replaces the live buffer. Save any run you want to keep first.</small>
        <div className="labActions">
          <input aria-label="Preset name" placeholder="Preset name" maxLength={40} value={name} onChange={e=>rename(e.target.value)}/>
          <button disabled={!name.trim()} onClick={()=>persist({...saved,[name.trim()]:config})}>{Object.hasOwn(saved,name.trim())?'Update':'Save'} preset</button>
        </div>
        {Object.entries(saved).map(([id,p])=><div key={id} className="labRow"><button onClick={()=>{set(p);rename(id)}}>{id}</button>
          <button onClick={()=>persist(Object.fromEntries(Object.entries(saved).filter(([k])=>k!==id)))}>Remove</button></div>)}
        {error&&<small role="alert">Browser storage unavailable.</small>}
      </section>
      <div className="labStack">
        <section className="panel labStack">
          <div className="labStats">{[['RMSE',display(metrics.rms,' mm')],['Overshoot',display(metrics.overshoot,' mm')],['Settling',display(metrics.settling,' s')]].map(([key,v])=><div key={key}><small>{key}</small><strong>{v}</strong></div>)}</div>
          <small>Full-run RMSE. Latest hold after a step or impulse · settle within ±2 mm through the end for at least 0.5 s. A dash means unavailable.</small>
        </section>
        <Plot title="Position (mm)" lines={[{name:'Ball',points:data.map(s=>[s.t,s.position])},{name:'Reference',points:data.map(s=>[s.t,s.target])}]}/>
        <Plot title="PID contributions (°)" lines={(['p','i','d'] as const).map(k=>({name:k.toUpperCase(),points:data.map(s=>[s.t,s.terms![k]])}))}/>
      </div>
    </div>
    <Plot title="Velocity (mm/s)" axis="Position (mm)" lines={[{name:'Phase portrait · PID demo',points:data.map(s=>[s.position,s.velocity])}]}/>
  </>
}
