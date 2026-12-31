import {Provenance} from './Provenance'
import {useMemo,useState} from 'react'
import {hz,csv} from '../model'
import {axes,benchmark,dimensions,episode,profiles,protocol,reward,sensitivity,validate,type Axis,type Protocol} from './protocol'
import {display,Plot,saveFile} from './Plot'
import {Range,Tabs,Import,DataTable,exportJSON,useLocal} from './tools'

const modes=['Scenario Editor','Reward Designer','Domain Randomization','Benchmark Arena','Failure Analysis','Reproducibility'] as const
function Events({p,edit}:{p:Protocol,edit:(value:Protocol)=>void}){
  const events=p.events
  const [index,choose]=useState(0)
  const i=Math.min(index,events.length-1)
  const event=events[i]
  function change(patch:Partial<typeof event>){
    edit({...p,events:events.map((e,j)=>i===j?{...e,...patch}:e)})
  }
  const gap=events.findIndex((e,j)=>(events[j+1]?.tick??600)-e.tick>1)
  return <section className="panel labStack">
    <h2>Target sequence</h2>
    <div className="labActions">{events.map((e,j)=><button key={j} aria-pressed={i===j} onClick={()=>choose(j)}>{e.tick/hz} s · {e.target} mm</button>)}</div>
    {i>0&&<Range name="Time (s)" value={event.tick/hz} min={(events[i-1].tick+1)/hz} max={((events[i+1]?.tick??600)-1)/hz} step={.02} set={t=>change({tick:Math.round(t*hz)})}/>}
    <Range name="Target (mm)" value={event.target} min={-120} max={120} set={target=>change({target})}/>
    <Range name="Impulse (mm/s)" value={event.impulse} min={-500} max={500} step={5} set={impulse=>change({impulse})}/>
    <div className="labActions"><button disabled={events.length>=60||gap<0} onClick={()=>{
      const j=(events[i+1]?.tick??600)-event.tick>1?i:gap
      const next=events.slice()
      next.splice(j+1,0,{...events[j],tick:Math.floor((events[j].tick+(events[j+1]?.tick??600))/2),impulse:0})
      edit({...p,events:next});choose(j+1)
    }}>Insert event</button>
    <button disabled={!i} onClick={()=>{edit({...p,events:events.filter((_,k)=>k!==i)});choose(i-1)}}>Remove event</button></div>
    {(['kp','ki','kd'] as const).map(k=><Range key={k} name={'PID · '+k} value={p.gains[k]} max={1} step={.001} set={n=>edit({...p,gains:{...p.gains,[k]:n}})}/>)}
  </section>
}

function Sweep({p}:{p:Protocol}){
  const [axis,set]=useState<Axis>('delay')
  const points=useMemo(()=>sensitivity(p,axis),[p,axis])
  return <div className="labStack">
    <label>Sensitivity analysis<select value={axis} onChange={e=>set(e.target.value as Axis)}>{axes.map(a=><option key={a} value={a}>{dimensions[a][2]}</option>)}</select></label>
    <Plot title="Mean PID RMSE (mm)" axis={dimensions[axis][2]+' · spread'} lines={[{name:'Five settings · same '+p.count+' seeds',points}]}/>
  </div>
}
export function ResearchStudio(){
  const [p,edit,error]=useLocal('protocol.v1',protocol)
  const [mode,select]=useState<typeof modes[number]>(modes[0])
  const [controller,choose]=useState<typeof profiles[number]>('PID')
  const [trial,focus]=useState(0)
  const seed=p.seed+Math.min(trial,p.count-1)
  const run=useMemo(()=>episode(p,controller,seed),[p,controller,seed])
  const {samples,first}=run
  const board=useMemo(()=>mode==='Benchmark Arena'||mode==='Failure Analysis'?benchmark(p):[],[mode,p])
  const failures=board.flatMap(b=>b.trials.filter(t=>t.first>=0).map(t=>({...t,profile:b.controller})))
  const data=mode==='Failure Analysis'&&first>=0?samples.slice(Math.max(first-150,0),first+1):samples
  return <>
    <div className="labRow"><h1>Research Studio</h1><span className="jCode">RollLab · Demo / 50 Hz · 12 s</span></div>
    <Tabs items={modes} active={mode} select={select}/>
    <div className="labActions">
      <Tabs items={profiles} active={controller} select={choose}/>
      <label>First seed<input type="number" min="0" max="2147483647" value={p.seed} onChange={e=>edit({...p,seed:Math.min(2147483647,Math.max(0,Math.floor(+e.target.value)))})}/></label>
      <label>Trial<select value={seed} onChange={e=>focus(+e.target.value-p.seed)}>{Array.from({length:p.count},(_,i)=><option key={i}>{p.seed+i}</option>)}</select></label>
      <button onClick={()=>{edit(protocol);focus(0)}}>Reset protocol</button>
    </div>
    <small>Demo profiles only. PPO and SAC use hand-written feedback. Results describe this preview, including its simplified drag model.</small>
    {mode!=='Reproducibility'&&<small>Trial {seed} · drag {display(run.variation.drag,' s⁻¹')} · mass ratio {display(run.variation.massRatio)} · delay {run.variation.delay*20} ms · start {display(run.variation.start,' mm')}</small>}
    {error&&<p role="alert">{error}</p>}
    <div hidden={mode!=='Reproducibility'} style={{minWidth:0}}><Provenance p={p} edit={edit}/></div>
    {mode!=='Reproducibility'&&<div className="labGrid">
      {mode===modes[0]&&<Events p={p} edit={edit}/>}
      {mode==='Reward Designer'&&<section className="panel labStack">
        <h2>Reward weights</h2>
        <p>Tracking rewards proximity. Tilt and motion subtract absolute angle and speed. Changes rescore the trace without retraining.</p>
        {(['tracking','tilt','motion'] as const).map(k=><Range key={k} name={k} max={5} step={.05} value={p.weights[k]} set={n=>edit({...p,weights:{...p.weights,[k]:n}})}/>)}
        <small>Scales · 300 mm error, 8° tilt, 500 mm/s speed</small>
      </section>}
      {mode==='Domain Randomization'&&<section className="panel labStack"><h2>Uniform half-ranges</h2>
        <p>Centred on 0.32 s⁻¹ drag, unit mass ratio, zero measurement noise and −48 mm start. Delay is uniform from zero to the selected maximum. Mass ratio only scales viscous drag.</p>
        {axes.map(a=><Range key={a} name={dimensions[a][2]} max={dimensions[a][0]} step={dimensions[a][1]} value={p.spread[a]} set={n=>edit({...p,spread:{...p.spread,[a]:n}})}/>)}
      </section>}
      {!!board.length&&<section className="panel labStack">
        <h2>Monte Carlo Lab</h2>
        <Range name="Trials per profile" min={1} max={100} value={p.count} set={count=>edit({...p,count})}/>
        <Range name="Failure threshold (mm)" min={1} max={300} value={p.threshold} set={threshold=>edit({...p,threshold})}/>
        <small>Paired seeds. A trial fails on first contact with an end stop or after 15 consecutive samples at or above the error threshold. Scores include the complete episode.</small>
        <DataTable columns={['Profile','RMSE mm ↓','SD mm','Reward','Failed']} rows={board.map(b=>[b.controller,display(b.rms),display(b.sd),display(b.score),b.failed+'/'+p.count])}/>
        {mode==='Failure Analysis'&&<><h2>Failed episodes · {failures.length}</h2>
          <DataTable columns={['Profile','Seed','First failure']} rows={failures.map(f=>[f.profile,f.seed,<button onClick={()=>{choose(f.profile);focus(f.seed-p.seed)}}>{f.first/hz} s</button>])}/></>}
      </section>}
      <div className="labStack">
        <section className="panel labStats"><div>{controller} · {seed}<strong>{display(run.rms,' mm')}</strong>RMSE</div>
          <div>Mean reward<strong>{display(run.score)}</strong></div><div>First failure<strong>{first<0?'None':first/hz+' s'}</strong></div></section>
        <Plot title="Position (mm)" lines={[{name:controller+' · demo · seed '+seed,points:data.map(s=>[s.t,s.position])},{name:'Target',points:data.map(s=>[s.t,s.target])}]}/>
        {mode==='Reward Designer'&&<Plot title="Reward per step" lines={(['tracking','tilt','motion','total'] as const).map(k=>({name:k,points:data.map(s=>[s.t,reward(s,p.weights)[k]])}))}/>}
        {mode==='Domain Randomization'&&<Sweep p={p}/>}
        {mode==='Failure Analysis'&&<Plot title="Command vs tilt (°)" lines={(['action','angle'] as const).map(k=>({name:k,points:data.map(s=>[s.t,s[k]])}))}/>}
        {mode==='Benchmark Arena'&&<Plot title="RMSE (mm)" axis="Seed" lines={board.map(b=>({name:b.controller+' demo',points:b.trials.map(t=>[t.seed,t.rms])}))}/>}
      </div>
    </div>}
    <div className="labActions">
      <button onClick={()=>exportJSON('protocol',p)}>Export protocol</button>
      <Import label="Load protocol" accept=".json" parse={text=>{edit(validate(JSON.parse(text)));focus(0)}}/>
      <button onClick={()=>saveFile('demo-'+controller+'-'+seed+'.csv',csv(samples),'text/csv')}>Export episode</button>
    </div>
  </>
}
