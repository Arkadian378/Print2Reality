import {episode,mean,type Protocol} from './protocol'

export const parameters={
  massRatio:[.6,.8,1,1.2,1.4],
  drag:[.16,.24,.32,.4,.48],
  delay:[0,2,4,6,8]
}
export const gains={
  kp:[.06,.1,.14,.18,.22],
  ki:[0,.01,.015,.02,.03],
  kd:[.02,.036,.052,.068,.084]
}
export type Parameter=keyof typeof parameters
export type Gain=keyof typeof gains
export function candidates(parameter:Parameter,gain:Gain){
  return parameters[parameter].flatMap(value=>gains[gain].map(setting=>({parameter,value,gain,setting})))
}
type Design=ReturnType<typeof candidates>[number]
export function previewDesign(p:Protocol,seed:number,d:Design){
  return episode({...p,gains:{...p.gains,[d.gain]:d.setting}},'PID',seed,{parameters:{[d.parameter]:d.value}})
}
export function assess(p:Protocol,d:Design){
  const trials=Array.from({length:p.count},(_,i)=>{
    const {samples,rms,first}=previewDesign(p,p.seed+i,d)
    return {rms,failed:first>=0,effort:mean(samples.map(s=>Math.abs(s.angle)))}
  })
  return {...d,rms:mean(trials.map(t=>t.rms)),failed:trials.filter(t=>t.failed).length,
    effort:mean(trials.map(t=>t.effort))}
}
type Assessment=ReturnType<typeof assess>
export function rank(rows:Assessment[],objective:'rms'|'failed'|'effort'){
  return rows.map((row,index)=>({...row,index}))
    .sort((a,b)=>a[objective]-b[objective]||a.rms-b.rms||a.failed-b.failed||a.effort-b.effort)
}
