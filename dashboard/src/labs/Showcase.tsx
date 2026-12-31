import {Director,useCapture} from './Director'
import {sequence,shotAt} from './cuts'
import {useLocal} from './tools'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Maximize,Pause,Play} from 'lucide-react'
import {readRun,type Summary} from '../archive'
import {preview} from '../model'
import {Stage} from './Stage'
import {Recording} from './Recording'
import {usePlayback} from './playback'
import {telemetry,readText,type Trial} from './telemetry'
import {display} from './Plot'

function demo():Trial{return {label:'Demo · PID · Wave tracking',data:preview().samples}}
export function Showcase({runs}:{runs:Summary[]}){
  const screen=useRef<HTMLDivElement>(null)
  const [trial,load]=useState(demo)
  const [file,attach]=useState<File>()
  const [offset,setOffset]=useState(0)
  const [mode,select]=useState('Director')
  const [error,warn]=useState('')
  const [loading,busy]=useState(false)
  const [reduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const times=useMemo(()=>trial.data.map(r=>r.t),[trial])
  const {index,playing,play,seek,speed,rate}=usePlayback(times,true)
  const row=trial.data[index]
  const elapsed=row.t-times[0],length=times.at(-1)!-times[0]
  const chapter=elapsed/(length||1)
  const [cuts,setCuts,issue]=useLocal('cuts.v1',sequence)
  const cue=shotAt(cuts,chapter)
  const camera=mode==='Director'?(cue.shot==='Video'&&!file?'Model':cue.shot):mode
  const shot=camera==='Video'&&!!file
  const title=mode==='Director'?cue.title:camera==='Blueprint'?'Beam geometry':shot?'Recorded view':'Ball & beam'
  const capture=useCapture()
  const last=useRef(chapter)
  useEffect(()=>{
    if(playing&&capture.active&&last.current>chapter)capture.stop()
    last.current=chapter
  },[chapter,playing,capture.active])
  useEffect(()=>{if(playing)window.dispatchEvent(new Event('rolllab-cut'))},[camera])
  useEffect(()=>{if(playing&&row.impulse)window.dispatchEvent(new Event('rolllab-impulse'))},[index])
  useEffect(()=>{if(!reduced)play(true)},[reduced])
  async function change(get:()=>Promise<Trial>){
    busy(true);warn('');play(false)
    try{
      const next=await get()
      if(next.data.length<2)throw Error('Choose a longer run.')
      load(next);select('Director');attach(undefined);setOffset(0)
    }catch(e){warn((e as Error).message||'Cannot open this run.')}
    finally{busy(false)}
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await screen.current!.requestFullscreen()
    }catch{warn('Fullscreen unavailable in this browser.')}
  }
  return <>
    <div className="labRow"><h1>Showcase</h1><span className="jCode">Presentation / Loop playback</span></div>
    <div className="cinema" ref={screen}>
      {capture.active&&<button className="recordingIndicator" onClick={capture.stop}>● Stop & save video</button>}
      <div className="cinemaScene">
        <Stage sample={{position:row.position,angle:row.angle!,target:row.target}} heading={reduced ? .38 : mode==='Director'?cue.heading:.38+elapsed*.18}
          capture={capture.active?canvas=>{
            const video=screen.current?.querySelector('video')
            capture.frame(shot?video?.style.visibility==='visible'?video:undefined:canvas,
              'RollLab   /   '+title,trial.label+'   ·   '+display(row.t,' s')+'   ·   '+display(row.position,' mm')+'   ·   '+display(row.angle,'°'))
          }:undefined} blueprint={camera==='Blueprint'}/>
        {file&&<div className="cinemaFilm" style={{opacity:shot?1:0}}><Recording key={file.name+file.lastModified} file={file} t={row.t-offset} playing={playing&&shot} speed={speed}/></div>}
      </div>
      <div className="cinemaCaption" key={title}><span className="jCode">P2R–01　/　RollLab　·　{camera}</span>
        <h2>{title}</h2><p>{shot?file.name:trial.label}</p>
      </div>
      <div className="cinemaData"><span>{display(row.position,' mm')}</span><span>{display(row.angle,'°')}</span><span>{display(row.t,' s')}</span></div>
      <div className="cinemaTools labActions">
        <button aria-label={playing?'Pause presentation':'Play presentation'} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}</button>
        <input type="range" aria-label="Presentation timeline" min={0} max={times.length-1} value={index} onChange={e=>seek(+e.target.value)}/>
        <select value={mode} aria-label="Shot" onChange={e=>select(e.target.value)}>
          {['Director','Model','Blueprint',...(file?['Video']:[])].map(m=><option key={m}>{m}</option>)}
        </select>
        <select value={speed} aria-label="Presentation speed" onChange={e=>rate(+e.target.value)}>
          {[.25,.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <button aria-label="Toggle fullscreen" onClick={fullscreen}><Maximize/></button>
      </div>
    </div>
    <div className="labActions">
      <button disabled={loading} onClick={()=>{
        if(capture.active)capture.stop()
        else if(screen.current?.querySelector('canvas')){capture.start();play(true)}
        else warn('Recording requires WebGL.')
      }}>{capture.active?'Stop & save video':'Record from playhead'}</button>
      <small>Silent 720p canvas export. Stops on loop. Includes the source label and visible video shots. Save before leaving.</small>
    </div>
    {(error||capture.error||issue)&&<p role="alert">{error||capture.error||issue}</p>}
    <Director cuts={cuts} set={setCuts}/>
    <section className="panel labStack">
      <div className="labActions">
        <button disabled={loading||capture.active} onClick={()=>change(async()=>demo())}>Load demo</button>
        <select aria-label="Saved demo replay" disabled={loading||capture.active} value="" onChange={e=>{
          const id=+e.target.value
          if(id)void change(async()=>{
            const {samples}=await readRun(id)
            const controllers=[...new Set(samples.map(s=>s.controller))]
            return {label:'Demo replay · '+controllers.join(' / ')+' · '+new Date(id).toLocaleString(),data:samples}
          })
        }}><option disabled value="">Choose saved replay</option>
          {runs.map(r=><option key={r.id} value={r.id}>{r.controller} · {r.task} · {new Date(r.id).toLocaleString()}</option>)}
        </select>
      </div>
      <label>Telemetry CSV<input disabled={loading||capture.active} type="file" accept=".csv" onChange={e=>{
        const f=e.target.files?.[0]
        if(f)void change(async()=>telemetry(await readText(f),f.name,'twin'))
        e.target.value=''
      }}/></label>
      <label>Rollout video<input disabled={capture.active} key={trial.label} type="file" accept="video/*" onChange={e=>{
        attach(e.target.files?.[0]);select('Director');e.target.value=''
      }}/></label>
      {file&&<div className="labActions"><label>Telemetry time at video start (s)<input type="number" step=".01" value={offset} onChange={e=>setOffset(+e.target.value)}/></label>
        <button disabled={capture.active} onClick={()=>{attach(undefined);select('Director')}}>Remove video</button></div>}
      <small>Use Director to follow the saved camera timeline. Set its measured offset before presenting. Verify clips and filenames before entering fullscreen.</small>
    </section>
  </>
}
