import type {Frame} from './telemetry'

export function vectors(data:Frame[],index:number,grams:number){
  const current=data[index]
  function velocity(i:number){
    const row=data[i],other=data[i-1]??data[i+1]
    return row.velocity??(row.position-other.position)/(row.t-other.t)
  }
  const i=index===0?1:index
  const acceleration=(velocity(i)-velocity(i-1))/(data[i].t-data[i-1].t)
  const force=grams*acceleration/1000
  const moment=-grams*9.81*current.position*.001*Math.cos(current.angle!*Math.PI/180)
  return {velocity:velocity(index),acceleration,force,moment}
}
export function density(data:Frame[]){
  const bins=Array<number>(60).fill(0)
  for(const s of data)if(Math.abs(s.position)<=150)bins[Math.min(59,Math.floor((s.position+150)/5))]++
  return bins
}
