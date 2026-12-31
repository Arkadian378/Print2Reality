import {csvRows} from '../journal/csv'
import type {Trace} from './Plot'
export const metrics={
  reward:'Reward',entropy:'Entropy',policy_loss:'Policy loss',value_loss:'Value loss',
  gpu_pct:'GPU (%)',cpu_pct:'CPU (%)',memory_mb:'Memory (MB)',cost_eur:'Cumulative cost (€)'
}
export type Metric=keyof typeof metrics
export type LogRow={
  step:number,seed:string,run:string,checkpoint:string,params:string,host:string,
  values:Partial<Record<Metric,number>>
}
export function training(text:string){
  const [header,...rows]=csvRows(text)
  if(!rows.length||rows.length>100000)throw Error('Expected 1–100,000 rows.')
  if(new Set(header).size!==header.length)throw Error('Repeated CSV column.')
  const seen=new Set<string>()
  return rows.map((row,i):LogRow=>{
    const field=(k:string)=>row[header.indexOf(k)]?.trim()??''
    const step=Number(field('step')),seed=field('seed'),run=field('run')
    if(!field('step')||!Number.isSafeInteger(step)||step<0||!seed||!run)throw Error('Check run, seed and step on row '+(i+2))
    const id=JSON.stringify([run,seed,step])
    if(seen.has(id))throw Error('Duplicate run, seed and step on row '+(i+2))
    seen.add(id)
    const values:LogRow['values']={}
    for(const k of Object.keys(metrics) as Metric[]){
      if(!field(k))continue
      const value=Number(field(k))
      if(!Number.isFinite(value))throw Error('Invalid '+k+' on row '+(i+2))
      values[k]=value
    }
    if(!Object.keys(values).length)throw Error('No metrics on row '+(i+2))
    return {step,seed,run,values,checkpoint:field('checkpoint'),params:field('params'),host:field('host')}
  }).sort((a,b)=>a.step-b.step)
}

// Two-sided 95% Student t critical values. Use conservative lower df above 30.
const t95=[0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.16,2.145,2.131,2.12,2.11,2.101,2.093,2.086,2.08,2.074,2.069,2.064,2.06,2.056,2.052,2.048,2.045,2.042]
export function curve(rows:LogRow[],key:Metric,name:string):Trace{
  const groups=new Map<number,number[]>()
  for(const {step,values} of rows){
    const value=values[key]
    if(value===undefined)continue
    if(!groups.has(step))groups.set(step,[])
    groups.get(step)!.push(value)
  }
  const points:Trace['points']=[],low:Trace['points']=[],high:Trace['points']=[]
  for(const [step,v] of groups){
    const n=v.length
    const mean=v.reduce((sum,x)=>sum+x,0)/n
    points.push([step,mean])
    if(n<2)continue
    const margin=t95[Math.min(n-1,30)]*Math.sqrt(v.reduce((sum,x)=>sum+(x-mean)**2,0)/(n*(n-1)))
    low.push([step,mean-margin]);high.push([step,mean+margin])
  }
  return {name,points,band:low.length===points.length?[...low,...high.reverse()]:undefined}
}
