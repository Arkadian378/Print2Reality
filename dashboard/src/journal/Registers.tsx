import {useEffect,useState} from 'react'
import {Coins,Printer} from 'lucide-react'
import {Table} from './Reader'
import {records,spent,numeric,type Register,type RecordRow} from './records'
import type {Library} from './library'

export function Bars({items,unit}:{items:{label:string,value:number}[],unit:string}){
  const peak=Math.max(1,...items.map(i=>Math.abs(i.value)))
  const [index,focus]=useState(0)
  const item=items[index]??items[0]
  if(!item)return null
  return <div className="jBars">
    <div>{items.map(({label,value},i)=><button key={i} title={label+' · '+value+' '+unit} aria-pressed={i===index}
      onFocus={()=>focus(i)} onClick={()=>focus(i)} onMouseEnter={()=>focus(i)}>
      <span style={{height:Math.max(1,Math.abs(value)/peak*100)+'%'}}/>
    </button>)}</div>
    <p>{item.label}　<output>{item.value} {unit}</output></p>
  </div>
}

export function Registers({book,project,view}:{book:Library,project:string,view:Register}){
  const [rows,set]=useState<RecordRow[]>([])
  const [error,fail]=useState(false)
  useEffect(()=>{
    let active=true
    set([]);fail(false)
    records(book.files,book.ledgers,project).then(data=>{if(active)set(data[view])},()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[book,project,view])
  const cost=view==='Costs'
  const columns=[...new Set(rows.flatMap(r=>Object.keys(r)))]
  const items=rows.map(r=>({
    label:[r.date,cost?r.component:r.part,cost?'':r.revision].filter(Boolean).join(' · '),
    value:cost?spent(r):numeric(r.mass_g)
  })).filter(d=>Number.isFinite(d.value))
  const total=items.reduce((sum,d)=>sum+d.value,0)
  const unit=cost?'EUR':'g'
  return <section className="panel jRegister">
    <h2>{cost?<Coins/>:<Printer/>}{cost?'Recorded expenditure':'Print history'}</h2>
    <p>{cost?'Parts, shipping and compute. Estimates are kept separate.':'Material use across all recorded attempts, including failed prints.'}</p>
    {error?<p role="alert">Could not read the register. Refresh the notebook.</p>:rows.length?<div>
      <div className="jGrid"><div><div className="jCode">{rows.length} records</div>
        {!!items.length&&<h2>{total.toFixed(2)} {unit}</h2>}
        {items.length!==rows.length&&<p>{rows.length-items.length} incomplete rows excluded from totals.</p>}</div>
        <Bars items={items} unit={unit}/></div>
      <Table rows={[columns,...rows.map(r=>columns.map(c=>r[c]??''))]}/>
    </div>:<p>{cost?'No expenses recorded.':'No print attempts recorded.'}</p>}
  </section>
}
