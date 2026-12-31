import {useEffect,useState} from 'react'

// Give navigation, cancellation and progress updates time between seeded trials.
export function useBatch<T>(count:number,trial:(i:number)=>T){
  const [active,start]=useState(false)
  const [batch,save]=useState<{trial:typeof trial,rows:T[]}>(()=>({trial,rows:[]}))
  useEffect(()=>{
    if(!active)return
    const rows:T[]=[]
    function step(){
      const until=performance.now()+10
      do{rows.push(trial(rows.length))}while(rows.length<count&&performance.now()<until)
      save({trial,rows:rows.slice()})
      if(rows.length<count)frame=requestAnimationFrame(step)
      else start(false)
    }
    let frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[active,count,trial])
  const rows=batch.trial===trial?batch.rows:[]
  return {active,rows,done:rows.length===count&&!active,toggle:()=>{
    if(!active)save({trial,rows:[]})
    start(!active)
  }}
}
