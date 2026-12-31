import {envelope} from './analysis'
import {useRef,useMemo,useLayoutEffect,useState} from 'react'
import {Download} from 'lucide-react'

export type Trace={name:string,points:[number,number][],band?:[number,number][]}
const colors=['#efbe73','#79d9be','#8cbcf8','#ef987f','#ccb0ff','#ed90b0']
export function saveFile(name:string,data:string,type:string){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
export function display(n?:number,unit=''){
  return n!==undefined&&Number.isFinite(n)?Number(n.toFixed(3))+unit:'—'
}
function label(n:number){
  const value=String(Number(n.toPrecision(5)))
  return value.length>9?n.toExponential(2):value
}
function prepare(lines:Trace[],width:number){
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
  for(const {points,band} of lines)for(const series of [points,band??[]])for(const [x,y] of series){
    left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y)
  }
  if(!Number.isFinite(left+right+top+bottom))return
  if(left===right){left-=.5;right+=.5}
  if(top===bottom){top+=.5;bottom-=.5}
  const X=(x:number)=>86+(width-102)*(x-left)/(right-left)
  const Y=(y:number)=>237-208*(y-bottom)/(top-bottom)
  const path=(points:[number,number][])=>envelope(points)
    .map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')
  return {X,Y,top,bottom,left,right,traces:lines.map(({points,name,band})=>({
    name,line:path(points),area:band&&path(band),last:points.at(-1)
  }))}
}

export function Plot({title,axis='Time (s)',lines,cursor}:{title:string,axis?:string,lines:Trace[],cursor?:number}){
  const svg=useRef<SVGSVGElement>(null)
  const [width,size]=useState(740)
  const chart=useMemo(()=>prepare(lines,width),[lines,width])
  const visible=!!chart
  useLayoutEffect(()=>{
    if(!svg.current)return
    const resize=new ResizeObserver(([entry])=>size(Math.min(740,Math.max(300,Math.round(entry.contentRect.width)))))
    resize.observe(svg.current)
    return ()=>resize.disconnect()
  },[visible])
  if(!chart)return <section className="panel"><h2>{title}</h2><p>No samples for this metric.</p></section>
  const {X,Y,top,bottom,left,right,traces}=chart
  const ticks=width<420?[0,1]:width<600?[0,.5,1]:[0,.25,.5,.75,1]
  function fit(text:string){
    const max=Math.floor((width-30)/9)
    return text.length>max?text.slice(0,max-1)+'…':text
  }
  return <section className="panel labPlot">
    <div className="labRow"><h2>{title}</h2>
      <button aria-label={'Export '+title} onClick={()=>saveFile('plot.svg',svg.current!.outerHTML,'image/svg+xml')}><Download/> SVG</button>
    </div>
    <svg ref={svg} role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg" viewBox={'0 0 '+width+' '+(315+lines.length*23)} fontFamily="monospace" fontSize="14" fill="#ddd2be">
      <rect width="100%" height="100%" fill="#171513" rx="8"/>
      <text x="14" y="19">{fit(title)}</text>
      {[0,.25,.5,.75,1].map(n=><g key={n}>
        <path stroke="#413931" d={'M86 '+(237-208*n)+'h'+(width-102)}/>
        <text x="78" y={242-208*n} textAnchor="end">{label(bottom+(top-bottom)*n)}</text>
      </g>)}
      {ticks.map(n=><g key={n}>
        <path stroke="#413931" d={'M'+(86+(width-102)*n)+' 29v208'}/>
        <text x={86+(width-102)*n} y="259" textAnchor={n===1?'end':n===0?'start':'middle'}>{label(left+(right-left)*n)}</text>
      </g>)}
      <text x={width/2} y="283" textAnchor="middle">{fit(axis)}</text>
      {traces.map(({name,line,area,last},i)=>{
        const color=colors[i%colors.length]
        return <g key={i} fill={color}>
          <title>{name}</title>
          {area&&<polygon points={area} opacity=".18"/>}
          <polyline points={line} fill="none" stroke={color} strokeWidth="2"/>
          {last&&<circle cx={X(last[0])} cy={Y(last[1])} r="4"/>}
          <text x="14" y={309+i*23}>{fit(name)}</text>
        </g>
      })}
      {cursor!==undefined&&<path stroke="white" strokeDasharray="4 4" d={'M'+X(cursor)+' 29v208'}/>}
    </svg>
  </section>
}
