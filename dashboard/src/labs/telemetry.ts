import {csvRows} from '../journal/csv'
import type {Point} from './analysis'

export type Frame=Point&{angle?:number,velocity?:number,latency?:number}
export type Trial={label:string,data:Frame[]}
export async function readText(file:File){
  if(file.size>16*1024*1024)throw Error('Choose a file up to 16 MiB.')
  return file.text()
}
export function telemetry(text:string,filename:string,mode:'experiment'|'twin'='experiment'):Trial{
  const [header,...rows]=csvRows(text)
  if(rows.length<2||rows.length>150000)throw Error('Expected 2–150,000 samples.')
  if(new Set(header).size!==header.length)throw Error('Repeated CSV column.')
  const required=mode==='experiment'?['time_s','position_mm','target_mm','action_raw_deg']:['time_s','position_mm','angle_deg']
  for(const key of required)if(!header.includes(key))throw Error('Missing '+key)
  const tag=(key:string)=>{
    const col=header.indexOf(key)
    const values=new Set(rows.map(r=>r[col]?.trim()||'Unknown'))
    return values.size===1?[...values][0]:'Mixed'
  }
  let previous=-Infinity
  const data=rows.map((r,i)=>{
    function number(key:string,fallback?:number){
      const col=header.indexOf(key)
      if(col<0)return fallback
      const value=r[col]?.trim()
      if(!value||!Number.isFinite(+value))throw Error('Invalid '+key+' at row '+(i+2))
      return +value
    }
    const t=number('time_s')!
    if(t<=previous)throw Error('Timestamps must increase strictly.')
    previous=t
    return {t,position:number('position_mm')!,target:number('target_mm',0)!,action:number('action_raw_deg',0)!,
      angle:number('angle_deg'),velocity:number('velocity_mm_s'),impulse:number('impulse_mm_s'),latency:number('latency_ms')}
  })
  return {label:[tag('source'),tag('controller'),filename].join(' · '),data}
}

export function histogram(data:Frame[]):[number,number][]{
  const bins=new Map<number,number>()
  for(const s of data){
    const x=Math.round(s.action)
    bins.set(x,(bins.get(x)??0)+1)
  }
  return [...bins].sort(([a],[b])=>a-b).map(([x,n])=>[x,100*n/data.length])
}

export function interpolate(data:Frame[],time:number){
  if(time<data[0].t||time>data.at(-1)!.t)return
  let i=0,end=data.length
  while(end-i>1){
    const mid=Math.floor((i+end)/2)
    if(data[mid].t<=time)i=mid
    else end=mid
  }
  const a=data[i],b=data[i+1]??a
  const ratio=(time-a.t)/(b.t-a.t||1)
  return {position:a.position+(b.position-a.position)*ratio,angle:a.angle!+(b.angle!-a.angle!)*ratio}
}

export function align(reference:Frame[],observed:Frame[],offset:number,scale:number,bias:number){
  return observed.flatMap(row=>{
    const t=row.t+offset
    const model=interpolate(reference,t)
    if(!model)return []
    const position=row.position*scale+bias
    return [{t,model,position,angle:row.angle!,latency:row.latency,
      delta:position-model.position,tilt:row.angle!-model.angle}]
  })
}
