import {Warehouse,Orbit,Wrench,Gauge,Network,FlaskConical,Activity,ChartSpline,GraduationCap,ScanEye,Boxes,Layers,Clapperboard} from 'lucide-react'

export const sections=[
  ['Control Lab',Activity,'Tune PID gains and test recovery.'],
  ['Experiments',ChartSpline,'Compare tracking and commands.'],
  ['Training Center',GraduationCap,'Inspect seeds and checkpoints.'],
  ['Vision Lab',ScanEye,'Track a target in a camera frame.'],
  ['Engineering Lab',Boxes,'Explore the assembly and STL revisions.'],
  ['Digital Twin',Layers,'Align traces and recorded video.'],
  ['Showcase',Clapperboard,'Present a run in fullscreen.'],
  ['Research Studio',FlaskConical,'Build scenarios, tune rewards and rank profiles.'],
  ['Policy Lab',Network,'Inspect neural policies and agent messages.'],
  ['Instruments',Gauge,'Fit response data and inspect sensor logs.'],
  ['Workshop',Wrench,'Manage parts, printing, spending and repairs.'],
  ['Motion Lab',Orbit,'Overlay replays, forces and position density.'],
  ['Virtual Laboratory',Warehouse,'Visit the project benches in 3D.']
] as const
export const slug=(title:string)=>title.toLowerCase().replaceAll(' ','-')
