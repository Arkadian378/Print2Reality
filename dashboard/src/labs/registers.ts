import {spent,type RecordRow} from '../journal/records'

export const fields={
  'Print Manager':['date','part','revision','filament','mass_g','duration_min','outcome'],
  'Component Library':['component','quantity','available','location','notes'],
  'Maintenance Log':['date','component','condition','intervention','next_check'],
  'Budget Planner':['component','quantity','quote_eur','reuse_quantity','shipping_eur'],
  'Knowledge Graph':['subject','relation','object']
}
export type Register=keyof typeof fields
export type Entry={project:string,kind:Register,row:RecordRow}
export const numeric=new Set(['quantity','available','mass_g','duration_min','quote_eur','reuse_quantity','shipping_eur'])
export function validateRow(kind:Register,row:RecordRow){
  for(const field of fields[kind]){
    if(!row[field]?.trim()&&!['notes','next_check'].includes(field))throw Error('Complete '+field)
    if(numeric.has(field)&&(!Number.isFinite(+row[field])||+row[field]<0))throw Error('Check '+field)
  }
  for(const k of ['quantity','available','reuse_quantity'])if(k in row&&!Number.isSafeInteger(+row[k]))throw Error('Counts must be whole numbers.')
  if(+row.quantity<1||+row.available>+row.quantity||+row.reuse_quantity>+row.quantity)throw Error('Check quantities.')
  return row
}
export function budget(plans:RecordRow[],purchases:RecordRow[]){
  const total=plans.reduce((n,r)=>n+Number(r.quote_eur)*Number(r.quantity)+Number(r.shipping_eur),0)
  const reused=plans.reduce((n,r)=>n+Number(r.quote_eur)*Number(r.reuse_quantity),0)
  const actual=purchases.length?purchases.reduce((n,r)=>n+spent(r),0):undefined
  return {total,reused,planned:total-reused,actual}
}
export function ledgerCSV(columns:string[],rows:RecordRow[]){
  const escape=(s:string)=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'
  return [columns.join(','),...rows.map(r=>columns.map(c=>escape(r[c]??'')).join(','))].join('\n')
}
