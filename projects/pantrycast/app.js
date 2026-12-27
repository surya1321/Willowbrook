'use strict'
const byId = id => document.getElementById(id)
const service = byId('service')
const model = PantryCast.evaluate(PantryCast.history())
byId('mae').textContent = model.mae.toFixed(1)
byId('baseline').textContent = model.baseline.toFixed(1)
byId('fitMeter').value = model.mae
byId('baseMeter').value = model.baseline

function render() {
  const input = {
    day: byId('day').selectedIndex, rain: byId('rain').selectedIndex,
    orders: byId('orders').valueAsNumber, stock: byId('stock').valueAsNumber,
    capacity: byId('capacity').valueAsNumber, buffer: byId('buffer').checked
  }
  const estimate = PantryCast.forecast(model, input)
  const plan = PantryCast.prepare(estimate, input)
  byId('summary').textContent = byId('day').value + ' · Lunch plan'
  byId('prep').textContent = plan.prep
  byId('formula').textContent = plan.target + ' target · ' + input.stock + ' ready · ' + input.capacity + ' capacity'
  byId('expected').textContent = estimate.expected + ' bowls'
  byId('range').textContent = estimate.low + '–' + estimate.high
  byId('alert').textContent = plan.shortfall
    ? 'Capacity leaves a gap of ' + plan.shortfall + ' bowls versus target.'
    : plan.surplus ? plan.surplus + ' bowls above expected demand.' : 'Plan meets forecast demand.'
}
service.addEventListener('submit', event => { event.preventDefault(); render() })
service.addEventListener('reset', () => setTimeout(render, 0))
service.addEventListener('input', () => { byId('alert').textContent = 'Inputs changed. Recalculate to update this plan.' })
render()
