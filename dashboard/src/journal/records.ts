import {csvRows} from './csv'

export type Register='Costs'|'Manufacturing'
export type Ledger={project:string,folder:string,register:Register}
export type RecordRow=Record<string,string>
export type Records=Record<Register,RecordRow[]>

export async function records(files:Map<string,File>,sources:Ledger[],project:string):Promise<Records>{
  const data:Records={Costs:[],Manufacturing:[]}
  for(const source of sources){
    for(const [path,file] of files){
      if(!path.startsWith(source.folder+'/')||!path.endsWith('.csv'))continue
      const [header,...rows]=csvRows(await file.text())
      for(const row of rows){
        const record=Object.fromEntries(header.map((k,i)=>[k,row[i]??'']))
        if((record.project||source.project)===project)data[source.register].push(record)
      }
    }
  }
  for(const rows of Object.values(data))rows.sort((a,b)=>(a.date??'').localeCompare(b.date??''))
  return data
}

export function numeric(value?:string){
  return value?.trim()?Number(value):NaN
}
export function spent(r:RecordRow){
  const reuse=/^(yes|true|1)$/i.test(r.reused)
  const price=reuse?0:numeric(r.unit_price_eur)*numeric(r.quantity)
  const fees=Number(r.shipping_eur||0)+Number(r.compute_eur||0)
  const computeOnly=!r.unit_price_eur&&!r.quantity&&!!r.compute_eur
  return Math.round(100*((computeOnly?0:price)+fees))/100
}
