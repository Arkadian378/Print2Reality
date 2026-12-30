import {useLayoutEffect,useRef,useState} from 'react'
import {Orbit,ScanLine} from 'lucide-react'
import {createScene} from '../scene'
import {preview} from '../model'
import {Schematic} from '../views'

export function Plate(){
  const canvas=useRef<HTMLCanvasElement>(null)
  const drawing=useRef<HTMLCanvasElement>(null)
  const visiblePlan=useRef(false)
  const [pose]=useState(()=>preview().samples.at(-1)!)
  const [flat,setFlat]=useState(false)
  const [plan,setPlan]=useState(false)
  useLayoutEffect(()=>{
    const target=canvas.current!, sheet=drawing.current!
    let scene:ReturnType<typeof createScene>
    try{scene=createScene(target)}
    catch{setFlat(true);return}
    let frame=0
    const sketch=()=>{
      frame=0
      sheet.width=target.width
      sheet.height=target.height
      sheet.getContext('2d')?.drawImage(scene.plan(),0,0)
      scene.draw()
    }
    function update(){
      if(!frame)frame=requestAnimationFrame(sketch)
    }
    function drag(event:PointerEvent){
      if(visiblePlan.current&&(event.buttons||event.pointerType==='touch'))update()
    }
    scene.show(pose)
    const observer=new ResizeObserver(sketch)
    observer.observe(target)
    target.addEventListener('pointermove',drag)
    target.addEventListener('pointerup',update)
    target.addEventListener('wheel',update)
    return ()=>{
      cancelAnimationFrame(frame)
      target.removeEventListener('pointermove',drag)
      target.removeEventListener('pointerup',update)
      target.removeEventListener('wheel',update)
      observer.disconnect()
      scene.dispose()
    }
  },[pose])
  return <div className="jPlate" data-plan={plan}>
    {flat?<Schematic s={pose}/>:<>
      <canvas ref={canvas} aria-label="Illustrative model. Drag to orbit."/>
      <canvas aria-hidden="true" ref={drawing}/>
      <button aria-pressed={plan} onClick={()=>{visiblePlan.current=!plan;setPlan(!plan)}}>{plan?<Orbit/>:<ScanLine/>}{plan?'Model':'Blueprint'}</button>
    </>}
    <small>FIG. 01　/　{flat?'ELEVATION':plan?'LINE STUDY':'3D PREVIEW'}</small>
  </div>
}
