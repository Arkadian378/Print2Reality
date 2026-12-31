import type {Frame} from './telemetry'

export function vectors(data:Frame[],index:number,grams:number){
  const current=data[index]
  // Local quadratic through three timestamps, one-sided at both endpoints.
  const start=Math.max(0,Math.min(index-1,data.length-3))
  const a=data[start],b=data[start+1],c=data[start+2]
  function derivative(x:number,y:number,z?:number){
    const slope=(y-x)/(b.t-a.t)
    if(z===undefined)return {first:slope}
    const curvature=((z-y)/(c.t-b.t)-slope)/(c.t-a.t)
    return {first:slope+curvature*((current.t-a.t)+(current.t-b.t)),second:2*curvature}
  }
  const position=derivative(a.position,b.position,c?.position)
  const velocity=current.velocity??position.first
  const acceleration=a.velocity!==undefined&&b.velocity!==undefined
    ?derivative(a.velocity,b.velocity,c?.velocity).first:position.second
  const force=acceleration===undefined?undefined:grams*acceleration/1000
  const moment=-grams*9.81*current.position*.001*Math.cos(current.angle!*Math.PI/180)
  return {velocity,acceleration,force,moment}
}
export function density(data:Frame[]){
  const bins=Array<number>(60).fill(0)
  for(const s of data)if(Math.abs(s.position)<=150)bins[Math.min(59,Math.floor((s.position+150)/5))]++
  return bins
}
