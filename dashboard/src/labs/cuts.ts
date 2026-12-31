export type Cut={at:number,shot:'Model'|'Blueprint'|'Video',heading:number,title:string}
export const sequence:Cut[]=[
  {at:0,shot:'Model',heading:22,title:'Ball & beam'},
  {at:38,shot:'Blueprint',heading:72,title:'Beam geometry'},
  {at:67,shot:'Video',heading:104,title:'Motion study'}
]
export function validateCuts(input:Cut[]){
  if(!Array.isArray(input)||!input.length||input.length>50||input[0].at!==0)throw Error('Use 1–50 cuts starting at zero.')
  let prev=-1
  for(const c of input){
    if(!Number.isInteger(c.at)||c.at<=prev||c.at>99||!['Model','Blueprint','Video'].includes(c.shot)||
      !Number.isFinite(c.heading)||Math.abs(c.heading)>360||typeof c.title!=='string'||c.title.length>48)
      throw Error('Check cue order, title and camera angles.')
    prev=c.at
  }
  return input
}
export function shotAt(cuts:Cut[],fraction:number){
  const pct=100*fraction
  let i=0
  while(i+1<cuts.length&&cuts[i+1].at<=pct)i++
  const current=cuts[i],next=cuts[i+1]??{at:100,heading:current.heading+40}
  const blend=(pct-current.at)/(next.at-current.at)
  return {...current,heading:(current.heading+(next.heading-current.heading)*blend)*Math.PI/180}
}
