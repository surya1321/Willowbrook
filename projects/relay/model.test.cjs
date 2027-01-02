const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { predict, teams } = require('./model.js')

// Fictional holdout phrases independent of the training documents. This is
// a regression check, not a real-world accuracy estimate.
const holdout = {
  Billing: [
    'Can you reverse the extra charge on this invoice?',
    'Our company needs a tax receipt',
    'Every subscription payment gets declined',
    'Refund the renewal fee please'
  ],
  Account: [
    'Lost access after switching my email',
    'No verification code for sign-in',
    'How do I recover a locked account?',
    'My reset password email vanished'
  ],
  Technical: [
    'Browser stops responding when I open settings',
    'API calls all produce 500',
    'Uploading a file freezes my app',
    'Dashboard stuck loading for ten minutes'
  ],
  Delivery: [
    'Where can we track this missing package?',
    'Our shipment is three days late',
    'Parcel damaged by the courier',
    'Need shipping tracking details'
  ]
}

test('route held-out synthetic support messages', t => {
  const misses = []
  let total = 0
  for (const [team, examples] of Object.entries(holdout)) {
    for (const text of examples) {
      total++
      const output = predict(text)
      if (team !== output.team) misses.push({text, team, output})
      assert.ok(Number.isInteger(output.confidence) && output.confidence <= 100 && output.confidence >= 0)
      assert.ok(output.keywords.length <= 5)
    }
  }
  t.diagnostic(`${total - misses.length}/${total} routed correctly on fictional holdout phrases`)
  assert.deepEqual(misses, [])
})

test('abstain on unfamiliar, insufficient and competing evidence', () => {
  for (const text of ['', null, '🕊️', 'Press partnership opportunity', 'Need help', 'tax',
    'password refund', 'The shipment is delayed and I need a refund']) {
    assert.equal(predict(text).team, 'Review', String(text))
  }
  assert.deepEqual(predict(''), { team: 'Review', confidence: 0, keywords: [] })
})

test('repetition cannot inflate evidence and keywords never echo unknown content', () => {
  assert.deepEqual(predict('TaX tax TAX!!!'), predict('tax'))
  assert.deepEqual(predict('<script>123456</script> refund REFUND').keywords, ['refund'])
})

test('same predictions for browser and CommonJS consumers', () => {
  const context = {}
  vm.runInNewContext(readFileSync(require.resolve('./model.js'), 'utf8'), context)
  assert.deepEqual(Array.from(context.RelayModel.teams), teams)
  const input = 'double charge on my card'
  assert.deepEqual(JSON.parse(JSON.stringify(context.RelayModel.predict(input))), predict(input))
})
