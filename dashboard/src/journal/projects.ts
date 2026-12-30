export type Phase = {
  title:string
  goal:string
  check:string
  state?:string
  requires?:number[]
}
export type Project = {
  id:string
  name:string
  serial:string
  subject:string
  reuse?:string
  intro:string
  phases:Phase[]
}

export const rolllab:Project = {
  id:'rolllab', name:'RollLab', serial:'P2R–01', subject:'Ball & Beam',
  intro:'Balance a ball on a tilting beam. Follow the build from the first mechanical sketch to learned control on hardware.',
  phases:[
    {title:'Engineering design',state:'In review',goal:'Define travel, tolerances, actuation and sensing.',check:'Review the component list, geometry and budget before starting CAD.'},
    {title:'Mechanical design',goal:'Model the pivot, beam, base, linkage and camera mount.',check:'Verify clearances throughout the stroke and export printable parts.'},
    {title:'Manufacturing & assembly',goal:'Print and assemble a first mechanism.',check:'Measure fit, friction and free travel. Record failed prints and revisions.'},
    {title:'Electronics & firmware',goal:'Connect the actuator and implement manual commands.',check:'Check command limits and the response to a lost connection.'},
    {title:'Vision & calibration',goal:'Estimate beam angle and ball position in a shared time frame.',check:'Compare measurements with known positions and quantify delay.'},
    {title:'Classical control',goal:'Establish a physical PID baseline.',check:'Repeat centre holds, target changes and impulse recovery.'},
    {title:'Physics simulation',requires:[0],goal:'Build a MuJoCo model with measurable parameters.',check:'Compare trajectories with calibrated hardware when available.'},
    {title:'Reinforcement learning',goal:'Define Gymnasium tasks and train policies.',check:'Evaluate across seeds against a baseline with matching observations.'},
    {title:'Sim-to-real transfer',requires:[5,7],goal:'Evaluate transfer under measured delays and tolerances.',check:'Compare independent trials in simulation and on the robot.'},
    {title:'Dashboard & logging',requires:[],state:'Prototype',goal:'Inspect geometry, commands and telemetry in the browser.',check:'Replay a demo run and inspect the CSV. Physical telemetry is still pending.'},
    {title:'Release & demonstration',requires:[8,9],goal:'Package the build, controls and reproducible experiments.',check:'Rebuild from the instructions and record a complete demonstration.'}
  ]
}
export const projects=[rolllab]
export function dependencies(phases:Phase[],i:number){
  return phases[i].requires ?? (i ? [i-1] : [])
}

export function progress(phases:Phase[]){
  const done=phases.filter(p=>p.state==='Complete').length
  const ready=phases.map((p,i)=>p.state!=='Complete'&&dependencies(phases,i).every(j=>phases[j].state==='Complete'))
  const next=ready.indexOf(true)
  return {done,ready,current:next>=0?next:phases.findIndex(p=>p.state!=='Complete')}
}
