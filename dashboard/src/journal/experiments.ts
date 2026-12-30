import {csvRows} from './csv'

export type Experiment={
  id:string,project:string,source?:string,controller?:string,seed?:number,
  metrics?:Record<string,number>,video?:string,telemetry?:string,runId?:number,
  videoOffsetSeconds?:number
}
export type Study={record:Experiment,path:string}

export async function experiments(files:Map<string,File>,folders:string[]){
  const studies:Study[]=[]
  for(const [path,file] of files){
    if(!path.endsWith('.json')||!folders.some(f=>path.startsWith(f+'/')))continue
    const record:Experiment=JSON.parse(await file.text())
    if(record?.id&&record.project)studies.push({record,path})
  }
  return studies
}

export function samples(text:string){
  const [header,...rows]=csvRows(text)
  const columns=header?.map((key,i)=>({key,values:rows.map(r=>r[i]?.trim()?Number(r[i]):NaN)}))
    .filter(c=>c.values.length&&c.values.every(Number.isFinite))??[]
  const time=columns.find(c=>['time_s','t_s','t'].includes(c.key))
  if(time?.values.some((v,i)=>i>0&&v<time.values[i-1]))return {time:undefined,signals:columns}
  return {time,signals:columns.filter(c=>c!==time)}
}
export function atTime(times:number[],seconds:number){
  let lo=0,hi=times.length
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2)
    if(times[mid]<=seconds)lo=mid+1
    else hi=mid
  }
  return Math.max(0,lo-1)
}
