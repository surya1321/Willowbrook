'use strict'

const assert = require('node:assert/strict')
const http = require('node:http')
const { readFile } = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright-core')

// Only serve the demo itself. The test must work without a public host.
const assets = new Map([
  ['/', 'text/html'], ['/style.css', 'text/css'],
  ['/model.js', 'text/javascript'], ['/app.js', 'text/javascript']
])
const server = http.createServer(async (req, res) => {
  const asset = req.url.split('?')[0]
  if (!assets.has(asset)) return res.writeHead(404).end()
  try {
    const bytes = await readFile(path.join(__dirname, asset === '/' ? 'index.html' : asset))
    res.writeHead(200, { 'Content-Type': assets.get(asset) + '; charset=utf-8' }).end(bytes)
  } catch {
    res.writeHead(500).end()
  }
})

async function fits(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert(overflow <= 0, 'Page overflows viewport by ' + overflow + ' px')
}

async function run(browser, width) {
  const origin = 'http://127.0.0.1:' + server.address().port
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 812 : 940 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block'
  })
  page.setDefaultTimeout(5000)
  const problems = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) problems.push(response.url() + ' ' + response.status())
  })
  await page.route(/^https?:/, route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    problems.push('Unexpected external request to ' + url.origin)
    return route.abort()
  })
  try {
    await page.goto(origin)
    await fits(page)
    if (width === 1366 && process.env.PREVIEW) {
      await page.screenshot({ path: process.env.PREVIEW, fullPage: true, animations: 'disabled' })
    }
    await scenario(page)
    await fits(page)
    assert.deepEqual(problems, [])
    console.log('PASS · PantryCast · ' + width + ' px · offline workflow')
  } finally {
    await page.close()
  }
}

async function main() {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    for (const width of [1366, 360]) await run(browser, width)
  } finally {
    await browser.close()
  }
}

main().finally(() => server.close()).catch(error => {
  console.error(error)
  process.exitCode = 1
})

async function scenario(page) {
  const prep = page.locator('#prep')
  const stock = page.locator('#stock')
  const capacity = page.locator('#capacity')
  const plan = page.locator('#plan')
  assert.equal(await stock.inputValue(), '12')
  assert.equal(await capacity.inputValue(), '160')
  const initial = (await prep.innerText()).trim()
  assert(Number(initial) > 5 && Number(initial) <= 160, 'Expected a plausible example prep count')
  assert.match(await page.locator('#mae').innerText(), /\d/)

  await stock.fill('0')
  await capacity.fill('5')
  await plan.click()
  assert.equal((await prep.innerText()).trim(), '5', 'A hard capacity limit must constrain prep')
  await fits(page)

  await stock.fill('300')
  await plan.click()
  assert.equal((await prep.innerText()).trim(), '0', 'Excess inventory should stop new prep')
  await fits(page)

  await page.click('#reset')
  assert.equal(await stock.inputValue(), '12')
  assert.equal(await capacity.inputValue(), '160')
  await page.waitForFunction(value => document.querySelector("#prep").innerText.trim() === value, initial)
  assert.equal((await prep.innerText()).trim(), initial)
}
