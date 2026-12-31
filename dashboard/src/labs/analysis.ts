export type Point={t:number,position:number,target:number,action:number,impulse?:number}
export function rmse(errors:number[]){
  return errors.length?Math.sqrt(errors.reduce((sum,e)=>sum+e*e,0)/errors.length):undefined
}

// Measure only the most recent uninterrupted hold. A moving target has no settling time.
export function response(data:Point[]){
  const rms=rmse(data.map(s=>s.target-s.position))
  const last=data.at(-1)
  if(!last)return {rms}
  let start=data.length-1
  while(start>0&&!data[start].impulse&&data[start-1].target===last.target)start--
  const first=data[start]
  if(last.t-first.t<.5)return {rms}
  const jump=last.target-first.position
  let outside=start-1,peak=0
  for(let i=start;i<data.length;i++){
    const error=data[i].position-last.target
    if(Math.abs(error)>2)outside=i
    peak=Math.max(peak,error*Math.sign(jump))
  }
  const inside=data[outside+1]
  return {rms,overshoot:Math.abs(jump)>2?peak:undefined,
    settling:inside&&last.t-inside.t>=.5?inside.t-first.t:undefined}
}

// Preserve extrema in acquisition order, including spikes between display pixels.
export function envelope(points:[number,number][],buckets=800){
  if(points.length<=2*buckets+2)return points
  const result=[points[0]]
  const stride=Math.ceil((points.length-2)/buckets)
  for(let i=1;i<points.length-1;i+=stride){
    let lo=i,hi=i
    for(let j=i+1;j<Math.min(points.length-1,i+stride);j++){
      if(points[j][1]<points[lo][1])lo=j
      if(points[j][1]>points[hi][1])hi=j
    }
    result.push(points[Math.min(lo,hi)])
    if(lo!==hi)result.push(points[Math.max(lo,hi)])
  }
  result.push(points.at(-1)!)
  return result
}
