import {useState,type ReactNode} from 'react'
import {saveFile} from './Plot'
import {readText} from './telemetry'

export function Tabs<T extends string>({items,active,select}:{items:readonly T[],active:T,select:(value:T)=>void}){
  return <div className="labActions">{items.map(t=><button key={t} aria-pressed={t===active} onClick={()=>select(t)}>{t}</button>)}</div>
}
export function Range({name,value,min=0,max,step=1,set}:{name:string,value:number,min?:number,max:number,step?:number,set:(n:number)=>void}){
  return <label>{name}<output>{Number(value.toFixed(5))}</output>
    <input aria-label={name} type="range" {...{min,max,step,value}} onChange={e=>set(+e.target.value)}/></label>
}
export function Import({label,accept='.csv',parse}:{label:string,accept?:string,parse:(data:string,name:string)=>void}){
  const [error,warn]=useState('')
  const [busy,wait]=useState(false)
  return <div><label>{label}<input type="file" accept={accept} disabled={busy} onChange={async e=>{
    const f=e.target.files?.[0]
    e.target.value=''
    if(!f)return
    wait(true)
    try{parse(await readText(f),f.name);warn('')}
    catch(e){warn(e instanceof Error?e.message:'Could not open this file.')}
    finally{wait(false)}
  }}/></label>{error&&<small role="alert">{error}</small>}</div>
}
export function exportJSON(name:string,value:unknown){saveFile(name+'.json',JSON.stringify(value,null,2),'application/json')}
export function DataTable({columns,rows}:{columns:string[],rows:ReactNode[][]}){
  return <div className="dataScroll"><table><thead><tr>{columns.map(k=><th key={k}>{k}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
}
export function useLocal<T>(key:string,initial:T){
  const [error,warn]=useState('')
  const [value,set]=useState<T>(()=>{
    try{return JSON.parse(localStorage.getItem('p2r.'+key)??'null')??initial}catch{return initial}
  })
  function update(next:T){
    set(next)
    try{localStorage.setItem('p2r.'+key,JSON.stringify(next));warn('')}
    catch{warn('Browser storage unavailable. Export before leaving.')}
  }
  return [value,update,error] as const
}
