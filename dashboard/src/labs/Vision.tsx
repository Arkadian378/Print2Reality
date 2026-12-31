import {useEffect,useRef,useState} from 'react'
import {useWebcam} from '../webcam'
import {detect,orange,project,type Pixel} from './tracker'
import {display} from './Plot'

const fields=[
  ['from','Hue start (°)',359],['to','Hue end (°)',359],['saturation','Minimum saturation (%)',100],
  ['value','Minimum value (%)',100],['min','Minimum area (px²)',2000]
] as const
const width=480,height=270
export function Vision(){
  const {video,state,connect,stop,error,devices,device}=useWebcam()
  const [settings,set]=useState(orange)
  const [marks,mark]=useState<Pixel[]>([])
  const [span,size]=useState(300)
  const [hit,result]=useState<ReturnType<typeof detect>>()
  const source=useRef<HTMLCanvasElement>(null),mask=useRef<HTMLCanvasElement>(null)
  const live=state==='live'
  useEffect(()=>{mark([]);result(undefined)},[live,device])
  useEffect(()=>{
    const ctx=source.current!.getContext('2d',{willReadFrequently:true})
    const output=mask.current!.getContext('2d')
    if(!ctx||!output)return
    const trail:Pixel[]=[]
    const timer=setInterval(()=>{
      if(document.hidden)return
      if(live){
        const v=video.current!
        if(v.readyState<2)return
        const scale=Math.min(width/v.videoWidth,height/v.videoHeight)
        const w=v.videoWidth*scale,h=v.videoHeight*scale
        ctx.fillStyle='#000';ctx.fillRect(0,0,width,height)
        ctx.drawImage(v,(width-w)/2,(height-h)/2,w,h)
      }else{
        const t=performance.now()/1000
        ctx.fillStyle='#151b20';ctx.fillRect(0,0,width,height)
        ctx.fillStyle='#788496';ctx.fillRect(30,151,420,9)
        ctx.fillStyle='#ff7912';ctx.beginPath();ctx.arc(240+174*Math.sin(t),135,16,0,Math.PI*2);ctx.fill()
      }
      const image=ctx.getImageData(0,0,width,height)
      const point=detect(image.data,width,settings)
      output.putImageData(image,0,0)
      result(point)
      if(point){
        trail.push(point)
        if(trail.length>50)trail.shift()
        ctx.strokeStyle='#78ffdf';ctx.lineWidth=2;ctx.beginPath()
        for(const p of trail)ctx.lineTo(p.x,p.y)
        ctx.stroke();ctx.beginPath();ctx.arc(point.x,point.y,Math.sqrt(point.area/Math.PI)+4,0,Math.PI*2);ctx.stroke()
      }else trail.length=0
      ctx.fillStyle='#ffe090';ctx.strokeStyle='#ffe090';ctx.beginPath()
      for(const p of marks){ctx.fillRect(p.x-4,p.y-4,8,8);ctx.lineTo(p.x,p.y)}
      ctx.stroke()
    },50)
    return ()=>clearInterval(timer)
  },[settings,live,video,marks,device])
  const mm=hit&&marks.length===2?project(hit,marks[0],marks[1],span):undefined
  return <>
    <div className="labRow"><h1>Vision Lab</h1><span className="jCode">{live?'Live webcam':'Synthetic target'} / 480 × 270 px</span></div>
    <video muted playsInline hidden ref={video}/>
    <div className="labActions">
      {state==='off'?<button onClick={()=>connect()}>Connect webcam</button>:<button onClick={()=>stop()}>{live?'Stop webcam':'Cancel'}</button>}
      {live&&devices.length>1&&<select aria-label="Camera" value={device} onChange={e=>connect(e.target.value)}>{devices.map((d,i)=><option key={i} value={d.deviceId}>{d.label||'Camera '+(i+1)}</option>)}</select>}
      {error&&<p role="alert">{error}</p>}
      <small>Local processing · No recording or actuator commands</small>
    </div>
    <div className="labGrid">
      <section className="panel labStack"><h2>Tracked region</h2>
        <canvas ref={source} width={width} height={height} style={{width:'100%',cursor:'crosshair'}} aria-label="Tracking view. Click two reference points." onClick={e=>{
          const rect=e.currentTarget.getBoundingClientRect()
          const p={x:(e.clientX-rect.left)*width/rect.width,y:(e.clientY-rect.top)*height/rect.height}
          mark(marks.length===2?[p]:[...marks,p])
        }}/>
        <div className="labStats"><div>Centroid<strong>{hit?Math.round(hit.x)+', '+Math.round(hit.y)+' px':'—'}</strong></div>
          <div>Position<strong>{display(mm,' mm')}</strong></div></div>
        <label>Reference span (mm)<input type="number" min="1" value={span} onChange={e=>size(+e.target.value)}/></label>
        <small>Click two points at least 4 px apart along the beam. The midpoint is zero and the second mark is positive. Use a fixed side view. Perspective is uncorrected.</small>
        <button onClick={()=>mark([])}>Clear calibration · {marks.length}/2</button>
      </section>
      <section className="panel labStack"><h2>HSV mask</h2>
        <canvas ref={mask} width={width} height={height} aria-label="Threshold mask" style={{width:'100%'}}/>
        <small>{hit?hit.area+' px² · '+Math.round(hit.score*100)+'% of matched pixels in the largest region':'No detection'} · Region share is a heuristic.</small>
        {fields.map(([key,label,max])=><label key={key}>{label}<output>{settings[key]}</output>
          <input type="range" min={key==='min'?1:0} max={max} value={settings[key]} onChange={e=>set({...settings,[key]:+e.target.value})}/></label>)}
        <button onClick={()=>set(orange)}>Reset thresholds</button>
      </section>
    </div>
  </>
}
