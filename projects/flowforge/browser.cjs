'use strict'
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000')
assert.equal(base.protocol, 'http:')
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname), 'Use a disposable local simulator')

async function workflow(browser, width) {
  const page = await browser.newPage({
    baseURL: base.origin, viewport: { width, height: 850 },
    isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'
  })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === base.origin) return route.continue()
    errors.push('External request to ' + url.origin)
    return route.abort()
  })
  const field = key => page.locator('#' + key)
  async function runs() {
    const response = await page.request.get('/api/runs', {
      headers: { 'X-FlowForge': 'local' }, maxRedirects: 0
    })
    assert.equal(response.status(), 200)
    return response.json()
  }
  async function verify(state) {
    await field('state').filter({ hasText: new RegExp(state, 'i') }).waitFor()
    assert.ok((await field('history').innerText()).trim(), 'Missing audit timeline')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'Page overflows at width ' + width + ' in ' + state)
    const [latest] = await runs()
    assert.equal(latest.state, state)
    return latest
  }
  await page.goto('/')
  const initial = (await runs()).length
  await field('demo').click()
  const pending = await verify('review')
  assert.ok(!pending.ticket)
  await field('team').selectOption('Billing')
  await field('fail').check()
  await field('approve').click()
  const failed = await verify('failed')
  assert.equal(failed.id, pending.id)
  assert.equal(failed.team, 'Billing')
  assert.ok(failed.ticket, 'Jira should have succeeded before Slack failed')
  await page.reload()
  assert.equal((await verify('failed')).ticket, failed.ticket)
  for (const [button, state] of [['retry', 'sent'], ['sync', 'synced']]) {
    await field(button).click()
    const current = await verify(state)
    assert.equal(current.id, failed.id)
    assert.equal(current.ticket, failed.ticket, 'The original ticket must survive recovery')
    assert.equal(current.team, 'Billing')
    assert.ok(current.events.length > failed.events.length)
    assert.deepEqual(current.events.slice(0, failed.events.length), failed.events)
  }
  await field('demo').click()
  const second = await verify('review')
  assert.notEqual(second.id, pending.id)
  await field('reject').click()
  const rejected = await verify('rejected')
  assert.equal(rejected.id, second.id)
  assert.ok(!rejected.ticket)
  const final = await runs()
  assert.equal(final.length, initial + 2)
  assert.equal(final[1].state, 'synced')
  assert.deepEqual(errors, [])
  await page.close()
  console.log('PASS FlowForge simulator at ' + width + 'px — approval, recovery, sync and rejection')
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    for (const width of [1366, 375]) await workflow(browser, width)
  } finally {
    await browser.close()
  }
}
main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
