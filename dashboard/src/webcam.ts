import {useCallback, useEffect, useRef, useState} from 'react'

type State = 'off' | 'requesting' | 'live'

function message(error:unknown){
  switch((error as DOMException)?.name){
    case 'NotAllowedError': return 'Camera blocked. Allow camera access in site settings and retry.'
    case 'NotFoundError': return 'No camera found. Connect a webcam and retry.'
    case 'NotReadableError': return 'Camera busy. Close other camera apps and retry.'
    case 'OverconstrainedError': return 'Selected camera unavailable. Try the default camera.'
    default: return 'Camera unavailable. Check your device and retry.'
  }
}

export function useWebcam(){
  const video=useRef<HTMLVideoElement>(null)
  const stream=useRef<MediaStream|null>(null)
  const generation=useRef(0)
  const [state,setState]=useState<State>('off')
  const [error,setError]=useState('')
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([])
  const [device,setDevice]=useState('')
  const release=useCallback(()=>{
    // A user can close the workbench while a permission prompt is pending.
    generation.current++
    stream.current?.getTracks().forEach(track=>track.stop())
    stream.current=null
    if(video.current)video.current.srcObject=null
  },[])
  const stop=useCallback((reason='')=>{
    release()
    setState('off')
    setError(reason)
    setDevices([])
    setDevice('')
  },[release])

  useEffect(()=>{
    function hide(){if(document.hidden)stop()}
    const exit=()=>stop()
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('pagehide',exit)
    return ()=>{
      document.removeEventListener('visibilitychange',hide)
      window.removeEventListener('pagehide',exit)
      release()
    }
  },[release,stop])

  async function connect(deviceId?:string){
    const player=video.current
    if(!player||!navigator.mediaDevices?.getUserMedia){
      stop('Open the dashboard on localhost or HTTPS in a browser with camera support.')
      return
    }
    stop()
    const ticket=generation.current
    setState('requesting')
    try{
      const input=await navigator.mediaDevices.getUserMedia({
        audio:false,
        video:{width:{ideal:1280},height:{ideal:720},...(deviceId?{deviceId:{exact:deviceId}}:{})}
      })
      if(ticket!==generation.current){
        input.getTracks().forEach(t=>t.stop())
        return
      }
      stream.current=input
      const track=input.getVideoTracks()[0]
      track.onended=()=>{
        if(ticket===generation.current)stop('Camera disconnected. Reconnect it to resume.')
      }
      player.srcObject=input
      await player.play()
      if(ticket!==generation.current)return
      setDevice(track.getSettings().deviceId??'')
      setState('live')
      const list=await navigator.mediaDevices.enumerateDevices().catch(()=>[])
      if(ticket===generation.current)setDevices(list.filter(d=>d.kind==='videoinput'))
    }catch(error){
      if(ticket===generation.current)stop(message(error))
    }
  }
  return {video,state,error,devices,device,connect,stop}
}
