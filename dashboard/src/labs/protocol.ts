import {Demo,defaultGains,hz,limit,type Sample,type Settings,type Variation,type Gains} from '../model'
import {rmse} from './analysis'

export const profiles=['PID','PPO','SAC'] as const
export const protocol={
  seed:42,count:12,threshold:110,
  events:[{tick:0,target:0,impulse:0},{tick:150,target:80,impulse:0},{tick:300,target:-60,impulse:190},{tick:450,target:0,impulse:-180}],
  weights:{tracking:1,tilt:.2,motion:.05},
  spread:{drag:.08,massRatio:.1,delay:2,noise:2,start:20},
  gains:{...defaultGains}
}
export type Protocol=typeof protocol
export const dimensions={
  drag:[.32,.01,'Drag (s⁻¹)'],massRatio:[.8,.01,'Relative mass'],delay:[20,1,'Delay (ticks)'],
  noise:[30,.5,'Position noise (mm)'],start:[90,1,'Initial position (mm)']
} as const
export type Axis=keyof typeof dimensions
export const axes=Object.keys(dimensions) as Axis[]
export function validate(p:Protocol){
  function within(n:number,lo:number,hi:number,integer=false){
    if(!Number.isFinite(n)||n<lo||n>hi||(integer&&!Number.isInteger(n)))throw Error('Value outside protocol limits.')
  }
  within(p.seed,0,2147483647,true);within(p.count,1,100,true);within(p.threshold,1,300)
  for(const key of axes)within(p.spread[key],0,dimensions[key][0],key==='delay')
  for(const k of ['tracking','tilt','motion'] as const)within(p.weights[k],0,5)
  for(const k of ['kp','ki','kd'] as const)within(p.gains[k],0,1)
  if(!Array.isArray(p.events)||!p.events.length||p.events.length>60||p.events[0].tick!==0)throw Error('Start with an event at 0 s.')
  let previous=-1
  for(const e of p.events){
    within(e.tick,previous+1,599,true);within(e.target,-120,120);within(e.impulse,-500,500)
    previous=e.tick
  }
  return p
}
export function random(seed:number){
  // Mix adjacent seed numbers before the first parameter draw.
  let x=seed>>>0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  x^=x>>>16
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
export function reward(s:Sample,w:Protocol['weights']){
  const tracking=w.tracking*(1-Math.abs(s.position-s.target)/(2*limit))
  const tilt=-w.tilt*Math.abs(s.angle)/8
  const motion=-w.motion*Math.abs(s.velocity)/500
  return {tracking,tilt,motion,total:tracking+tilt+motion}
}
export type Profile=typeof profiles[number]
export type Change=Pick<Variation,'drag'|'massRatio'>&{after:number,controller:Profile,gains:Gains,impulse:number}
export function branch(history:Change[],edit:Change){
  if(!Number.isInteger(edit.after)||edit.after<0||edit.after>=12*hz-1||
    ![edit.massRatio,edit.drag,edit.impulse,edit.gains.kp,edit.gains.ki,edit.gains.kd].every(Number.isFinite)||
    !profiles.includes(edit.controller)||!(edit.massRatio>=.2&&edit.massRatio<=1.8)||
    !(edit.drag>=0&&edit.drag<=.64)||!(Math.abs(edit.impulse)<=500)||
    ![edit.gains.kp,edit.gains.ki,edit.gains.kd].every(v=>v>=0&&v<=1))throw Error('Invalid branch settings.')
  return [...history.filter(change=>change.after<edit.after),edit]
}
export function episode(p:Protocol,controller:Profile|'Manual',seed:number,options:{
  feedback?:(x:number,v:number)=>number
  changes?:Change[],parameters?:Partial<Pick<Variation,'drag'|'massRatio'|'delay'>>
}={}){
  const next=random(seed),jitter=(max:number)=>max*(2*next()-1)
  const {spread}=p
  const variation={drag:.32+jitter(spread.drag),massRatio:1+jitter(spread.massRatio),
    delay:Math.floor(next()*(spread.delay+1)),start:-48+jitter(spread.start),...options.parameters}
  let source=new Demo(variation),cursor=0
  const settings:Settings={task:'Hold position',controller,manual:0,target:0,gains:p.gains}
  let index=0,score=0,first=-1,outside=0
  const samples=Array.from({length:12*hz},(_,i)=>{
    const event=p.events[index]?.tick===i?p.events[index++]:undefined
    if(event)settings.target=event.target
    const edit=options.changes?.[cursor]
    const split=edit&&edit.after===i-1
    if(split){
      source=source.fork({drag:edit.drag,massRatio:edit.massRatio})
      settings.controller=edit.controller
      settings.gains=edit.gains
      cursor++
    }
    const sample=source.step(settings,(event?.impulse??0)+(split?edit.impulse:0),jitter(spread.noise),options.feedback)
    const value=reward(sample,p.weights).total
    score+=value
    outside=Math.abs(sample.position-sample.target)>=p.threshold?outside+1:0
    if(first<0&&(outside>=15||Math.abs(sample.position)>=limit))first=i
    return {...sample,reward:value}
  })
  return {controller,seed,variation,first,score:score/samples.length,rms:rmse(samples.map(s=>s.target-s.position))!,samples}
}
export const mean=(values:number[])=>values.reduce((sum,n)=>sum+n,0)/values.length
export function benchmark(p:Protocol){
  validate(p)
  return profiles.map(controller=>{
    const trials=Array.from({length:p.count},(_,i)=>{
      const {rms,score,first,seed,variation}=episode(p,controller,p.seed+i)
      return {seed,rms,score,first,variation}
    })
    const rms=mean(trials.map(t=>t.rms))
    const sd=trials.length>1?Math.sqrt(trials.reduce((sum,t)=>sum+(t.rms-rms)**2,0)/(trials.length-1)):undefined
    return {controller,rms,sd,score:mean(trials.map(t=>t.score)),failed:trials.filter(t=>t.first>=0).length,trials}
  }).sort((a,b)=>a.rms-b.rms)
}
export function sensitivity(p:Protocol,axis:Axis){
  const max=dimensions[axis][0]
  return Array.from({length:5},(_,i)=>{
    const value=max*i/4
    const scenario={...p,spread:{...p.spread,[axis]:value}}
    return [value,mean(Array.from({length:p.count},(_,j)=>episode(scenario,'PID',p.seed+j).rms))] as [number,number]
  })
}
