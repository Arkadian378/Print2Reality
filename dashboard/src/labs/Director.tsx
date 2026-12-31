import {useEffect,useRef,useState} from 'react'
import {sequence,validateCuts,type Cut} from './cuts'
import {Import,Range,exportJSON} from './tools'

export function Director({cuts,set}:{cuts:Cut[],set:(value:Cut[])=>void}){
  const [index,focus]=useState(0)
  const i=Math.min(cuts.length-1,index),cut=cuts[i]
  function update(patch:Partial<Cut>){set(cuts.map((c,j)=>i===j?{...c,...patch}:c))}
  const end=cuts[i+1]?.at??100
  return <section className="panel labStack"><h2>Cinematic Timeline</h2>
    <p>Director follows these cues as a percentage of replay duration. Headings interpolate between shots. Video cues use the model when no clip is attached.</p>
    <div style={{display:'flex',gap:2,overflowX:'auto'}}>{cuts.map((c,j)=>
      <button key={j} style={{flex:(cuts[j+1]?.at??100)-c.at,minWidth:95}} aria-pressed={i===j} onClick={()=>focus(j)}>{c.at}% · {c.shot}</button>)}</div>
    <div className="labGrid"><div className="labStack">
      <label>Cue source<select value={cut.shot} onChange={e=>update({shot:e.target.value as Cut['shot']})}>
        {['Model','Blueprint','Video'].map(m=><option key={m}>{m}</option>)}</select></label>
      <label>Caption<input maxLength={48} value={cut.title} onChange={e=>update({title:e.target.value})}/></label>
      </div><div className="labStack">
        {i>0&&<Range name="Start (%)" value={cut.at} min={cuts[i-1].at+1} max={end-1} set={at=>update({at})}/>}
        <Range name="Camera heading (°)" value={cut.heading} min={-360} max={360} set={heading=>update({heading})}/>
      </div>
    </div>
    <div className="labActions">
      <button disabled={end-cut.at<2||cuts.length>=50} onClick={()=>{
        const next=cuts.slice()
        next.splice(i+1,0,{...cut,at:Math.floor((end+cut.at)/2)});set(next);focus(i+1)
      }}>Split shot</button>
      <button disabled={!i} onClick={()=>{set(cuts.filter((_,j)=>i!==j));focus(i-1)}}>Remove cue</button>
      <button onClick={()=>{set(sequence);focus(0)}}>Reset timeline</button>
      <button onClick={()=>exportJSON('timeline',cuts)}>Export timeline</button>
      <Import label="Load timeline" accept=".json" parse={s=>{set(validateCuts(JSON.parse(s)));focus(0)}}/>
    </div>
  </section>
}

export function useCapture(){
  const [active,set]=useState(false)
  const [error,warn]=useState('')
  const recording=useRef<{canvas:HTMLCanvasElement,recorder:MediaRecorder}|null>(null)
  function stop(){
    const job=recording.current
    if(!job)return
    if(job.recorder.state!=='inactive')job.recorder.stop()
    job.recorder.stream.getTracks().forEach(t=>t.stop())
    recording.current=null
    set(false)
  }
  useEffect(()=>()=>{const job=recording.current;if(job){job.recorder.onstop=null;stop()}},[])
  function start(){
    if(recording.current)return
    const canvas=document.createElement('canvas')
    canvas.width=1280;canvas.height=720
    let stream:MediaStream|undefined
    try{
      stream=canvas.captureStream(30)
      const recorder=new MediaRecorder(stream)
      const chunks:Blob[]=[]
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=()=>{warn('Recording failed.');recorder.onstop=null;stop()}
      recorder.onstop=()=>{
        if(!chunks.length){warn('No frames captured.');return}
        const url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType}))
        const a=document.createElement('a')
        a.href=url;a.download='rolllab.'+(recorder.mimeType.includes('mp4')?'mp4':'webm')
        a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
      }
      recorder.start(1000)
      recording.current={canvas,recorder}
      set(true);warn('')
    }catch{stream?.getTracks().forEach(t=>t.stop());warn('This browser cannot record a canvas.')}
  }
  function frame(source:HTMLCanvasElement|HTMLVideoElement|undefined,title:string,details:string){
    const c=recording.current?.canvas.getContext('2d')
    if(!c)return
    c.fillStyle='#100f0e';c.fillRect(0,0,1280,720)
    if(source){
      const [w,h]=source instanceof HTMLVideoElement?[source.videoWidth,source.videoHeight]:[source.width,source.height]
      if(w&&h){
        const scale=Math.min(1280/w,720/h)
        c.drawImage(source,(1280-w*scale)/2,(720-h*scale)/2,w*scale,h*scale)
      }
    }
    c.fillStyle='#100f0eda';c.fillRect(0,0,1280,92);c.fillRect(0,652,1280,68)
    c.fillStyle='#efbe73';c.font='38px Georgia';c.fillText(title,48,59,1180)
    c.fillStyle='#79d9be';c.font='21px monospace';c.fillText(details,48,695,1180)
  }
  return {start,stop,active,error,frame}
}
