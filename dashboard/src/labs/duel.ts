import {episode,mean,type Profile,type Protocol} from './protocol'
import {infer,type example} from './policies'

export type Entry=Profile|{name:string,net:typeof example}
export function duel(p:Protocol,seed:number,left:Entry,right:Entry){
  const run=(entry:Entry)=>typeof entry==='string'?episode(p,entry,seed):
    episode(p,'Manual',seed,{feedback:(x,v)=>infer(entry.net,x,v).degrees})
  const a=run(left),b=run(right)
  function metrics(r:typeof a){
    return {rms:r.rms,reward:r.score,failed:r.first>=0,
      saturation:100*r.samples.filter(s=>Math.abs(s.action)>=8).length/r.samples.length}
  }
  return {a,b,result:{seed,a:metrics(a),b:metrics(b),delta:a.rms-b.rms}}
}
export type Result=ReturnType<typeof duel>['result']
export function verdict(rows:Result[]){
  const delta=mean(rows.map(r=>r.delta))
  const wins=rows.filter(r=>r.delta<0).length
  const losses=rows.filter(r=>r.delta>0).length
  return {delta,wins,losses,ties:rows.length-wins-losses}
}
