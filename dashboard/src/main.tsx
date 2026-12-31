import {createRoot} from 'react-dom/client'
import {useEffect,useRef,useState} from 'react'
import {FlaskConical,House,LayoutDashboard,ChartNoAxesCombined,Archive,BookOpen,Save,
  Play, Pause, RotateCcw, Zap, Download, CircleHelp, X, Trash2,
  Timer, Boxes, Crosshair, Check} from 'lucide-react'
import {Demo,controllers,tasks,initial,hz,preview,type Settings} from './model'
import {listRuns,readRun,saveRun,deleteRun,download,type Run,type Summary} from './archive'
import {ChartPanel,Metrics,Twin,keys,type Signal} from './views'
import './style.css'
import {useNotebook} from './journal/Notebook'
import {Journal} from './journal/Journal'

import {Labs} from './labs/Labs'
import {Hub} from './labs/Hub'
import './labs/labs.css'

const tabs=['Home','Workbench','Telemetry','Runs','Labs','Journal'] as const
const icons=[House,LayoutDashboard,ChartNoAxesCombined,Archive,FlaskConical,BookOpen]
const cap=hz*600
function stamp(t:number) {
  const pad=(v:number)=>String(Math.floor(v)).padStart(2,'0')
  return pad(t/60)+':'+pad(t%60)+'.'+pad(Math.round(t*100)%100)
}
function Brand(){
  return <div className="brand">
    <svg viewBox="0 0 42 46" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
      <path d="M21 2 39 12 21 22 3 12Z M3 12v21l18 11 18-11V12M21 22v22"/>
      <path d="m3 19 12 7v7L3 26m36-7-12 7v7l12-7M10 8l18 10M17 4l18 10"/>
    </svg>
    <div>Print<span>2</span>Reality</div>
  </div>
}
function Slider({name,value,max,unit,onChange}:{name:string,value:number,max:number,unit:string,onChange:(v:number)=>void}) {
  const pct=50+value/max*50
  const n=max===8?32:48
  return <div className="slider">
    <label htmlFor="command">{name}<output>{value} {unit}</output></label>
    <input id="command" type="range" min={-max} max={max} value={value} aria-label={name} step={max===8?.1:1}
      style={{background:`linear-gradient(90deg,#554838 ${Math.min(50,pct)}%, var(--gold) ${Math.min(50,pct)}% ${Math.max(50,pct)}%, #554838 ${Math.max(50,pct)}%)`}}
      onChange={e=>onChange(+e.target.value)}/>
    <svg className="ticks" aria-hidden="true" viewBox={`0 0 ${n*10} 12`} preserveAspectRatio="none">
      {Array.from({length:n+1},(_,i)=><path key={i} vectorEffect="non-scaling-stroke" d={`M${10*i} 0v${i%(n/4)===0?11:i%4===0?7:4}`} stroke={i===n/2?'#ecc076':'#83725f'}/>)}
    </svg>
    <div className="scale"><span>−{max}</span><span>−{max/2}</span><span>0</span><span>+{max/2}</span><span>+{max}</span></div>
  </div>
}
function Controls({settings,change,kick}:{settings:Settings,change:(s:Settings)=>void,kick:()=>void}){
  const fake=settings.controller==='PPO'||settings.controller==='SAC'
  return <section className="panel controls">
    <div className="row"><h2>Simulation controls</h2></div>
    <fieldset>
      <div>
        <label id="controller">Controller</label>
        <div className="segment" role="group" aria-labelledby="controller">{controllers.map(c=><button key={c} aria-pressed={settings.controller===c}
          onClick={()=>change({...settings,controller:c})}>{c}</button>)}</div>
        {fake&&<div className="hint">Demo feedback only · No trained policy</div>}
      </div>
      <div>
        <label htmlFor="task">Task</label>
        <select id="task" value={settings.task} onChange={e=>change({...settings,task:e.target.value as Settings['task']})}>
          {tasks.map(t=><option key={t}>{t}</option>)}
        </select>
      </div>
      {settings.controller==='Manual'
        ?<Slider name="Beam command" max={8} value={settings.manual} unit="°" onChange={manual=>change({...settings,manual})}/>
        :<Slider name={settings.task==='Hold position'?'Target position':'Target amplitude'} max={120} value={settings.target} unit="mm" onChange={target=>change({...settings,target})}/>}
      <button className="impulse" aria-label="Apply impulse" onClick={kick}><Zap/>Apply impulse <span>240 mm/s</span></button>
    </fieldset>
  </section>
}

function App(){
  type Page=typeof tabs[number]
  const route=()=>tabs.find(t=>'#'+t.toLowerCase()===location.hash.split('/')[0])??'Home'
  const [page,setPage]=useState<Page>(route)
  const [lab,setLab]=useState(location.hash.split('/')[1]??'')
  const [project,selectProject]=useState('rolllab')
  function navigate(tab:Page){
    if(location.hash==='#'+tab.toLowerCase()){window.scrollTo(0,0);return}
    location.hash=tab.toLowerCase()
  }
  function openProject(id:string){
    selectProject(id)
    navigate('Journal')
  }
  useEffect(()=>{
    const sync=()=>{
      setPage(route())
      setLab(location.hash.split('/')[1]??'')
      window.scrollTo(0,0)
    }
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  const notebook=useNotebook(page==='Journal'||page==='Home'||page==='Labs')
  const [settings,setSettings]=useState(initial)
  const [paused,setPaused]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [seconds,setSeconds]=useState(12)
  const [signal,setSignal]=useState<Signal>('position')
  const [engine]=useState(()=>preview())
  const [sample,setSample]=useState(engine.samples.at(-1)!)
  const [runs,setRuns]=useState<Summary[]>([])
  const [replay,setReplay]=useState<Run|null>(null)
  const cursor=useRef(0)
  const impulse=useRef(0)
  const scheduled=useRef<{at:number,kick:number}|null>(null)
  const [notice,setNotice]=useState('')
  const [help,setHelp]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const [confirmId,confirm]=useState<number>()
  const samples=replay?.samples??engine.samples
  const end=replay?cursor.current+1:samples.length
  const data=page==='Workbench'||page==='Telemetry'?samples.slice(Math.max(0,end-seconds*hz-1),end):[]
  const shown=replay?{...settings,controller:sample.controller,task:sample.task,target:sample.target,manual:sample.action}:settings
  function saveError(){setNotice('Local storage unavailable. Export CSV to keep a copy.')}
  async function refresh(){setRuns((await listRuns()).reverse())}
  useEffect(()=>{refresh().catch(saveError)},[])
  useEffect(()=>{
    if(!notice)return
    const id=setTimeout(()=>setNotice(''),3500)
    return ()=>clearTimeout(id)
  },[notice])
  useEffect(()=>{if(help)dialog.current?.showModal()},[help])
  useEffect(()=>{
    if(paused||page==='Labs'||page==='Journal'||page==='Home')return
    let frame=0,previous=performance.now(),carry=0
    function tick(now:number){
      carry+=Math.min(.2,(now-previous)/1000)*speed*hz
      previous=now
      const steps=Math.floor(carry)
      carry-=steps
      if(steps>0) {
        if(replay){
          cursor.current=Math.min(replay.samples.length-1,cursor.current+steps)
          setSample(replay.samples[cursor.current])
          if(cursor.current===replay.samples.length-1)setPaused(true)
        } else {
          for(let i=0;i<steps;i++){
            if(scheduled.current&&Math.round(engine.samples.at(-1)!.t*hz)+1===scheduled.current.at){
              impulse.current+=scheduled.current.kick
              scheduled.current=null
            }
            engine.samples.push(engine.source.step(settings,impulse.current))
            impulse.current=0
          }
          if(engine.samples.length>cap)engine.samples.splice(0,engine.samples.length-cap)
          setSample(engine.samples.at(-1)!)
        }
      }
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[engine,paused,settings,speed,replay,page])

  function scrub(i:number){
    cursor.current=i
    setSample(replay!.samples[i])
  }
  function reset(){
    if(replay){scrub(0);return}
    impulse.current=0
    scheduled.current=null
    Object.assign(engine,preview(settings,0))
    setSample(engine.samples[0])
  }
  async function save(){
    try {await saveRun(engine.samples.slice());await refresh();setNotice('Run saved locally in Runs')}
    catch {saveError()}
  }
  async function playRun(id:number){
    try{
      const run=await readRun(id)
      if(!run)throw Error()
      setReplay(run);cursor.current=0;setSample(run.samples[0]);navigate('Workbench');setPaused(false)
    }catch{saveError()}
  }
  function leaveReplay(){
    setReplay(null);setSample(engine.samples.at(-1)!);setPaused(false)
  }
  return <>
    <header><div className="wrap">
      <Brand/>
      <nav>{tabs.map((tab,i)=>{
        const Icon=icons[i]
        return <button key={tab} onClick={()=>navigate(tab)} aria-current={page===tab?'page':undefined}><Icon/>{tab}</button>
      })}</nav>
      {page==='Labs'?<span className="serial">LABS</span>:page==='Home'?<span className="serial">PROJECT HUB</span>:page==='Journal'?<span className="serial">PROJECT JOURNAL</span>:<div className="tools">
        <span className="source"><i/>{replay?'Demo replay':'Simulated data'}</span>
        <button className="help" aria-label="About this simulation" onClick={()=>setHelp(true)}><CircleHelp/></button>
      </div>}
    </div></header>
    {page==='Labs'?<Labs open={openProject} runs={runs} book={notebook.book} route={lab} apply={(s,at,kick)=>{
      setSpeed(1);setSettings(s);setReplay(null);setPaused(false);impulse.current=0
      const source=new Demo()
      Object.assign(engine,{source,samples:[source.step(s,at===0?kick:0)]})
      scheduled.current=at&&kick?{at:Math.round(at*hz),kick}:null
      setSample(engine.samples[0]);navigate('Workbench')
    }}/>:page==='Home'?<Hub notebook={notebook} work={()=>navigate('Workbench')} open={openProject}/>:
    page==='Journal'?<Journal initialProject={project} key={Number(notebook.connected)} notebook={notebook} runs={runs} play={playRun}/>:<main className="wrap">
      <div className="pageTitle">
        <div><h1>RollLab</h1><span className="serial">P2R–01</span><span className="description">Ball &amp; Beam</span></div>
        <div className="tools">
          {replay?<button onClick={leaveReplay}><X/>Exit replay</button>:
          <button onClick={save}><Save/>Save run</button>}
          <button className="export" onClick={()=>download(samples)}><Download/>Export CSV</button>
        </div>
      </div>
      {page!=='Runs'&&<div className={'layout'+(page==='Telemetry'?' allCharts':'')}>
        <section className="panel rig">
          {page==='Workbench'&&<Twin s={sample}/>}
          <div className="player">
            <div className="tools">
              <button className="gold" aria-label={paused?'Play':'Pause'} title={paused?'Play':'Pause'} onClick={()=>{
                if(replay&&paused&&cursor.current===samples.length-1)scrub(0)
                setPaused(!paused)
              }}>{paused?<Play fill="currentColor"/>:<Pause fill="currentColor"/>}</button>
              <button aria-label="Restart" title="Restart" onClick={reset}><RotateCcw/></button>
              <select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}</select>
            </div>
            {replay?<input aria-label="Replay timeline" type="range" min={0} max={samples.length-1} value={cursor.current} onChange={e=>{setPaused(true);scrub(+e.target.value)}}/>:
              <div className="status"><i className={paused?'stopped':''}/>{paused?'Paused':'Running'}</div>}
            <time><Timer/>{stamp(sample.t)}</time>
          </div>
        </section>
        {page==='Workbench'?<>
          {replay?<section className="panel replayInfo"><h2><Archive/>Run playback</h2>
            <p>{new Date(replay.id).toLocaleString()}</p>
            <p>Controller · {shown.controller}</p><p>Task · {shown.task}</p>
            <p>Target · {sample.target.toFixed(1)} mm</p>
            <p>Command · {sample.action.toFixed(2)}°</p>
            <button onClick={leaveReplay}>Return to simulation</button>
          </section>:<Controls settings={settings} change={setSettings} kick={()=>{
            impulse.current=sample.position>0?-240:240;setPaused(false)
          }}/>}
          <ChartPanel data={data} signal={signal} seconds={seconds} setSeconds={setSeconds}/>
          <Metrics data={data} signal={signal} select={setSignal}/>
        </>:keys.map(k=><ChartPanel key={k} data={data} signal={k} seconds={seconds} setSeconds={setSeconds}/>)}
      </div>}
      {page==='Runs'&&<section className="panel archive">
        <h2><Archive/>Saved runs</h2>
        <p>Demo snapshots in this browser · Up to 10 minutes per run. Export CSV before clearing browser data.</p>
        {!runs.length&&<div className="empty"><Boxes/>Save a run to replay it here.</div>}
        {runs.map(run=><div className="record" key={run.id}>
          <div><b>{new Date(run.id).toLocaleString()}</b><p>{run.task} · {run.controller} · {((run.count-1)/hz).toFixed(2)} s</p></div>
          <div className="tools">
            {confirmId===run.id?<><button onClick={()=>confirm(undefined)}>Cancel</button><button onClick={async()=>{try{await deleteRun(run.id);confirm(undefined);await refresh()}catch{saveError()}}}>Confirm delete</button></>:<>
              <button onClick={()=>playRun(run.id)}><Play/>Replay</button>
              <button aria-label="Download saved CSV" onClick={()=>readRun(run.id).then(r=>download(r.samples)).catch(saveError)}><Download/></button>
              <button aria-label="Delete saved run" onClick={()=>confirm(run.id)}><Trash2/></button>
            </>}
          </div>
        </div>)}
      </section>}
    </main>}
    {notice&&<div role="status" className="toast"><Check/>{notice}</div>}
    <dialog ref={dialog} onClose={()=>setHelp(false)}>
      <div className="row"><h2><Crosshair/>About RollLab</h2><button aria-label="Close" onClick={()=>dialog.current?.close()}><X/></button></div>
      <p>Telemetry and controls use a simulated ball and beam, starting with 12 seconds of history. Camera and Split show a second virtual angle until you connect a webcam.</p>
      <p>Live video stays in this tab. The camera stays on when switching views within the workbench. Stop it with Stop webcam, leave the workbench or hide the tab. Pause, replay and export affect simulation data only.</p>
      <p>PID uses feedback control. PPO and SAC are illustrative feedback profiles with no trained weights. Manual mode sets the requested tilt. Positive angles roll the ball to the right.</p>
      <p>Apply impulse adds a 240 mm/s kick toward the centre. Select a telemetry row to plot that signal. Reward is a demo score based on tracking error and tilt.</p>
      <p>Restart clears the current buffer. Save run stores the last 10 minutes in this browser. Export a CSV for a separate copy.</p>
    </dialog>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)

