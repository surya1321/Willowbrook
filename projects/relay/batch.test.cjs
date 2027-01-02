const {test} = require('node:test')
const assert = require('node:assert/strict')
const {coordinate} = require('./batch.cjs')
const example = require('./example.json')

test('handoff keeps uncertain, sensitive and duplicate tickets in review', () => {
  const {counts,tickets} = coordinate(example)
  assert.deepEqual(counts, {Billing:1,Delivery:1,Review:3})
  assert(tickets[2].reasons.includes('Sensitive report'))
  assert.equal(tickets[3].duplicateOf,'R-01')
  assert.equal(tickets[4].suggestion.team,'Review')
  assert(tickets.every(t=>!Object.hasOwn(t,'text')))
  assert.equal(coordinate([example[0]]).tickets[0].duplicateOf,null)
})
test('reject malformed batches and repeated IDs', () => {
  for (const rows of [null,[],[{}],[example[0],example[0]],[{id:'a',text:' '}],Array(1001).fill(null)])
    assert.throws(()=> coordinate(rows))
})
