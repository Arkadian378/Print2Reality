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
  const file=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)})
  const sample=file('trace.csv','time_s,position_mm,target_mm,action_raw_deg,source,controller,angle_deg,latency_ms\n0,2,0,1,test,probe,0,10\n1,0,0,0,test,probe,0,7')
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  const pages=['Control Lab','Experiments','Training Center','Vision Lab','Engineering Lab','Digital Twin','Showcase']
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
    await page.locator('.labShortcuts a').first().click()
    for(const name of pages){
      await button(name).click()
      await page.getByRole('heading',{name,exact:true}).waitFor()
      if(name==='Experiments'){
        await button('Add three demos').click()
        await page.getByLabel('Import telemetry CSV').setInputFiles(sample)
        await page.getByText('4 · test · probe · trace.csv',{exact:true}).waitFor()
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
        await page.getByText('Beam geometry').waitFor()
      }
      await check(width,name)
    }
  }
  await button('Control Lab').click()
  await page.getByLabel('Preset name').fill('Test')
  await button('Save preset').click()
  await button('Test').click()
  await button('Restart workbench with PID').click()
  await page.getByText('Simulation controls').waitFor()
  assert.deepEqual(errors,[])
}finally{await browser.close()}
