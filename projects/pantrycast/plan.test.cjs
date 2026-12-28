const {test} = require('node:test')
const assert = require('node:assert/strict')
const {history} = require('./model.js')
const {plan} = require('./plan.cjs')
const service = {day:1,rain:0,orders:20,stock:12,capacity:160,buffer:false}
test('retraining reacts to local sales without exposing input history',()=>{
  const days = history()
  const base = plan({days,service})
  const increased = plan({days:days.map(row=>({...row,sold:row.sold+20})), service})
  assert.equal(increased.demand.expected,base.demand.expected+20)
  assert.equal(increased.kitchen.prep,base.kitchen.prep+20)
  assert(!Object.hasOwn(base,'days'))
})
test('malformed holdout or a gap in the calendar stops the plan',()=>{
  for(const change of [{sold:null},{sold:-1},{day:9},{day:1},{orders:51}]) {
    const days = history()
    Object.assign(days[83],change)
    assert.throws(()=>plan({days,service}))
  }
})

test('CLI plans valid high-volume services with and without a forecast buffer',()=>{
  const {execFileSync} = require('node:child_process')
  const days = history().map((row,i)=>({...row,sold:i<63?10000:9990}))
  for (const buffer of [false,true]) {
    const input = JSON.stringify({days,service:{...service,buffer}})
    const result = JSON.parse(execFileSync(process.execPath,[require.resolve('./plan.cjs')],{input}))
    assert.equal(result.demand.high,10010)
    const target = buffer ? 10010 : 10000
    assert.deepEqual(result.kitchen,{target,prep:160,shortfall:target-172,surplus:0})
  }
})
