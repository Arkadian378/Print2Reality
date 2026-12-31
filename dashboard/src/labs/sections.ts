import {Grid3X3,Swords,History,Warehouse,Orbit,Wrench,Gauge,Network,FlaskConical,Activity,ChartSpline,GraduationCap,ScanEye,Boxes,Layers,Clapperboard} from 'lucide-react'

export const categories=[
  {title:'Control & motion',labs:[
    ['Control Lab',Activity,'Tune PID gains and test recovery.'],
    ['Experiment Time Machine',History,'Freeze a sample and compare alternative futures.'],
    ['Motion Lab',Orbit,'Overlay replays, forces and position density.'],
    ['Digital Twin',Layers,'Align traces and recorded video.'],
  ]},
  {title:'Research',labs:[
    ['Research Studio',FlaskConical,'Build scenarios, tune rewards and rank profiles.'],
    ['Policy Battle',Swords,'Race profiles or dense networks on paired seeds.'],
    ['Experiments',ChartSpline,'Compare tracking and commands.'],
    ['Training Center',GraduationCap,'Inspect seeds and checkpoints.'],
    ['Policy Lab',Network,'Inspect neural policies and agent messages.'],
  ]},
  {title:'Build & measure',labs:[
    ['Engineering Lab',Boxes,'Explore the assembly and STL revisions.'],
    ['Co-Design',Grid3X3,'Sweep a demo parameter against a PID gain.'],
    ['Instruments',Gauge,'Fit response data and inspect sensor logs.'],
    ['Vision Lab',ScanEye,'Track a target in a camera frame.'],
    ['Workshop',Wrench,'Manage parts, printing, spending and repairs.'],
  ]},
  {title:'Presentation',labs:[
    ['Virtual Laboratory',Warehouse,'Visit the project benches in 3D.'],
    ['Showcase',Clapperboard,'Present a run in fullscreen.'],
  ]},
] as const
export type Lab=typeof categories[number]['labs'][number]
export const sections=categories.flatMap<Lab>(group=>group.labs)
export const slug=(title:string)=>title.toLowerCase().replaceAll(' ','-')
