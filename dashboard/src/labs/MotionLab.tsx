import {useMemo,useState} from 'react'
import {initial,preview} from '../model'
import {interpolate,telemetry,type Trial} from './telemetry'
import {usePlayback} from './playback'
import {vectors,density} from './motion'
import {Import,Range} from './tools'
import {display} from './Plot'
import {Stage} from './Stage'

export function MotionLab(){
  const [runs,set]=useState<Trial[]>(()=>[initial,{...initial,gains:{kp:.06,ki:.013,kd:.027}}].map((s,i)=>({
    data:preview(s).samples,label:'PID demo '+(i?'B':'A')
  })))
  const data=runs[0].data
  const [xray,fade]=useState(false),[ghost,mix]=useState(true),[show,toggle]=useState(true)
  const [grams,mass]=useState(3)
  const times=useMemo(()=>data.map(r=>r.t),[data])
  const counts=useMemo(()=>density(data),[data])
  const peak=Math.max(...counts)
  const {index,playing,play,seek}=usePlayback(times,true)
  const row=data[index],elapsed=row.t-times[0]
  const second=runs[1].data
  const other=interpolate(second,elapsed+second[0].t)
  const {velocity,acceleration,force,moment}=vectors(data,index,grams)
  return <>
    <div className="labRow"><h1>Motion Lab</h1><span className="jCode">Illustrative replay · elapsed {display(elapsed,' s')}</span></div>
    <div className="labActions">
      <button aria-pressed={xray} onClick={()=>fade(!xray)}>X-Ray Mode</button>
      <button aria-pressed={ghost} onClick={()=>mix(!ghost)}>Ghost Replay</button>
      <button aria-pressed={show} onClick={()=>toggle(!show)}>Force Visualization</button>
      <button onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>
    </div>
    <section className="panel labStack">
      <div style={{height:'clamp(280px,48vh,580px)'}}><Stage sample={{position:row.position,angle:row.angle!,target:row.target}}
        overlay={{xray,ghost:ghost?other:undefined,values:show?[velocity/300,(acceleration??0)/600,(force??0)/5,moment/4]:[]}}/></div>
      <Range name="Sample" value={index} max={data.length-1} set={seek}/>
      <div className="labStats">{[['#79d9be','Velocity',display(velocity,' mm/s')],['#efbe73','Acceleration',display(acceleration,' mm/s²')],
        ['#ff8676','Net axial force',display(force,' mN')],['#c0adff','Gravity moment',display(moment,' mN·m')]].map(([color,k,v])=><div key={k}>{k}<strong style={{color}}>{v}</strong></div>)}</div>
      <Range name="Assumed ball mass (g)" value={grams} min={.1} max={100} step={.1} set={mass}/>
      <small>Estimates from A. Acceleration uses timestamped velocity differences or a three-point position fit. Two positions alone cannot determine force. Moment represents ball weight about the pivot. Arrow lengths use separate nonlinear scales. X-ray and vectors require WebGL.</small>
    </section>
    <div className="labGrid">{runs.map((r,i)=><section key={i} className="panel labStack">
      <h2>{i?'Ghost B':'Reference A'} · {r.label}</h2>
      <p>{display(i?other?.position:row.position,' mm')}</p>
      <Import label="Telemetry CSV" parse={(text,name)=>{
        const trial=telemetry(text,name,'twin')
        set(prev=>prev.map((r,j)=>i===j?trial:r))
      }}/>
    </section>)}</div>
    <section className="panel labStack"><h2>Position heatmap · A</h2>
      <svg className="heat" viewBox="0 0 600 65">{counts.map((n,i)=><rect key={i} x={i*10} width={9} height="44" fill="#efbe73" opacity={n?Math.sqrt(n/peak):0}>
        <title>{i*5-150} mm · {n} samples</title></rect>)}
        <path stroke="white" d={'M'+(300+2*row.position)+' 0v44'}/>
        {[-150,0,150].map(n=><text x={300+1.82*n} key={n} y="61" fill="white" textAnchor="middle" fontSize="11">{n}</text>)}
      </svg><small>5 mm bins · brightness follows sample count. Runs align by elapsed time from their first sample.</small>
    </section>
  </>
}
