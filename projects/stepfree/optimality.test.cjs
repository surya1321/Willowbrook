const test = require('node:test')
const assert = require('node:assert/strict')
const {forecast, plan, stops} = require('./model.js')

// Compare the single-source planner against an independent all-pairs solution.
test('576 journey scenarios agree with a Floyd–Warshall reference', () => {
  const ids = Object.keys(stops)
  let checked = 0
  for (const rain of [false,true]) for (const peak of [false,true]) {
    for (const closed of [[],['central'],['museum'],['museum','central']]) {
      const distance = ids.map(a => ids.map(b => a === b && !closed.includes(a) ? 0 : Infinity))
      for (const edge of forecast({rain,peak})) {
        if (edge.access === 'stairs' || closed.includes(edge.a) || closed.includes(edge.b)) continue
        const a = ids.indexOf(edge.a), b = ids.indexOf(edge.b)
        distance[a][b] = distance[b][a] = edge.delay + edge.minutes
      }
      for (const k of ids.keys()) for (const i of ids.keys()) for (const j of ids.keys()) {
        distance[i][j] = Math.min(distance[i][j], distance[i][k]+distance[k][j])
      }
      for (const i of ids.keys()) for (const j of ids.keys()) {
        const {total} = plan({from:ids[i], to:ids[j], peak, rain, closed})
        const expected = distance[i][j]
        if (!Number.isFinite(expected)) assert.equal(total, null)
        else assert(total !== null && Math.abs(total-expected)<1e-8)
        checked++
      }
    }
  }
  assert.equal(checked, 576)
})
