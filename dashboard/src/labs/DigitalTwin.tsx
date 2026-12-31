import {memo,useMemo,useState} from 'react'
import {initial,preview} from '../model'
import {align,telemetry,readText,type Trial} from './telemetry'
import {usePlayback} from './playback'
import {rmse} from './analysis'
import {Plot,display} from './Plot'
import {Stage} from './Stage'
import {Recording} from './Recording'

const defaults={shift:0,scale:1,bias:0,video:0,zoom:1,x:0,y:0,opacity:.55}
function demos():Trial[]{
  return [initial,{...initial,gains:{kp:.09,ki:.01,kd:.04}}].map((s,i)=>({
    label:'Demo · PID '+(i?'B':'A'),data:preview(s).samples
  }))
}
const GapPlots=memo(function GapPlots({rows}:{rows:ReturnType<typeof align>}){
  return <div className="labGrid">
    <Plot title="Position gap (mm)" lines={[{name:'B calibrated − A',points:rows.map(r=>[r.t,r.delta])}]}/>
    <Plot title="Tilt gap (°)" lines={[{name:'B − A',points:rows.map(r=>[r.t,r.tilt])}]}/>
    {rows[0].latency!==undefined&&<Plot title="Reported latency (ms)" lines={[{name:'B · latency_ms',points:rows.map(r=>[r.t,r.latency!])}]}/>}
  </div>
})
export function DigitalTwin(){
  const [trials,set]=useState(demos)
  const [cfg,change]=useState(defaults)
  const [error,warn]=useState('')
  const [file,attach]=useState<File>()
  const [overlay,mix]=useState(false)
  const {shift,scale,bias}=cfg
  const rows=useMemo(()=>align(trials[0].data,trials[1].data,shift,scale,bias),[trials,shift,scale,bias])
  const times=useMemo(()=>rows.map(r=>r.t),[rows])
  const rms=useMemo(()=>rmse(rows.map(r=>r.delta)),[rows])
  const {playing,play,index,seek,speed,rate}=usePlayback(times)
  const row=rows[index]
  function field(key:keyof typeof defaults,name:string,step:number,min?:number,max?:number){
    return <label>{name}<input type="number" step={step} min={min} max={max} value={cfg[key]} onChange={e=>{
      const n=+e.target.value
      if(Number.isFinite(n))change({...cfg,[key]:Math.min(max??Infinity,Math.max(min??-Infinity,n))})
    }}/></label>
  }
  return <>
    <div className="labRow"><h1>Digital Twin</h1><span className="jCode">Offline replay / No live connection</span></div>
    <section className="panel labStack">
      <div className="labGrid">{trials.map((trial,i)=><div className="labStack" key={i}>
        <label>{i?'B · Observation':'A · Reference'}<input type="file" accept=".csv" onChange={async e=>{
          const f=e.target.files?.[0]
          e.target.value=''
          if(!f)return
          try{
            const next=telemetry(await readText(f),f.name,'twin')
            set(prev=>prev.map((item,k)=>k===i?next:item));warn('');change(defaults);attach(undefined);mix(false)
          }catch(e){warn((e as Error).message)}
        }}/></label>
        <span className="jCode">{trial.label}</span>
      </div>)}</div>
      <small>CSV · time_s, position_mm, angle_deg and optional latency_ms. A time = B time + offset. Position B = raw × scale + bias. Use independently measured offsets and calibration.</small>
      <div className="labActions">
        {field('shift','B offset (s)',.01)}{field('scale','B scale',.01)}{field('bias','B bias (mm)',.1)}
        <button onClick={()=>{set(demos());change(defaults);attach(undefined);mix(false);warn('')}}>Reset to demos</button>
      </div>
      {error&&<p role="alert">{error} · Previous traces retained.</p>}
    </section>
    {!row?<p role="alert">No overlap. Check the timestamps and B offset.</p>:<>
      <section className="panel labStack">
        <div className="labStats">
          <div>Reference time<strong>{display(row.t,' s')}</strong></div><div>Position gap<strong>{display(row.delta,' mm')}</strong></div>
          <div>Tilt gap<strong>{display(row.tilt,'°')}</strong></div><div>Position RMSE<strong>{display(rms,' mm')}</strong></div>
        </div>
        <div className={'labGrid twinViews'+(overlay&&file?' overlay':'')}>
          <div className="labMedia" style={overlay&&file?{transform:'translate('+cfg.x+'%, '+cfg.y+'%) scale('+cfg.zoom+')',opacity:cfg.opacity}:undefined}>
            <Stage key={String(overlay)} front={overlay} sample={{...row.model,target:0}}/>
          </div>
          <div className="labMedia">{file?<Recording key={file.name+file.lastModified} file={file} t={row.t-cfg.video} playing={playing} speed={speed}/>:
            <Stage sample={{position:row.position,angle:row.angle,target:0}}/>}</div>
        </div>
        <small>A · {trials[0].label}　/　B · {file?.name??trials[1].label} · Illustrative geometry. Centre marker at zero.</small>
        <div className="labActions">
          <button disabled={rows.length<2} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>
          <select aria-label="Speed" value={speed} onChange={e=>rate(+e.target.value)}>{[.25,.5,1,2].map(n=><option value={n} key={n}>{n}×</option>)}</select>
          <input style={{flex:1}} aria-label="Replay time" type="range" min={0} max={rows.length-1} value={index} onChange={e=>seek(+e.target.value)}/>
        </div>
        <label>Local video<input type="file" accept="video/*" onChange={e=>{attach(e.target.files?.[0]);mix(false);e.target.value=''}}/></label>
        {file&&<div className="labActions">
          {field('video','A time at video start (s)',.01)}
          <button aria-pressed={overlay} onClick={()=>mix(!overlay)}>Overlay reference</button>
          <button onClick={()=>{attach(undefined);mix(false)}}>Remove video</button>
          {overlay&&<>{field('zoom','Zoom',.05,.1,5)}{field('x','X (%)',1)}{field('y','Y (%)',1)}{field('opacity','Opacity',.05,0,1)}</>}
        </div>}
      </section>
      <GapPlots rows={rows}/>
    </>}
  </>
}
