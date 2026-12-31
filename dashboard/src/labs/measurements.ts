import {csvRows} from '../journal/csv'
import {rmse} from './analysis'
import type {Frame} from './telemetry'

export function identify(data:Frame[]){
  const rows=data.slice(1).flatMap((b,i)=>{
    const a=data[i]
    if(a.velocity===undefined||b.velocity===undefined||b.angle===undefined)throw Error('Include velocity_mm_s and angle_deg.')
    if(b.impulse||Math.abs(b.position)>=150||Math.abs(a.position)>=150)return []
    return [{t:b.t,x:Math.sin(b.angle*Math.PI/180),z:-a.velocity,y:(b.velocity-a.velocity)/(b.t-a.t)}]
  })
  let xx=0,xz=0,zz=0,xy=0,zy=0
  for(const {x,z,y} of rows){
    xx+=x*x;xz+=x*z;zz+=z*z;xy+=x*y;zy+=z*y
  }
  const det=xx*zz-xz*xz
  if(rows.length<3||det<=1e-8*xx*zz)throw Error('Need more variation in angle and velocity.')
  const gain=(xy*zz-zy*xz)/det,drag=(zy*xx-xy*xz)/det
  const fitted=rows.map(r=>({...r,predicted:gain*r.x+drag*r.z}))
  return {gain,drag,fitted,rms:rmse(fitted.map(r=>r.y-r.predicted))}
}
export function line(a:number,b:number,low:number,high:number){
  if(a===b||low===high||![a,b,low,high].every(Number.isFinite))throw Error('Supply two distinct readings and references.')
  const scale=(high-low)/(b-a)
  return {scale,offset:low-scale*a}
}
export const channels={temperature_c:'Temperature (°C)',voltage_v:'Voltage (V)',current_a:'Current (A)'}
export type Channel=keyof typeof channels
export function health(text:string){
  const [header,...rows]=csvRows(text)
  if(rows.length<1||rows.length>100000||new Set(header).size!==header.length)throw Error('Check header and row count.')
  const keys=(Object.keys(channels) as Channel[]).filter(k=>header.includes(k))
  if(!keys.length)throw Error('No supported health signals.')
  let previous=-Infinity
  return keys.map(k=>{
    previous=-Infinity
    const points=rows.map((r,i)=>{
      const time=r[header.indexOf('time_s')]?.trim(),v=r[header.indexOf(k)]?.trim()
      if(!time||!v||!Number.isFinite(+time)||!Number.isFinite(+v)||+time<=previous)throw Error('Check row '+(i+2)+' and timestamps.')
      previous=+time
      return [+time,+v] as [number,number]
    })
    return {key:k,name:channels[k],points}
  })
}
