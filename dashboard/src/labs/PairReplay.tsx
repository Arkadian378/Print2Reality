import {useMemo,useState,type ReactNode} from 'react'
import {hz} from '../model'
import {episode,profiles,protocol,validate,type Profile,type Protocol} from './protocol'
import {display,Plot,type Trace} from './Plot'
import {Range,Tabs,useLocal} from './tools'
import {Stage} from './Stage'
import {usePlayback} from './playback'

export type Run=ReturnType<typeof episode>
export function useScenario(){
  const [stored]=useLocal('protocol.v1',protocol)
  try{return validate(stored)}catch{return protocol}
}
export function Scenario({title,p,seed,set}:{title:string,p:Protocol,seed:number,set:(n:number)=>void}){
  return <>
    <div className="labRow"><h1>{title}</h1><span className="jCode">RollLab · deterministic demo · {hz} Hz</span></div>
    <div className="labActions">
      <label>Replay seed<select value={seed} onChange={e=>set(+e.target.value)}>
        {Array.from({length:p.count},(_,i)=><option key={i}>{p.seed+i}</option>)}
      </select></label>
      <a href="#labs/research-studio">Research Studio</a>
      <small>{p.events.length} scenario events · PPO and SAC use hand-written feedback.</small>
    </div>
  </>
}
export function ProfileSelect({label,value,set}:{label:string,value:Profile,set:(v:Profile)=>void}){
  return <label>{label}<select value={value} onChange={e=>set(e.target.value as Profile)}>
    {profiles.map(name=><option key={name}>{name}</option>)}
  </select></label>
}
const signals=['Position','Angle','Velocity'] as const
const times=Array.from({length:12*hz},(_,i)=>i/hz)
export function PairReplay({a,b,names,freeze,children}:{a:Run,b:Run,names:[string,string],freeze?:(i:number)=>void,children:ReactNode}){
  const [signal,choose]=useState<typeof signals[number]>('Position')
  const {index,playing,play,seek,speed,rate}=usePlayback(times)
  const [first,second]=names
  const lines=useMemo(()=>{
    const key=signal==='Position'?'position':signal==='Angle'?'angle':'velocity'
    const chart:Trace[]=[a,b].map(({samples},i)=>({
      name:(i?'B · ':'A · ')+(i?second:first),points:samples.map(s=>[s.t,s[key]] as [number,number])
    }))
    if(key==='position')chart.push({name:'Target',points:a.samples.map(s=>[s.t,s.target])})
    return chart
  },[signal,a,b,first,second])
  const primary=a.samples[index],ghost=b.samples[index]
  return <div className="labGrid">
    <section className="panel labStack">
      <div className="labRow"><h2>Paired replay</h2><output>{primary.t.toFixed(2)} s · target {display(primary.target,' mm')}</output></div>
      <div className="pairedStage"><Stage sample={primary} overlay={{xray:false,ghost,values:[]}}/></div>
      <div className="labRow">
        <strong style={{color:'var(--gold)'}}>A · {first} · {display(primary.position,' mm')}</strong>
        <strong style={{color:'var(--mint)'}}>B · {second} · {display(ghost.position,' mm')}</strong>
      </div>
      <Range name="Replay frame" value={index} max={times.length-1} set={seek}/>
      <div className="labActions">
        <button onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>
        <button onClick={()=>seek(0)}>Rewind</button>
        <select aria-label="Playback speed" value={speed} onChange={e=>rate(+e.target.value)}>
          {[.25,.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        {freeze&&<button className="gold" disabled={index===times.length-1} onClick={()=>{seek(index);freeze(index)}}>Freeze here</button>}
      </div>
      <small>B appears as a translucent overlay. The chart follows the same clock.</small>
    </section>
    <div className="labStack">
      {children}
      <Tabs items={signals} active={signal} select={choose}/>
      <Plot title={signal+(signal==='Angle'?' (°)':signal==='Position'?' (mm)':' (mm/s)')} lines={lines} cursor={primary.t}/>
    </div>
  </div>
}
