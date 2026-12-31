import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const folder='node_modules/.screenshots'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const button=name=>page.getByRole('button',{name,exact:true})
  async function visit(name){
    await page.locator('.labMenu summary').click()
    await page.locator('.labMenu .labShortcuts').getByRole('button',{name,exact:true}).click()
    await page.getByRole('heading',{name,exact:true}).waitFor()
  }
  const file=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)})
  const sample=file('trace.csv','time_s,position_mm,target_mm,action_raw_deg,source,controller,angle_deg,latency_ms\n0,2,0,1,test,probe,0,10\n1,0,0,0,test,probe,0,7')
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  const pages=['Control Lab','Experiments','Training Center','Vision Lab','Engineering Lab','Digital Twin','Showcase',
    'Research Studio','Policy Lab','Instruments','Workshop','Motion Lab','Virtual Laboratory','Experiment Time Machine','Policy Battle','Co-Design']
  async function check(width,name){
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
    assert.ok(overflow<=1,name+' overflows at '+width+'px by '+overflow+'px')
    await page.screenshot({path:folder+'/'+width+'-'+name.replaceAll(' ','-')+'.png',fullPage:true})
  }
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:width<500?844:960})
    await button('Home').click()
    await page.locator('.labShortcuts').waitFor()
    await check(width,'Home')
    const search=page.getByLabel('Find a laboratory')
    await search.fill('freeze')
    await page.locator('.labShortcuts a[href="#labs/experiment-time-machine"]').waitFor()
    assert.equal(await page.locator('.labShortcuts a').count(),1)
    await search.fill('')
    await page.locator('.labShortcuts a').first().click()
    for(const name of pages){
      await visit(name)
      if(name==='Experiment Time Machine'){
        await page.getByLabel('Replay frame',{exact:true}).fill('299')
        await button('Freeze here').click()
        await page.getByLabel('Next controller').selectOption('SAC')
        await button('Create branch').click()
        await button('Branch 1').waitFor()
        await button('Play').click()
        await button('Pause').click()
      }
      if(name==='Policy Battle'){
        await button('Run series').click()
        await button('Export results').waitFor()
        await button('Angle').click()
      }
      if(name==='Co-Design'){
        await button('Evaluate grid').click()
        await button('Preview best').click()
        await page.getByRole('heading',{name:/Ranking ·/}).waitFor()
      }
      if(name==='Experiments'){
        await button('Add three demos').click()
        await page.getByLabel('Import telemetry CSV').setInputFiles(sample)
        await page.getByText('4 · test · probe · trace.csv').waitFor()
      }
      if(name==='Training Center'){
        await page.getByLabel('Snapshot',{exact:true}).setInputFiles(file('log.csv','run,seed,step,reward,checkpoint\na,1,1,.1,first\na,2,1,.3,second'))
        await page.getByText('Attach rollout video').first().waitFor()
      }
      if(name==='Vision Lab')await page.getByText(/matched pixels/).waitFor()
      if(name==='Engineering Lab'){
        await button('Play assembly tour').click()
        await button('Stop tour').click()
      }
      if(name==='Digital Twin'){
        await page.getByLabel('B · Observation').setInputFiles(sample)
        await page.getByRole('heading',{name:'Reported latency (ms)'}).waitFor()
      }
      if(name==='Showcase'){
        await page.getByLabel('Shot',{exact:true}).selectOption('Blueprint')
        await page.getByRole('heading',{name:'Beam geometry'}).waitFor()
        await button('Split shot').click()
        await button('Reset timeline').click()
      }
      if(name==='Research Studio'){
        await button('Reproducibility').click()
        await button('Save snapshot').click()
        await button('Scenario Editor').click()
        await button('Insert event').click()
        await button('Reward Designer').click()
        await button('Domain Randomization').click()
        await button('Failure Analysis').click()
        await button('Benchmark Arena').click()
        await button('Reset protocol').click()
      }
      if(name==='Policy Lab'){
        await button('Neural Network Viewer').click()
        await button('MARL Inspector').click()
        await page.getByText('ready',{exact:false}).first().waitFor()
      }
      if(name==='Instruments'){
        await button('Hardware Health').click()
        await page.getByLabel('Health CSV').setInputFiles(file('probe.csv','time_s,current_a\n0,0\n1,0.3'))
        await page.getByRole('heading',{name:'Current (A)'}).waitFor()
        await button('Calibration Wizard').click()
      }
      if(name==='Workshop'){
        await button('Component Library').click()
        await button('Maintenance Log').click()
        await button('Budget Planner').click()
        await button('Knowledge Graph').click()
        await page.getByLabel('subject',{exact:true}).fill('Arm')
        await page.getByLabel('relation',{exact:true}).fill('requires')
        await page.getByLabel('object',{exact:true}).fill('Pivot')
        await button('Add record').click()
      }
      if(name==='Motion Lab'){
        await button('X-Ray Mode').click()
        await page.getByLabel('Sample',{exact:true}).fill('30')
      }
      if(name==='Virtual Laboratory'){
        await button('RollLab').click()
        await button('Open project journal').waitFor()
      }
      await check(width,name)
    }
  }
  await visit('Control Lab')
  await page.getByLabel('Preset name').fill('Test')
  await button('Save preset').click()
  await button('Test').click()
  await button('Restart workbench with PID').click()
  await page.getByText('Simulation controls').waitFor()
  assert.deepEqual(errors,[])
}finally{await browser.close()}
