import {csvRows} from '../journal/csv'

export const example=[
  {weights:[[-2,-1.2],[-1.7,-2.8],[1.3,1],[.6,2]],bias:[0,0,0,0]},
  {weights:[[.9,.7,-.8,-.4]],bias:[0]}
]
export function network(data:typeof example){
  if(!Array.isArray(data)||!data.length||data.length>6)throw Error('Use 1–6 dense layers.')
  const bounded=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=1e12
  let size=2
  for(const layer of data){
    const {weights,bias}=layer
    if(!Array.isArray(weights)||!Array.isArray(bias)||!weights.length||weights.length>32||
      weights.length!==bias.length||!bias.every(bounded)||
      weights.some(row=>!Array.isArray(row)||row.length!==size||!row.every(bounded)))throw Error('Check layer dimensions and finite weights and biases up to ±1e12.')
    size=bias.length
  }
  if(size!==1)throw Error('Expected one output.')
  return data
}
export function infer(net:typeof example,x:number,v:number){
  const values=[[x/150,v/500]]
  for(const layer of net){
    const prev=values.at(-1)!
    values.push(layer.weights.map((row,i)=>Math.tanh(row.reduce((n,w,j)=>n+w*prev[j],layer.bias[i]))))
  }
  return {values,degrees:values.at(-1)![0]*8}
}
export function agents(text:string){
  const [header,...rows]=csvRows(text)
  if(!rows.length||rows.length>50000)throw Error('Expected 1–50,000 agent records.')
  const seen=new Set<string>()
  return rows.map((r,i)=>{
    const get=(k:string)=>r[header.indexOf(k)]?.trim()??''
    const t=get('time_s'),agent=get('agent'),reward=get('reward')
    const key=JSON.stringify([+t,agent])
    if(!agent||!get('observation')||!get('action')||!t||!reward||!Number.isFinite(+t)||!Number.isFinite(+reward)||seen.has(key))throw Error('Invalid or duplicate agent at row '+(i+2))
    seen.add(key)
    return {t:+t,agent,observation:get('observation'),action:get('action'),reward:+reward,to:get('to'),message:get('message')}
  }).sort((a,b)=>a.t-b.t)
}
