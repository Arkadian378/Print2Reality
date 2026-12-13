import {useEffect, useRef, useState} from 'react'
import {Box, Maximize, Minimize, Scan, Activity, Radio, Orbit, ScanLine} from 'lucide-react'
import {createScene} from './scene'
import {hz, type Sample} from './model'

function Schematic({s}:{s:Sample}) {
  const rad=-s.angle*Math.PI/180
  return <svg className="schematic" viewBox="0 0 760 300" role="img" aria-label="Front elevation of the beam">
    <defs>
      <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#5d4834" strokeWidth=".7"/></pattern>
      <linearGradient id="oak" x2="0" y2="1"><stop stopColor="#956037"/><stop offset="1" stopColor="#422517"/></linearGradient>
    </defs>
    <rect width="760" height="300" fill="url(#grid)"/>
    <g stroke="#c49654" fill="url(#oak)" strokeWidth="1.5">
      <rect x="88" y="234" width="584" height="19" rx="4"/>
      <path d="M332 234L380 142L428 234H406L380 183L354 234Z"/>
      <rect x="537" y="193" width="85" height="41" rx="4"/>
      <path d={`M551 213L${380+212*Math.cos(rad)} ${142+212*Math.sin(rad)}`} strokeWidth="5"/>
      <circle cx="551" cy="213" r="8"/>
      <path d="M38 142H722" strokeDasharray="5 7"/>
      <g transform={`translate(380 142) rotate(${-s.angle})`}>
        <rect x="-339" y="-13" width="678" height="24" rx="5"/>
        <circle cx="0" r="15" fill="#22201b"/><circle r="8"/>
        {Array.from({length:61},(_,i)=><path key={i} d={`M${(i-30)*10} -13v${i%5===0?10:4}`}/>)}
        <g transform={`translate(${s.target*2} 0)`} stroke="#71e0ca">
          <path d="M0 -88V42" strokeDasharray="5 4"/>
          <path d="M-6 -90H6L0 -80Z" fill="#71e0ca"/>
        </g>
        <circle cx={s.position*2} cy="-36" r="22" fill="#efb34f" stroke="#ffe0a2"/>
      </g>
    </g>
    <g fill="#c3b099" fontSize="13" textAnchor="middle" fontFamily="monospace">
      {[-150,-100,-50,0,50,100,150].map(n=><text key={n} x={380+n*2} y="282">{n}</text>)}
      <text x="716" y="282">mm</text>
    </g>
  </svg>
}

export function Twin({s}:{s:Sample}) {
  const ref=useRef<HTMLCanvasElement>(null)
  const marker=useRef<HTMLDivElement>(null)
  const [detail,setDetail]=useState(false)
  const scene=useRef<ReturnType<typeof createScene>|null>(null)
  const [flat,setFlat]=useState(false)
  const [failed,setFailed]=useState(false)
  const [big,setBig]=useState(false)
  useEffect(()=>{
    try {scene.current=createScene(ref.current!,marker.current!)}
    catch(e){console.warn('3D unavailable',e); setFailed(true);setFlat(true)}
    return ()=>{scene.current?.dispose();scene.current=null}
  },[])
  useEffect(()=>{if(!flat)scene.current?.show(s)},[s,flat,detail])
  useEffect(()=>{
    if(!big)return
    function key(e:KeyboardEvent){if(e.key==='Escape')setBig(false)}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[big])
  return <div className={'viewport'+(big?' expanded':'')}>
    <canvas ref={ref} aria-label="Interactive 3D ball and beam, drag to orbit" style={{visibility:flat?'hidden':'visible'}}/>
    <div ref={marker} className="marker" hidden={!detail||flat}>
      <div><b>X</b> {s.position.toFixed(1)} mm<br/><b>V</b> {s.velocity.toFixed(1)} mm/s</div>
    </div>
    {flat&&<Schematic s={s}/>}
    <div className="viewTop">
      <h2><Box/>Digital twin</h2>
      <div className="tools">
        <div className="segment">
          <button disabled={failed} aria-pressed={!flat} onClick={()=>setFlat(false)}>3D</button>
          <button aria-pressed={flat} onClick={()=>setFlat(true)}>2D</button>
        </div>
        {!flat&&<>
          <button className="square" title="Ball diagnostics" aria-label="Ball diagnostics" aria-pressed={detail} onClick={()=>setDetail(!detail)}><ScanLine/></button>
          <button className="square" title="Reset camera" aria-label="Reset camera" onClick={()=>scene.current?.home()}><Scan/></button>
        </>}
        <button className="square" title="Expand or restore view" aria-label="Expand or restore view" onClick={()=>setBig(!big)}>{big?<Minimize/>:<Maximize/>}</button>
      </div>
    </div>
    <div className="hud">
      <div className="legend"><span>Ball</span><span>Target</span></div>
      {flat?<small>{failed?'WebGL unavailable · ':''}Front elevation</small>:<small><Orbit/>Drag to orbit · Scroll to zoom</small>}
    </div>
  </div>
}

export const signals = {
  position:{name:'Position',unit:'mm',color:'#f5bd66',range:150,dec:1},
  velocity:{name:'Velocity',unit:'mm/s',color:'#8cc8ef',range:150,dec:1},
  angle:{name:'Beam angle',unit:'°',color:'#c6a5ff',range:8,dec:2},
  reward:{name:'Reward',unit:'',color:'#74d6ba',range:1,dec:3}
}
export type Signal=keyof typeof signals
export const keys=Object.keys(signals) as Signal[]
function line(samples:Sample[],key:Signal|'target',min:number,max:number,seconds:number) {
  const start=Math.max(0,samples.at(-1)!.t-seconds)
  return samples.map((s,i)=>`${i?'L':'M'}${((s.t-start)*1000/seconds).toFixed(2)},${(150*(max-s[key])/(max-min)).toFixed(2)}`).join('')
}

export function Chart({data,signal,seconds}:{data:Sample[],signal:Signal,seconds:number}){
  const [pointer,setPointer]=useState<number>()
  const cfg=signals[signal]
  const max=signal==='velocity'?Math.max(150,Math.ceil(Math.max(...data.map(s=>Math.abs(s.velocity)))/50)*50):cfg.range
  const min=signal==='reward'?0:-max
  const path=line(data,signal,min,max,seconds)
  const start=Math.max(0,data.at(-1)!.t-seconds)
  const index=pointer===undefined?-1:Math.round((start+pointer*seconds-data[0].t)*hz)
  const point=data[index]
  return <div className="plot">
    <div className="axisY">{[0,1,2,3,4].map(i=><span key={i}>{max-i*(max-min)/4}</span>)}</div>
    <div className="graph" onPointerLeave={()=>setPointer(undefined)} onPointerMove={e=>{
      const r=e.currentTarget.getBoundingClientRect()
      setPointer(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)))
    }}>
      <svg viewBox="0 0 1000 150" preserveAspectRatio="none" role="img" aria-label={cfg.name+' over time'}>
        <defs><linearGradient id={signal} x1="0" x2="0" y1="0" y2="1"><stop stopColor={cfg.color} stopOpacity=".19"/><stop offset="1" stopColor={cfg.color} stopOpacity="0"/></linearGradient></defs>
        {[0,1,2,3,4].map(i=><path key={i} d={`M0 ${i*37.5}h1000`} stroke={i===2?'#574b3a':'#383229'} strokeDasharray={i===2?'':'4 4'}/>)}
        {[0,1,2,3,4,5,6].map(i=><path key={i} d={`M${1000*i/6} 0v150`} stroke="#322c24"/>)}
        <path d={path+`V150H0Z`} fill={`url(#${signal})`}/>
        {signal==='position'&&<path d={line(data,'target',min,max,seconds)} fill="none" stroke="#65d6bf" strokeWidth="1.6" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/>}
        <path d={path} fill="none" stroke={cfg.color} strokeWidth="2" vectorEffect="non-scaling-stroke"/>
      </svg>
      {point&&pointer!==undefined&&<div className="guide" style={{left:pointer*100+'%'}}><aside style={pointer>.55?{right:5}:{left:5}}>{point.t.toFixed(2)} s<br/>{cfg.name} {point[signal].toFixed(cfg.dec)} {cfg.unit}{signal==='position'&&<><br/>Target {point.target.toFixed(1)} mm</>}</aside></div>}
      <div className="axisX">{[0,1,2,3,4,5,6].map(i=><span key={i}>{(start+seconds*i/6).toFixed(0)}s</span>)}</div>
    </div>
  </div>
}

export function ChartPanel({data,signal,seconds,setSeconds}:{data:Sample[],signal:Signal,seconds:number,setSeconds:(n:number)=>void}) {
  const cfg=signals[signal]
  return <section className="panel timeline">
    <div className="row">
      <h2><Activity/>{cfg.name} {cfg.unit&&<small>({cfg.unit})</small>}</h2>
      <div className="tools">
        {signal==='position'&&<div className="legend"><span>Actual</span><span>Target</span></div>}
        <select aria-label={cfg.name+' time window'} value={seconds} onChange={e=>setSeconds(+e.target.value)}>{[6,12,30,60].map(n=><option key={n} value={n}>{n} s</option>)}</select>
      </div>
    </div>
    <Chart signal={signal} data={data} seconds={seconds}/>
  </section>
}

export function Metrics({data,signal,select}:{data:Sample[],signal:Signal,select:(k:Signal)=>void}){
  const slice=data.slice(-hz*4-1)
  return <section className="panel metrics">
    <div className="row"><h2><Radio/>Telemetry</h2><small>50 Hz</small></div>
    {keys.map(k=>{
      const cfg=signals[k],a=cfg.range
      return <button aria-pressed={k===signal} key={k} onClick={()=>select(k)}>
        <span>{cfg.name}</span>
        <svg viewBox="0 0 1000 150" preserveAspectRatio="none"><path fill="none" stroke={cfg.color} vectorEffect="non-scaling-stroke" strokeWidth="1.6" d={line(slice,k,k==='reward'?0:-a,a,4)}/></svg>
        <b style={{color:cfg.color}}>{data.at(-1)![k].toFixed(cfg.dec)} <em>{cfg.unit}</em></b>
      </button>
    })}
  </section>
}
