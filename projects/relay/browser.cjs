'use strict'

const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const path = require('node:path')
const http = require('node:http')
const { chromium } = require('playwright-core')

const files = {'/':'text/html','/model.js':'text/javascript','/app.js':'text/javascript','/style.css':'text/css'}
const server = http.createServer(async (req,res) => {
  const mime = files[req.url]
  if (!mime) return res.writeHead(404).end()
  const data = await readFile(path.join(__dirname,req.url === '/' ? 'index.html' : req.url))
  res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'}).end(data)
})
const ticket = 'Charged twice for my subscription. Please refund the duplicate invoice. <mark data-relay-probe>REF-794</mark>'

async function checkWidth(page, width) {
  const dimensions = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  assert(dimensions[0] <= dimensions[1], 'Horizontal overflow at ' + width + 'px')
}

async function exercise(browser, width) {
  const url = `http://127.0.0.1:${server.address().port}/`
  const page = await browser.newPage({
    viewport: { width, height: 850 },
    reducedMotion: 'reduce',
    acceptDownloads: true,
  })
  page.setDefaultTimeout(7000)
  const errors = []
  const externalRequests = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route(/^https?:/, route => {
    if (route.request().url().startsWith(url)) return route.continue()
    externalRequests.push(route.request().url())
    return route.abort()
  })
  try {
    await page.goto(url)
    assert.equal(await page.locator('.ticket').count(), 5)
    if (process.env.RELAY_PREVIEW && width === 1366) await page.screenshot({path:process.env.RELAY_PREVIEW})
    await checkWidth(page, width)
    await page.click('#newTicket')
    await page.fill('#ticketText', ticket)
    await page.click('#addTicket')
    await page.locator('#team').waitFor()
    assert((await page.locator('body').innerText()).includes('<mark data-relay-probe>REF-794</mark>'),
      'Render ticket markup literally')
    assert.equal(await page.locator('[data-relay-probe]').count(), 0)
    await checkWidth(page, width)

    const suggested = await page.evaluate(text => RelayModel.predict(text).team, ticket)
    const override = suggested === 'Delivery' ? 'Billing' : 'Delivery'
    await page.selectOption('#team', { label: override })
    await page.click('#confirm')
    await checkWidth(page, width)
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')])
    assert.equal(await download.failure(), null)
    assert.equal(download.suggestedFilename(), 'relay-decisions.json')
    const records = JSON.parse(await readFile(await download.path(), 'utf8'))
    assert(Array.isArray(records), 'Expected a list of decisions')
    const matches = records.filter(record => record.text === ticket)
    assert.equal(matches.length, 1, 'Custom ticket must be exported exactly once')
    assert.equal(matches[0].team, override, 'Export must include the selected team')
    assert.equal(matches[0].suggestion, suggested, 'Retain the original recommendation')
    assert.deepEqual(errors, [])
    assert.deepEqual(externalRequests, [])
  } finally {
    await page.close()
  }
}

async function main() {
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve))
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    for (const width of [1366, 360]) await exercise(browser, width)
    console.log('Relay offline desktop and mobile, literal ticket text, override and JSON export passed')
  } finally {
    await browser.close()
  }
}

main().finally(()=>server.close()).catch(error => {
  console.error(error)
  process.exitCode = 1
})
