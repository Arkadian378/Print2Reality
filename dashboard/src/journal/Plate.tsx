import {useLayoutEffect,useRef,useState} from 'react'
import {Orbit,ScanLine} from 'lucide-react'
import {createScene} from '../scene'
import {preview} from '../model'
import {Schematic} from '../views'

export function Plate(){
  const canvas=useRef<HTMLCanvasElement>(null)
  const drawing=useRef<HTMLCanvasElement>(null)
  const [pose]=useState(()=>preview().samples.at(-1)!)
  const [flat,setFlat]=useState(false)
  const [plan,setPlan]=useState(false)
  useLayoutEffect(()=>{
    const target=canvas.current!, sheet=drawing.current!
    let scene:ReturnType<typeof createScene>
    try{scene=createScene(target)}
    catch{setFlat(true);return}
    const sketch=()=>{
      sheet.width=target.width
      sheet.height=target.height
      sheet.getContext('2d')?.drawImage(scene.plan(),0,0)
      scene.draw()
    }
    scene.show(pose)
    const observer=new ResizeObserver(sketch)
    observer.observe(target)
    target.addEventListener('pointerup',sketch)
    target.addEventListener('wheel',sketch)
    return ()=>{
      target.removeEventListener('pointerup',sketch)
      target.removeEventListener('wheel',sketch)
      observer.disconnect()
      scene.dispose()
    }
  },[pose])
  return <div className="jPlate" data-plan={plan}>
    {flat?<Schematic s={pose}/>:<>
      <canvas ref={canvas} aria-label="Illustrative model. Drag to orbit."/>
      <canvas aria-hidden="true" ref={drawing}/>
      <button aria-pressed={plan} onClick={()=>setPlan(!plan)}>{plan?<Orbit/>:<ScanLine/>}{plan?'Model':'Blueprint'}</button>
    </>}
    <small>FIG. 01　/　{flat?'ELEVATION':plan?'LINE STUDY':'3D PREVIEW'}</small>
  </div>
}
