import {useRef} from 'react'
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
function label(n:number){return Number(n.toPrecision(4))}
export function Plot({title,axis='Time (s)',lines,cursor}:{title:string,axis?:string,lines:Trace[],cursor?:number}){
  const svg=useRef<SVGSVGElement>(null)
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
  for(const {points,band} of lines)for(const series of [points,band??[]])for(const [x,y] of series){
    left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y)
  }
  if(!Number.isFinite(left+right+top+bottom))return <section className="panel"><h2>{title}</h2><p>No samples for this metric.</p></section>
  if(left===right){left-=.5;right+=.5}
  if(top===bottom){top+=.5;bottom-=.5}
  const X=(x:number)=>88+620*(x-left)/(right-left||1)
  const Y=(y:number)=>237-208*(y-bottom)/(top-bottom||1)
  function path(points:[number,number][]){
    const step=Math.ceil(points.length/1600)
    return points.filter((_,i)=>!(i%step)||i===points.length-1)
      .map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')
  }
  return <section className="panel labPlot">
    <div className="labRow"><h2>{title}</h2>
      <button aria-label={'Export '+title} onClick={()=>saveFile('plot.svg',svg.current!.outerHTML,'image/svg+xml')}><Download/> SVG</button>
    </div>
    <svg ref={svg} role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg" viewBox={'0 0 740 '+(315+lines.length*23)} fontFamily="monospace" fontSize="15" fill="#ddd2be">
      <rect width="100%" height="100%" fill="#171513" rx="8"/>
      <text x="88" y="19">{title}</text>
      {[0,.25,.5,.75,1].map(n=><g key={n}>
        <path stroke="#413931" d={'M88 '+(237-208*n)+'h620 M'+(88+620*n)+' 29v208'}/>
        <text x="80" y={242-208*n} textAnchor="end">{label(bottom+(top-bottom)*n)}</text>
        <text x={88+620*n} y="259" textAnchor="middle">{label(left+(right-left)*n)}</text>
      </g>)}
      <text x="395" y="283" textAnchor="middle">{axis}</text>
      {lines.map(({name,points,band},i)=>{
        const color=colors[i%colors.length]
        return <g key={i} fill={color}>
          {band&&<polygon points={path(band)} opacity=".18"/>}
          <polyline points={path(points)} fill="none" stroke={color} strokeWidth="2"/>
          {points.length>0&&<circle cx={X(points.at(-1)![0])} cy={Y(points.at(-1)![1])} r="4"/>}
          <text x="88" y={309+i*23}>{name.slice(0,68)}</text>
        </g>
      })}
      {cursor!==undefined&&<path stroke="white" strokeDasharray="4 4" d={'M'+X(cursor)+' 29v208'}/>}
    </svg>
  </section>
}
