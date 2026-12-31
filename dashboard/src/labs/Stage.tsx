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
  useLayoutEffect(()=>{
    try{scene.current=createScene(canvas.current!)}
    catch{fallback(true);return}
    return ()=>{
      analysis.current?.dispose();analysis.current=null
      scene.current?.dispose();scene.current=null
    }
  },[])
  useLayoutEffect(()=>{
    const rig=scene.current
    if(!rig)return
    rig.present(()=>{
      if(front)rig.front()
      else if(heading!==undefined)rig.orbit(heading)
      rig.show(sample)
      if(overlay){
        analysis.current??=rig.analysis()
        analysis.current.update(overlay)
      }else if(analysis.current){
        analysis.current.dispose()
        analysis.current=null
      }
    },blueprint)
    if(canvas.current)capture?.(canvas.current)
  },[sample,heading,blueprint,front,overlay,capture])
  return <div className="labStage">{flat?<><Schematic s={sample}/>{overlay?.ghost&&<div style={{position:'absolute',inset:0,opacity:.45,filter:'hue-rotate(160deg)'}}><Schematic s={{...overlay.ghost,target:sample.target}}/></div>}</>:<canvas ref={canvas} aria-label="Illustrative RollLab replay"/>}</div>
}
