import {useLayoutEffect,useRef,useState} from 'react'
import {createScene} from '../scene'
import type {Sample} from '../model'
import {Schematic} from '../views'

type Props={sample:Pick<Sample,'position'|'angle'|'target'>,heading?:number,blueprint?:boolean,front?:boolean}
export function Stage({sample,heading,blueprint,front}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const scene=useRef<ReturnType<typeof createScene>|null>(null)
  const [flat,fallback]=useState(false)
  useLayoutEffect(()=>{
    try{scene.current=createScene(canvas.current!)}
    catch{fallback(true);return}
    return ()=>{scene.current?.dispose();scene.current=null}
  },[])
  useLayoutEffect(()=>{
    const rig=scene.current
    if(!rig)return
    if(front)rig.front()
    else if(heading!==undefined)rig.orbit(heading)
    rig.show(sample)
    if(blueprint)rig.plan()
  },[sample,heading,blueprint,front])
  return <div className="labStage">{flat?<Schematic s={sample}/>:<canvas ref={canvas} aria-label="Illustrative RollLab replay"/>}</div>
}
