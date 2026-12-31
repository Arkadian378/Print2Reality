import {useMemo,useState} from 'react'
import {csv,hz} from '../model'
import {branch,episode,type Change} from './protocol'
import {display,saveFile} from './Plot'
import {DataTable,Import,Range,exportJSON} from './tools'
import {PairReplay,ProfileSelect,Scenario,useScenario} from './PairReplay'

import {root,restoreTimelines} from './timelines'
function label(i:number){return i?'Branch '+i:'Original PID'}

export function TimeMachine(){
  const scenario=useScenario()
  const [p,load]=useState(scenario)
  const [seed,select]=useState(p.seed)
  const [paths,save]=useState([root])
  const [active,choose]=useState(0),[reference,compare]=useState(0)
  const [draft,edit]=useState<Change>()
  const runs=useMemo(()=>paths.map(path=>episode(p,'PID',seed,{changes:path.changes})),[p,seed,paths])
  const a=runs[active],b=runs[reference]
  const current=paths[active].changes
  function freeze(after:number){
    const previous=current.filter(change=>change.after<after).at(-1)
    const {massRatio,drag}=previous??a.variation
    edit({after,massRatio,drag,controller:a.samples[after].controller as Change['controller'],gains:previous?.gains??p.gains,impulse:150})
  }
  function fork(change:Change){
    save([...paths,{parent:active,changes:branch(current,change)}])
    compare(active)
    choose(paths.length)
    edit(undefined)
  }
  return <>
    <Scenario title="Experiment Time Machine" p={p} seed={seed} set={n=>{select(n);edit(undefined)}}/>
    <PairReplay key={seed} a={a} b={b} names={[label(active),label(reference)]} freeze={paths.length<13?freeze:undefined}>
      <section className="panel labStack">
        <div className="labRow"><h2>{draft?'Frozen at '+draft.after/hz+' s':'Timeline'}</h2><small>{paths.length-1} / 12 branches</small></div>
        {draft?<>
          <small>{label(active)} · {display(a.samples[draft.after].position,' mm')} · {display(a.samples[draft.after].velocity,' mm/s')} · edits start at {(draft.after+1)/hz} s.</small>
          <ProfileSelect label="Next controller" value={draft.controller} set={controller=>edit({...draft,controller})}/>
          {draft.controller==='PID'&&(['kp','ki','kd'] as const).map(k=><Range key={k} name={'PID · '+k} value={draft.gains[k]} max={1} step={.001} set={n=>edit({...draft,gains:{...draft.gains,[k]:n}})}/>)}
          <Range name="Extra impulse (mm/s)" value={draft.impulse} min={-500} max={500} step={5} set={impulse=>edit({...draft,impulse})}/>
          <Range name="Relative mass" value={draft.massRatio} min={.2} max={1.8} step={.001} set={massRatio=>edit({...draft,massRatio})}/>
          <Range name="Drag (s⁻¹)" value={draft.drag} max={.64} step={.001} set={drag=>edit({...draft,drag})}/>
          <div className="labActions"><button className="gold" onClick={()=>fork(draft)}>Create branch</button><button onClick={()=>edit(undefined)}>Cancel</button></div>
        </>:<>
          <small>Scrub to a sample and freeze it. Branches keep the entire prefix and replace later edits. Choose another seed to replay the same edits.</small>
          {['A · Active timeline','B · Compare with'].map((title,i)=><label key={title}>{title}
            <select value={i?reference:active} onChange={e=>(i?compare:choose)(+e.target.value)}>
              {paths.map((_,j)=><option key={j} value={j}>{label(j)}</option>)}
            </select></label>)}
          <div className="labStats"><div>A · RMSE<strong>{display(a.rms,' mm')}</strong></div><div>B · RMSE<strong>{display(b.rms,' mm')}</strong></div></div>
        </>}
      </section>
    </PairReplay>
    <section className="panel labStack">
      <div className="labRow"><h2>Branch history</h2><div className="labActions">
        <button onClick={()=>saveFile('timeline-'+active+'.csv',csv(a.samples),'text/csv')}>Active CSV</button>
        <button onClick={()=>exportJSON('timelines',{model:'rolllab-demo-v2',protocol:p,seed,paths})}>Export timelines</button>
        <button disabled={paths.length===1} onClick={()=>{edit(undefined);save([root]);choose(0);compare(0)}}>Clear branches</button>
      </div></div>
      <Import label="Restore timelines JSON" accept=".json" parse={text=>{
        const file=restoreTimelines(text)
        load(file.protocol);select(file.seed);save(file.paths);edit(undefined)
        choose(file.paths.length-1);compare(file.paths.at(-1)!.parent)
      }}/>
      {p!==scenario&&<small role="status">Playing the imported scenario. Research Studio settings are unchanged.</small>}
      <small>Session only. Export before leaving or replacing this session. The PID integral and pending commands carry over. Switching controller resets the integral. Mass only scales drag.</small>
      <DataTable columns={['Timeline','Parent','Frozen (s)','Controller','Extra mm/s','Mass ratio','Drag s⁻¹','RMSE mm']} rows={paths.map(({changes,parent},i)=>{
        const c=changes.at(-1)
        return [<button aria-pressed={i===active} onClick={()=>{choose(i);compare(parent);edit(undefined)}}>{label(i)}</button>,i?label(parent):'—',
          c?c.after/hz:'—',c?.controller??'PID',c?.impulse??0,display(c?.massRatio??a.variation.massRatio),display(c?.drag??a.variation.drag),display(runs[i].rms)]
      })}/>
    </section>
  </>
}
