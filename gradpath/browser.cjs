const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'desk-'))
for (const f of ['desk.py','index.html','app.js']) fs.copyFileSync(path.join(__dirname,f),path.join(dir,f))
const child = spawn('python',['desk.py'],{cwd:dir,stdio:['ignore','pipe','inherit']})
async function check(){
  let browser
  try {
    const [line] = await require('node:events').once(child.stdout,'data')
    const link = line.toString().trim().split(' ').pop()
    assert.equal((await fetch(new URL('/plan',link))).status,401)
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(link)
    await page.click('#sample')
    await page.getByText('Example Grove').waitFor()
    await page.locator('textarea').first().fill('Need a transcript')
    await page.locator('select').first().selectOption({label:'Blocked'})
    await page.locator('article button').first().click()
    await page.getByText('Resolve blocker').waitFor()
    await page.reload()
    await page.getByText('Resolve blocker').waitFor()
    await page.getByText('Team',{exact:true}).click()
    await page.getByText('Historian',{exact:true}).waitFor()
    await page.getByText('Worklist',{exact:true}).click()
    for(const width of [320,375,414]){
    await page.setViewportSize({width,height:812})
    await page.locator('article').first().waitFor()
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    }
    const download = page.waitForEvent('download')
    await page.click('#brief')
    assert.equal((await download).suggestedFilename(),'gradpath-brief.json')
    page.on('dialog', dialog => dialog.accept())
    await page.setInputFiles('#file', {
      name:'shortlist.csv', mimeType:'text/csv',
      buffer:Buffer.from('University,Program,Campus,Sheet total USD,Date or planning estimate,Date basis,Sources\nTest College,CS,Main,31000,Rolling,Recurring,')
    })
    await page.click('form .primary')
    await page.getByText('Test College').waitFor()
    await page.getByText(/1,000.00 over budget/).waitFor()
    assert.equal(await page.locator('article').count(),1)
    console.log('Desk authentication, task persistence, team, mobile and export passed')
  } finally {
    child.kill()
    if (browser) await browser.close()
    fs.rmSync(dir,{recursive:true,force:true})
  }
}
check().catch(error=>{console.error(error);process.exitCode=1})
