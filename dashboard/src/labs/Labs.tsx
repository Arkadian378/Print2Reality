import {useLayoutEffect,useRef} from 'react'
import {Sound} from './Sound'
import {Gallery} from './Gallery'
import {MotionLab} from './MotionLab'
import {Workshop} from './Workshop'
import {Instruments} from './Instruments'
import {PolicyLab} from './PolicyLab'
import {ResearchStudio} from './ResearchStudio'
import {Showcase} from './Showcase'
import {DigitalTwin} from './DigitalTwin'
import {Engineering} from './Engineering'
import {Vision} from './Vision'
import {Training} from './TrainingCenter'
import type {Summary} from '../archive'
import type {Library} from '../journal/library'
import {Experiments} from './Experiments'
import type {Settings} from '../model'
import {Control} from './Control'

import {sections,slug} from './sections'
export function Labs({apply,route,runs,book,open}:{open:(id:string)=>void,runs:Summary[],book:Library,apply:(s:Settings,at:number,kick:number)=>void,route:string}){
  const tab=(sections.find(([t])=>slug(t)===route)??sections[0])[0]
  const strip=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const list=strip.current
    const active=list?.querySelector<HTMLElement>('button[aria-pressed=true]')
    if(list&&active&&list.scrollWidth>list.clientWidth){
      list.scrollLeft+=active.getBoundingClientRect().left-list.getBoundingClientRect().left-(list.clientWidth-active.offsetWidth)/2
    }
  },[tab])
  return <main className="wrap lab">
    <div ref={strip} className="labTabs">{sections.map(([t])=><button key={t} aria-pressed={tab===t}
      onClick={()=>{location.hash='labs/'+slug(t)}}>{t}</button>)}<Sound/></div>
    {tab==='Control Lab'&&<Control apply={apply}/>}
    {tab==='Experiments'&&<Experiments runs={runs} book={book}/>}
    {tab==='Training Center'&&<Training book={book}/>}
    {tab==='Vision Lab'&&<Vision/>}
    {tab==='Engineering Lab'&&<Engineering book={book}/>}
    {tab==='Digital Twin'&&<DigitalTwin/>}
    {tab==='Showcase'&&<Showcase runs={runs}/>}
    {tab==='Research Studio'&&<ResearchStudio/>}
    {tab==='Policy Lab'&&<PolicyLab/>}
    {tab==='Instruments'&&<Instruments book={book}/>}
    {tab==='Workshop'&&<Workshop book={book}/>}
    {tab==='Motion Lab'&&<MotionLab/>}
    {tab==='Virtual Laboratory'&&<Gallery book={book} open={open}/>}
  </main>
}
