import {useEffect,useRef,useState} from 'react'
import {Volume2,VolumeX} from 'lucide-react'

// Short, gesture-enabled interface transients. No microphone or system volume changes.
export function Sound(){
  const [enabled,set]=useState(false)
  const [error,warn]=useState(false)
  const audio=useRef<AudioContext|null>(null)
  useEffect(()=>{
    if(!enabled)return
    const context=audio.current!
    function pulse(frequency:number,seconds:number){
      if(document.hidden||context.state!=='running')return
      const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain()
      osc.type='sine'
      osc.frequency.setValueAtTime(frequency,t)
      osc.frequency.exponentialRampToValueAtTime(frequency*.42,t+seconds)
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(.035,t+.002)
      gain.gain.exponentialRampToValueAtTime(.0001,t+seconds)
      osc.connect(gain);gain.connect(context.destination)
      osc.start(t);osc.stop(t+seconds)
    }
    function click(e:MouseEvent){
      if((e.target as Element).closest('.lab button'))pulse(680,.046)
    }
    const cut=()=>pulse(310,.15)
    const event=()=>pulse(1050,.075)
    document.addEventListener('click',click)
    window.addEventListener('rolllab-cut',cut)
    window.addEventListener('rolllab-impulse',event)
    pulse(490,.08)
    return ()=>{
      document.removeEventListener('click',click)
      window.removeEventListener('rolllab-cut',cut)
      window.removeEventListener('rolllab-impulse',event)
      void context.close()
      audio.current=null
    }
  },[enabled])
  return <button aria-pressed={enabled} onClick={()=>{
    if(enabled){set(false);return}
    try{
      audio.current=new AudioContext()
      void audio.current.resume().catch(()=>{warn(true);set(false)})
      set(true)
    }catch{warn(true)}
  }}>{enabled?<Volume2/>:<VolumeX/>}{error?'Audio unavailable':enabled?'Sound on':'Sound off'}</button>
}
