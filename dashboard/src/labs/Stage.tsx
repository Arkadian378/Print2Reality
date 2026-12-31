import {useLayoutEffect,useRef,useState} from 'react'
import {createScene} from '../scene'
import type {Sample} from '../model'
import {Schematic} from '../views'

type Analysis=ReturnType<ReturnType<typeof createScene>['analysis']>
type Props={capture?:(canvas:HTMLCanvasElement)=>void,overlay?:Parameters<Analysis['update']>[0],sample:Pick<Sample,'position'|'angle'|'target'>,heading?:number,blueprint?:boolean,front?:boolean}
export function Stage({sample,capture,overlay,heading,blueprint,front}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const analysis=useRef<Analysis|null>(null)
  const scene=useRef<ReturnType<typeof createScene>|null>(null)
  const [flat,fallback]=useState(false)
  const latest=useRef({sample,heading,front,blueprint,overlay})
  latest.current={sample,heading,front,blueprint,overlay}
  useLayoutEffect(()=>{
    try{scene.current=createScene(canvas.current!)}
    catch{fallback(true);return}
    // The base renderer redraws a normal view on resize. Restore the selected shot when paused.
    const observer=new ResizeObserver(()=>{
      const rig=scene.current
      if(!rig)return
      const pose=latest.current
      if(pose.front)rig.front()
      else if(pose.heading!==undefined)rig.orbit(pose.heading)
      rig.show(pose.sample)
      if(pose.overlay)analysis.current?.update(pose.overlay)
      if(pose.blueprint)rig.plan()
    })
    observer.observe(canvas.current!)
    return ()=>{
      observer.disconnect()
      analysis.current?.dispose();analysis.current=null
      scene.current?.dispose();scene.current=null
    }
  },[])
  useLayoutEffect(()=>{
    const rig=scene.current
    if(!rig)return
    if(front)rig.front()
    else if(heading!==undefined)rig.orbit(heading)
    rig.show(sample)
    if(overlay){
      analysis.current??=rig.analysis()
      analysis.current.update(overlay)
    }
    if(blueprint)rig.plan()
    if(canvas.current)capture?.(canvas.current)
  },[sample,heading,blueprint,front,overlay,capture])
  return <div className="labStage">{flat?<><Schematic s={sample}/>{overlay?.ghost&&<div style={{opacity:.45,filter:'hue-rotate(160deg)'}}><Schematic s={{...overlay.ghost,target:0}}/></div>}</>:<canvas ref={canvas} aria-label="Illustrative RollLab replay"/>}</div>
}
