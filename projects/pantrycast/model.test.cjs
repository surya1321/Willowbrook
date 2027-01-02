const test = require('node:test')
const assert = require('node:assert/strict')
const {history, evaluate, forecast, prepare, train} = require('./model.js')
const fit = evaluate(history())
const friday = {day:4, orders:28, rain:0}
const estimate = forecast(fit, friday)
const limits = {stock:12, capacity:160, buffer:false}

test('chronological evaluation beats weekday mean on synthetic demo', () => {
  assert.equal(fit.backtest.length, 21)
  assert.equal(fit.mae.toFixed(2), '5.62')
  assert.equal(fit.baseline.toFixed(2), '14.19')
  assert(fit.mae < fit.baseline)
})
test('changing holdout outcomes cannot change fitted demand', () => {
  const rows = history()
  rows.slice(63).forEach(r => r.sold = 1000)
  const other = evaluate(rows)
  assert.equal(other.predict(friday), fit.predict(friday))
  assert(other.mae > fit.mae)
})
test('demo handoff and optional buffer', () => {
  assert.deepEqual(estimate, {expected:108, low:98, high:118})
  assert.equal(prepare(estimate, limits).prep, 96)
  assert.equal(prepare(estimate, {...limits,buffer:true}).prep, 106)
})
test('binding capacity, excess supply and zero demand', () => {
  assert.deepEqual(prepare(estimate, {...limits,capacity:4}), {target:108,prep:4,shortfall:92,surplus:0})
  assert.equal(prepare(estimate, {...limits,stock:112}).prep,0)
  const zero = evaluate(history().map(r => ({...r,orders:0,sold:0})))
  const demand = forecast(zero,{...friday,orders:0})
  assert.equal(demand.expected,0)
  assert.equal(prepare(demand,limits).prep,0)
  assert.equal(zero.predict(friday),28)
})
test('invalid inputs rejected', () => {
  for(const bad of [-1,1.2,NaN,Infinity,'2',null]){
    assert.throws(()=>prepare(estimate,{...limits,stock:bad}))
    assert.throws(()=>forecast(fit,{...friday,orders:bad}))
  }
  assert.throws(()=>fit.predict({...friday,orders:51}))
  assert.throws(()=>fit.predict({...friday,day:7}))
  assert.throws(()=>train([]))
  assert.throws(()=>evaluate(history().slice(1)))
})

test('extrapolated demand may exceed input limits while quantities stay bounded',()=>{
  const demand = {expected:10020,high:10030}
  assert.equal(prepare(demand,{stock:10000,capacity:10,buffer:false}).shortfall,10)
  for(const key of ['stock','capacity'])assert.throws(()=>prepare(demand,{...limits,[key]:10001}))
  for(const key of ['high','expected'])assert.throws(()=>prepare({...demand,[key]:Number.MAX_SAFE_INTEGER+1},limits))
})
