import {useEffect,useRef,useState} from 'react'
import {useURL} from '../journal/media'

export function Recording({file,t,playing,speed}:{file:File,t:number,playing:boolean,speed:number}){
  const video=useRef<HTMLVideoElement>(null)
  const url=useURL(file)
  const [duration,set]=useState(0)
  const [failed,fail]=useState(false)
  const valid=t>=0&&t<duration&&!failed
  useEffect(()=>{
    const v=video.current!
    if(!valid){v.pause();return}
    v.playbackRate=speed
    if(!playing||Math.abs(v.currentTime-t)>.09)v.currentTime=t
    if(!playing)v.pause()
    else if(v.paused)void v.play().catch(e=>{if(e.name!=='AbortError')fail(true)})
  },[t,playing,speed,valid])
  return <>
    <video ref={video} src={url||undefined} muted playsInline style={{visibility:valid?'visible':'hidden'}}
      onLoadedMetadata={e=>set(e.currentTarget.duration)} onError={()=>fail(true)}/>
    {!valid&&<span className="labVideoHint">{failed?'Video unavailable':duration?'Outside recording':'Reading video…'}</span>}
  </>
}
