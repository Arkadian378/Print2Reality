import {createContext,useState,useEffect} from 'react'

export const Media=createContext(new Map<string,File>())
export function useURL(file?:File){
  const [url,set]=useState('')
  useEffect(()=>{
    if(!file){set('');return}
    const src=URL.createObjectURL(file)
    set(src)
    return ()=>URL.revokeObjectURL(src)
  },[file])
  return url
}
