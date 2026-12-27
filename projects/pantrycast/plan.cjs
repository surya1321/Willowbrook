'use strict'
const fs = require('node:fs')
const {history, evaluate, forecast, prepare} = require('./model.js')

function plan(input) {
  const {days, service} = input
  if (!Array.isArray(days) || days.length !== 84 || !service)
    throw Error('Expected 84 daily observations and one service')
  for (let i = 0; i < days.length; i++) {
    const row = days[i]
    if (!row || !Number.isInteger(row.sold) || row.sold < 0 || row.sold > 10000 ||
        row.orders > row.sold || (i && row.day !== (days[i-1].day + 1) % 7))
      throw Error('Invalid or nonconsecutive service observations')
  }
  const model = evaluate(days)
  const demand = forecast(model, service)
  return {
    validation: {holdoutDays: model.backtest.length, mae: model.mae, weekdayMAE: model.baseline},
    demand, kitchen: prepare(demand, service)
  }
}
module.exports = {plan}
if (require.main === module) {
  try {
    const sample = {days:history(),service:{day:1,rain:0,orders:20,stock:12,capacity:160,buffer:false}}
    const source = process.argv[2]
    const output = source === '--example' ? sample : plan(JSON.parse(fs.readFileSync(source || 0,'utf8')))
    console.log(JSON.stringify(output,null,2))
  } catch {
    console.error('Unable to plan. Check the local JSON format in HISTORY.md.')
    process.exitCode = 1
  }
}
