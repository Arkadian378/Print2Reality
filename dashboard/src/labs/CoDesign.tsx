import {useCallback,useMemo,useState} from 'react'
import {assess,candidates,gains,parameters,previewDesign,rank,type Gain,type Parameter} from './design'
import {dimensions,episode} from './protocol'
import {display,saveFile} from './Plot'
import {DataTable} from './tools'
import {PairReplay,Scenario,useScenario} from './PairReplay'
import {useBatch} from './useBatch'

const objectives={rms:'Mean RMSE (mm)',failed:'Failed trials',effort:'Mean |tilt| (°)'}
export function CoDesign(){
  const p=useScenario()
  const [seed,select]=useState(p.seed)
  const [parameter,vary]=useState<Parameter>('delay')
  const [gain,tune]=useState<Gain>('kp')
  const [index,focus]=useState(12)
  const [objective,order]=useState<keyof typeof objectives>('rms')
  const grid=useMemo(()=>candidates(parameter,gain),[parameter,gain])
  const trial=useCallback((i:number)=>assess(p,grid[i]),[p,grid])
  const {active,done,toggle,rows}=useBatch(grid.length,trial)
  const ranked=rank(rows,objective)
  const best=ranked[0]?.[objective],worst=ranked.at(-1)?.[objective]??best
  const selected=grid[index]
  const a=useMemo(()=>previewDesign(p,seed,selected),[p,seed,selected])
  const b=useMemo(()=>episode(p,'PID',seed),[p,seed])
  const axis=dimensions[parameter][2]
  function download(){
    const header=['source','first_seed','trials',parameter,gain,'mean_rmse_mm','failed_trials','mean_abs_tilt_deg']
    const table=ranked.map(r=>['demo',p.seed,p.count,r.value,r.setting,r.rms,r.failed,r.effort])
    saveFile('co-design.csv',[header,...table].map(row=>row.join(',')).join('\n'),'text/csv')
  }
  return <>
    <Scenario title="Co-Design" p={p} seed={seed} set={select}/>
    <div className="labGrid">
      <section className="panel labStack">
        <h2>Parameter sweep</h2>
        <label>Rows<select value={parameter} onChange={e=>{vary(e.target.value as Parameter);focus(12)}}>
          {(Object.keys(parameters) as Parameter[]).map(k=><option key={k} value={k}>{dimensions[k][2]}</option>)}
        </select></label>
        <label>Columns<select value={gain} onChange={e=>{tune(e.target.value as Gain);focus(12)}}>
          {Object.keys(gains).map(k=><option key={k}>{k}</option>)}
        </select></label>
        <label>Rank by<select value={objective} onChange={e=>order(e.target.value as typeof objective)}>
          {Object.entries(objectives).map(([k,v])=><option value={k} key={k}>{v}</option>)}
        </select></label>
        <small>Each cell fixes one parameter and one gain across {p.count} paired seeds. All other settings follow Research Studio. Delay ticks last 20 ms. Relative mass only scales drag in this demo.</small>
        <div className="labActions">
          <button className="gold" onClick={toggle}>{active?'Cancel grid':'Evaluate grid'}</button>
          <button disabled={!done} onClick={()=>focus(ranked[0].index)}>Preview best</button>
          <button disabled={!done} onClick={download}>Grid CSV</button>
        </div>
        {active&&<progress value={rows.length} max={grid.length}/>}
      </section>
      <section className="panel labStack">
        <h2>{axis} × {gain}</h2>
        <div className="designGrid">
          <span>{gain} →</span>{gains[gain].map(n=><span key={n}>{n}</span>)}
          {parameters[parameter].map((v,i)=><div className="designRow" key={v}>
            <span>{v}</span>
            {gains[gain].map((g,j)=>{
              const k=i*5+j,value=rows[k]?.[objective]
              const shade=value===undefined?undefined:1-(value-best)/(worst-best||1)
              const title=axis+' '+v+', '+gain+' '+g+' · '+display(value)
              return <button key={g} title={title} aria-label={title} aria-pressed={index===k} onClick={()=>focus(k)}
                style={shade===undefined?{}:{background:'rgba(75, 186, 160, '+(.08+.45*shade)+')'}}>
                {value===undefined?'·':Number(value.toPrecision(3))}
              </button>
            })}
          </div>)}
        </div>
        <small>{objectives[objective]} · lower is brighter. Select a cell to preview it for the chosen seed.</small>
      </section>
    </div>
    <PairReplay a={a} b={b} names={['Candidate','Baseline']}>
      <section className="panel labStack">
        <h2>Seed {seed} · PID comparison</h2>
        <DataTable columns={['Setup',axis,gain,'RMSE mm']} rows={[
          ['A · Candidate',selected.value,selected.setting,display(a.rms)],
          ['B · Original',display(b.variation[parameter]),p.gains[gain],display(b.rms)]
        ]}/>
      </section>
    </PairReplay>
    {done&&<section className="panel labStack"><h2>Ranking · {p.count} seeds per candidate</h2>
      <p role="status">First by {objectives[objective]} · {ranked[0].failed} of {p.count} trials flagged.
        {' '}Failure means an end stop or at least {p.threshold} mm of error for 15 consecutive samples. Rankings include the full trial.</p>
      <DataTable columns={['Rank',axis,gain,'Mean RMSE mm','Failures','Mean |tilt| °']} rows={ranked.map((r,i)=>[
        <button aria-pressed={r.index===index} onClick={()=>focus(r.index)}>{i+1}</button>,r.value,r.setting,display(r.rms),r.failed,display(r.effort)
      ])}/>
    </section>}
  </>
}
