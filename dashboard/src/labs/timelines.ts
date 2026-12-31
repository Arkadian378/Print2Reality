import {branch,validate,type Change,type Protocol} from './protocol'

export type Timeline={parent:number,changes:Change[]}
export const root:Timeline={parent:0,changes:[]}
export function restoreTimelines(text:string){
  const {model,protocol,seed,paths}=JSON.parse(text) as {model:string,protocol:Protocol,seed:number,paths:Timeline[]}
  const p=validate(protocol)
  if(model!=='rolllab-demo-v2'||!Number.isInteger(seed)||seed<p.seed||seed>=p.seed+p.count||
    !Array.isArray(paths)||!paths.length||paths.length>13||paths[0].parent!==0||
    !Array.isArray(paths[0].changes)||paths[0].changes.length)throw Error('Invalid timeline file.')
  const restored=[root]
  for(let i=1;i<paths.length;i++){
    const {parent,changes}=paths[i]
    if(!Number.isInteger(parent)||parent<0||parent>=i||!Array.isArray(changes)||!changes.length||changes.length>i)
      throw Error('Invalid parent or change count.')
    const normalized=changes.map(({after,controller,massRatio,drag,impulse,gains:{kp,ki,kd}})=>
      ({after,controller,massRatio,drag,impulse,gains:{kp,ki,kd}}))
    const expected=branch(restored[parent].changes,normalized.at(-1)!)
    if(JSON.stringify(expected)!==JSON.stringify(normalized))throw Error('Branch differs from its parent before the freeze.')
    restored.push({parent,changes:expected})
  }
  return {protocol:p,seed,paths:restored}
}
