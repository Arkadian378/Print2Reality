import {useCallback,useMemo,useState} from 'react'
import {hz} from '../model'
import {profiles,type Profile} from './protocol'
import {network} from './policies'
import {duel,verdict,type Entry} from './duel'
import {PairReplay,Scenario,useScenario} from './PairReplay'
import {display} from './Plot'
import {DataTable,Import,exportJSON} from './tools'
import {useBatch} from './useBatch'

const name=(entry:Entry)=>typeof entry==='string'?entry:entry.name
function Player({side,entry,set}:{side:string,entry:Entry,set:(entry:Entry)=>void}){
  return <section className="panel labStack">
    <label>Controller {side}<select value={typeof entry==='string'?entry:'custom'} onChange={e=>set(e.target.value as Profile)}>
      {profiles.map(profile=><option key={profile}>{profile}</option>)}
      {typeof entry!=='string'&&<option value="custom">{entry.name}</option>}
    </select></label>
    <Import label={'Dense policy '+side} accept=".json" parse={(text,name)=>set({name,net:network(JSON.parse(text))})}/>
  </section>
}

export function PolicyBattle(){
  const p=useScenario()
  const [seed,select]=useState(p.seed)
  const [left,setLeft]=useState<Entry>('PID'),[right,setRight]=useState<Entry>('PPO')
  const {a,b,result}=useMemo(()=>duel(p,seed,left,right),[p,seed,left,right])
  const trial=useCallback((i:number)=>duel(p,p.seed+i,left,right).result,[p,left,right])
  const {rows,done,active,toggle}=useBatch(p.count,trial)
  const score=done?verdict(rows):undefined
  function outcome(delta:number){
    return delta===0?'Tie':(delta<0?'A':'B')+' leads by '+(Math.abs(delta)<.0005?'<0.0005 mm':display(Math.abs(delta),' mm'))
  }
  return <>
    <Scenario title="Policy Battle" p={p} seed={seed} set={select}/>
    <div className="labGrid"><Player side="A" entry={left} set={setLeft}/><Player side="B" entry={right} set={setRight}/></div>
    <small>Both sides share targets, disturbances, delay and observation noise. Optional Policy Lab JSON uses noisy position / 150 and velocity / 500. It has no target input. Weights stay in this tab.</small>
    <PairReplay a={a} b={b} names={[name(left),name(right)]}>
      <section className="panel labStack">
        <h2>Full trial · {outcome(result.delta)}</h2>
        <DataTable columns={['Side','RMSE mm ↓','Reward','At limit*','First failure']} rows={[a,b].map((run,i)=>{
          const metrics=i?result.b:result.a
          return [i?'B':'A',display(metrics.rms),display(metrics.reward),display(metrics.saturation,'%'),run.first<0?'None':run.first/hz+' s']
        })}/>
        <small>* Raw commands at or beyond ±8°. Winner uses tracking RMSE only. A failure does not stop scoring.</small>
      </section>
    </PairReplay>
    <section className="panel labStack">
      <div className="labRow"><h2>Paired seeds · {rows.length} / {p.count}</h2>
        <button onClick={toggle}>{active?'Cancel series':'Run series'}</button>
      </div>
      {active&&<progress value={rows.length} max={p.count}/>}
      {score&&<>
        <div className="labRow"><strong>Mean RMSE · {outcome(score.delta)}</strong>
          <span>A wins {score.wins} · B wins {score.losses} · exact ties {score.ties}</span>
          <button onClick={()=>exportJSON('paired-results',{model:'rolllab-demo-v2',protocol:p,left:name(left),right:name(right),score,rows})}>Export results</button>
        </div>
        <DataTable columns={['Replay seed','A RMSE','B RMSE','A − B (mm)','Failure']} rows={rows.map(r=>[
          <button aria-pressed={seed===r.seed} onClick={()=>select(r.seed)}>{r.seed}</button>,display(r.a.rms),display(r.b.rms),display(r.delta),
          [r.a.failed?'A':'',r.b.failed?'B':''].filter(Boolean).join(' + ')||'None'
        ])}/>
      </>}
    </section>
  </>
}
