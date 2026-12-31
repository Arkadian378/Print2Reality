import {useEffect,useRef,useState} from 'react'
import {atTime} from '../journal/experiments'

export function usePlayback(times:number[],loop=false){
  const [index,seek]=useState(0)
  const [playing,play]=useState(false)
  const [speed,rate]=useState(1)
  const cursor=useRef(index)
  cursor.current=index
  useEffect(()=>{seek(0);play(false)},[times])
  useEffect(()=>{
    if(!playing||times.length<2)return
    let frame=0
    const start=performance.now()
    const first=times[0],last=times.at(-1)!
    const initial=cursor.current<0||cursor.current>=times.length-1?first:times[cursor.current]
    function advance(now:number){
      let t=initial+speed*(now-start)/1000
      if(loop)t=first+(t-first)%(last-first)
      seek(atTime(times,t))
      if(t>=last)play(false)
      else frame=requestAnimationFrame(advance)
    }
    frame=requestAnimationFrame(advance)
    return ()=>cancelAnimationFrame(frame)
  },[playing,times,loop,speed])
  return {index:Math.min(index,times.length-1),playing,play,speed,rate,seek:(i:number)=>{play(false);seek(i)}}
}
