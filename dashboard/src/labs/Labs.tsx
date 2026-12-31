import type {Settings} from '../model'
import {Control} from './Control'

const sections=['Control Lab'] as const
export function Labs({apply,route}:{apply:(s:Settings,at:number,kick:number)=>void,route:string}){
  const tab=sections.find(t=>t.toLowerCase().replaceAll(' ','-')===route)??sections[0]
  return <main className="wrap lab">
    <div className="labTabs">{sections.map(t=><button key={t} aria-pressed={tab===t}
      onClick={()=>{location.hash='labs/'+t.toLowerCase().replaceAll(' ','-')}}>{t}</button>)}</div>
    {tab==='Control Lab'&&<Control apply={apply}/>}
  </main>
}
