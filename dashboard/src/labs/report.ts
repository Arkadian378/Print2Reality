import type {benchmark,Protocol} from './protocol'
type Board=ReturnType<typeof benchmark>

export function latex(p:Protocol,board:Board){
  const br=' \\\\'
  return ['\\begin{table}','\\centering','\\begin{tabular}{lrrrr}','\\hline',
    'Demo profile & RMSE (mm) & SD (mm) & Reward & Failures'+br,'\\hline',
    ...board.map(b=>[b.controller,b.rms.toFixed(3),b.sd?.toFixed(3)??'--',b.score.toFixed(3),b.failed+'/'+p.count].join(' & ')+br),
    '\\hline','\\end{tabular}',
    '\\caption{RollLab browser demo. Paired seeds '+p.seed+' through '+(p.seed+p.count-1)+'. PPO and SAC are illustrative feedback profiles.}',
    '\\end{table}'].join('\n')
}

// A single-page vector report. Only fixed ASCII labels and numeric results enter the PDF.
export function report(p:Protocol,board:Board){
  const ink='0.14 0.12 0.1',ochre='0.53 0.31 0.09',paper='0.99 0.98 0.95',green='0.12 0.4 0.35'
  let stream=''
  function rect(x:number,y:number,w:number,h:number,color:string){
    stream+=color+' rg '+[x,y,w,h].join(' ')+' re f\n'
  }
  function text(x:number,y:number,content:string,size=11,color=ink,font='R'){
    stream+=color+' rg BT /'+font+' '+size+' Tf '+x+' '+y+' Td ('+content.replace(/[\\()]/g,'\\$&')+') Tj ET\n'
  }
  rect(0,0,595,842,paper)
  rect(0,696,595,146,ink)
  text(46,799,'PRINT2REALITY     /     ROLLLAB                                      RESEARCH     01',10,'0.94 0.76 0.45','M')
  text(44,750,'Controller comparison',34,paper,'B')
  text(46,722,'Browser demo     /     50 Hz     /     12 seconds per trial     /     '+p.count+' paired seeds',12,paper)
  text(46,658,'Benchmark results',18,ink,'B')
  text(46,636,'Profiles ranked by mean tracking RMSE. Lower is better.')
  const col=[46,163,276,370,463]
  ;['Profile','RMSE (mm)','SD (mm)','Reward','Failures'].forEach((s,i)=>text(col[i],600,s,10,ochre,'M'))
  board.forEach((b,i)=>{
    const y=564-i*34
    rect(46,y+22,500,.6,'0.76 0.72 0.65')
    ;[b.controller,b.rms.toFixed(3),b.sd?.toFixed(3)??'-',b.score.toFixed(3),b.failed+' / '+p.count].forEach((v,j)=>text(col[j],y,v,12,i?ink:green,'M'))
  })
  text(46,449,'Tracking error by profile',18,ink,'B')
  const max=Math.max(1,...board.map(b=>b.rms))
  board.forEach((b,i)=>{
    const y=410-i*32
    text(46,y,b.controller,11,ink,'M')
    rect(110,y-2,340,12,'0.89 0.87 0.82')
    rect(110,y-2,340*b.rms/max,12,i?ochre:green)
    text(466,y,b.rms.toFixed(2)+' mm',11)
  })
  text(46,292,'Protocol',18,ink,'B')
  const num=(n:number)=>Number(n.toFixed(4))
  const {weights:w,gains:g}=p
  ;['Seed range '+p.seed+' to '+(p.seed+p.count-1)+'     /     '+p.events.length+' events per episode',
    'PID gains     P '+num(g.kp)+'     I '+num(g.ki)+'     D '+num(g.kd),
    'Reward weights     tracking '+num(w.tracking)+'     tilt '+num(w.tilt)+'     motion '+num(w.motion),
    'Failure at an end stop or 15 successive samples with absolute error >= '+num(p.threshold)+' mm.',
    'SD is the sample standard deviation across seeds. Reward is averaged over all steps.'
  ].forEach((s,i)=>text(46,263-21*i,s))
  rect(46,140,500,1,ochre)
  text(46,112,'Interpretation',13,ochre,'B')
  text(46,90,'PPO and SAC use illustrative feedback. No trained policy or physical robot was evaluated.')
  text(46,70,'Keep the exported JSON manifest with this report to rerun the complete protocol.')
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R /M 6 0 R >> >> /Contents 7 0 R >>',
    ...['Helvetica','Helvetica-Bold','Courier'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' >>'),
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream']
  let pdf='%PDF-1.4\n',table='xref\n0 8\n0000000000 65535 f \n'
  objects.forEach((o,i)=>{
    table+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
    pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'
  })
  return pdf+table+'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'
}
