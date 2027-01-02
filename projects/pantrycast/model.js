// PantryCast uses a fixed training window. No future sales enter the fit.
(() => {
  'use strict'
  function integer(n, max) {
    if (!Number.isInteger(n) || n < 0 || n > max) throw RangeError('Invalid service input')
    return n
  }

  function history() {
    let seed = 175
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    return Array.from({length: 84}, (_, i) => {
      const day = i % 7, rain = Number(rand() < 0.29), orders = Math.floor(rand() * 51)
      const sold = Math.round([51, 59, 60, 69, 83, 95, 72][day] + orders - 13 * rain + rand() * 20 - 10)
      return {day, rain, orders, sold}
    })
  }

  function features({day, rain, orders}) {
    integer(day, 6)
    return [1, ...Array.from({length: 6}, (_, i) => Number(i + 1 === day)),
      integer(rain, 1), integer(orders, 50) / 50]
  }

  // Ridge regression by cyclic coordinate descent. Intercept is unpenalized.
  function train(rows) {
    if (rows.length < 7) throw RangeError('Insufficient training history')
    const x = rows.map(features)
    const residual = rows.map(r => integer(r.sold, 10000))
    const weights = x[0].map(() => 0)
    for (let pass = 0; pass < 180; pass++) {
      for (let j = 0; j < weights.length; j++) {
        const penalty = j ? 0.08 : 0
        let cross = -penalty * weights[j], square = penalty
        for (let i = 0; i < x.length; i++) {
          cross += x[i][j] * residual[i]
          square += x[i][j] ** 2
        }
        const delta = cross / square
        weights[j] += delta
        for (let i = 0; i < x.length; i++) residual[i] -= delta * x[i][j]
      }
    }
    return input => Math.max(input.orders, Math.round(
      features(input).reduce((sum, value, j) => sum + value * weights[j], 0)))
  }

  function evaluate(rows) {
    const split = 63
    if (rows.length !== 84) throw RangeError('Expected twelve weeks')
    const training = rows.slice(0, split)
    const predict = train(training)
    const backtest = rows.slice(split).map(row => {
      const same = training.filter(r => r.day === row.day)
      const average = same.reduce((total, r) => total + r.sold, 0) / same.length
      const baseline = Math.max(row.orders, Math.round(average))
      return {...row, estimate: predict(row), baseline}
    })
    const errors = key => backtest.map(r => Math.abs(r.sold - r[key]))
    const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length
    const sorted = errors('estimate').sort((a, b) => a - b)
    return {predict, backtest, mae: mean(sorted), baseline: mean(errors('baseline')),
      spread: sorted[Math.ceil(sorted.length * 0.9) - 1]}
  }

  function forecast(model, input) {
    const expected = model.predict(input)
    return {expected, low: Math.max(input.orders, expected - model.spread), high: expected + model.spread}
  }

  function prepare({expected, high}, {stock, capacity, buffer}) {
    integer(stock, 10000)
    integer(capacity, 10000)
    // The input ceiling applies to observations, not model extrapolations.
    integer(expected, Number.MAX_SAFE_INTEGER)
    integer(high, Number.MAX_SAFE_INTEGER)
    if (high < expected || typeof buffer !== 'boolean') throw RangeError('Invalid plan')
    const target = buffer ? high : expected
    const prep = Math.min(capacity, Math.max(0, target - stock))
    return {target, prep, shortfall: Math.max(0, target - stock - prep),
      surplus: Math.max(0, stock + prep - expected)}
  }

  const api = {history, train, evaluate, forecast, prepare}
  globalThis.PantryCast = api
  if (typeof module !== 'undefined') module.exports = api
})()
