const {chromium}=require('playwright-core'), assert=require('node:assert/strict')
;(async()=>{
const assets=new Map(['index.html','art.js','ui.js','core.js','style.css','space.ttf','pixel.ttf','clouds.svg','mark.svg'].map(name=>['/web/dist/'+name,'web/dist/'+name]))
const server=require('node:http').createServer((req,res)=>{const file=assets.get(req.url)||'index.html'
 res.setHeader('Content-Type',({'js':'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',ttf:'font/ttf'})[file.split('.').pop()])
 res.end(require('node:fs').readFileSync(file))}).listen(0,'127.0.0.1');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try{
const p=await browser.newPage({viewport:{width:1380,height:920},reducedMotion:'reduce'})
p.setDefaultTimeout(3000)
let errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e)})
await p.goto('http://127.0.0.1:'+server.address().port)
const sel=id=>p.locator('#'+id)
await sel('count').getByText('1 / 544').waitFor()
if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW})
await sel('next').click()
assert.equal(await sel('count').textContent(),'2 / 544')
await sel('agent').selectOption('Engineering')
assert.equal(await p.locator('#feed button').count(),32)
await sel('incident').click()
await sel('problem').fill('Build stopped')
await sel('action').fill('Check cache')
await p.getByText("Progress by role").click()
await sel('progress-QA').fill('Ran suite')
await p.locator('form .primary').click()
await sel('ledger').getByText(/Build stopped/).waitFor()
await p.reload()
await sel('ledger').getByText(/Build stopped/).waitFor()
await sel('step').click()
await sel('finish').click()
await sel('incident').click()
await sel('case').selectOption({index:1})
await sel('status').selectOption('resolved')
await sel('action').fill('Verified cache')
await p.locator('form .primary').click()
await sel('ledger').getByText(/resolved/).waitFor()
for(const id of ['text','backup','save','briefExport']){
 const dl=p.waitForEvent('download')
 await sel(id).click()
 const d=await dl
 assert.equal(await d.failure(),null)
 if(id==='backup'){await sel('file').setInputFiles(await d.path())}
}
await p.setViewportSize({width:390,height:840})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.goto('http://127.0.0.1:'+server.address().port+'/web/dist/index.html')
await sel('count').getByText('1 / 544').waitFor()
for(const width of [390,1380]){
 await p.setViewportSize({width,height:880})
 const map=p.locator('canvas'),bounds=await map.boundingBox()
 for(const [x,y,name,id] of [[320,50,'President','Chief'],[320,160,'CEO','Strategy'],[200,303,'Engineering','Engineering']]){
   await map.click({position:{x:x*bounds.width/640,y:y*bounds.height/384}})
   assert.equal(await sel('agent').inputValue(),id)
   assert.ok((await sel('pair').textContent()).startsWith(name+' →'))
 }
 await sel('names').click()
 await sel('next').click()
 await sel('play').click()
 await sel('play').click()
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
await p.locator('nav [data-page=agents]').click()
assert.equal(await p.locator('#roster .identity').count(),17)
assert.deepEqual(await p.locator('#roster h3').allTextContents(),['Department leads','Associates'])
assert.deepEqual(errors,[])
console.log('Browser checks passed')
}finally{server.close();await browser.close()}
})()
