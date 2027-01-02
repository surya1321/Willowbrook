// All network and observation data are fictional. Times are in minutes.
(() => {
  'use strict'
  const stops = {
    harbor: ['Harbor', 64, 184], wharf: ['Wharf', 176, 184],
    central: ['Central', 320, 74], museum: ['Museum', 320, 294],
    garden: ['Garden', 464, 184], park: ['Park', 576, 184]
  }
  const network = [
    ['harbor','wharf',3], ['wharf','central',3,'central'],
    ['central','garden',3,'central'], ['wharf','museum',5,'museum'],
    ['museum','garden',5,'museum'], ['garden','park',3],
    ['wharf','garden',2,'stairs']
  ].map(([a,b,minutes,access='level'],id) => ({id,a,b,minutes,access}))

  // Synthetic observation generator. Forecasting only sees labeled training rows.
  function history() {
    let seed = 3271
    function random() {
      seed = (1664525 * seed + 1013904223) >>> 0
      return seed / 4294967296
    }
    const rows = []
    for (let day=0; day<40; day++) {
      for (const edge of network) {
        for (const peak of [false,true]) {
          const rain = random() < 0.35
          const lift = Number(edge.access === 'central' || edge.access === 'museum')
          const delay = 0.15 + edge.minutes * 0.07 + 0.36 * lift +
            Number(peak) * (0.9 + lift * 0.55) + Number(rain) * 0.52 + random() * 0.8
          rows.push({day, edge:edge.id, peak, rain, delay})
        }
      }
    }
    return rows
  }
  // Fit conditional mean regression with shrinkage toward each segment's mean.
  function fit(rows) {
    if (!rows.length) throw Error('Training data required')
    const buckets = new Map()
    for (const {edge,peak,rain,delay} of rows) {
      if (!Number.isFinite(delay) || delay < 0) throw Error('Invalid delay')
      for (const key of ['all',edge,[edge,peak,rain].join('/')]) {
        const stats = buckets.get(key) || {n:0,sum:0}
        stats.n++
        stats.sum += delay
        buckets.set(key,stats)
      }
    }
    return ({edge,peak,rain}) => {
      const prior = buckets.get(edge) || buckets.get('all')
      const stats = buckets.get([edge,peak,rain].join('/')) || {n:0,sum:0}
      return (stats.sum + 2 * prior.sum / prior.n) / (stats.n + 2)
    }
  }
  const observations = history()
  const train = observations.filter(row=>row.day<32)
  const holdout = observations.filter(row=>row.day>=32)
  const predict = fit(train)
  const mean = train.reduce((total,row)=>total+row.delay,0) / train.length
  const mae = model => holdout.reduce((sum,row)=>sum+Math.abs(row.delay-model(row)),0) / holdout.length
  const evaluation = {training:train.length, holdout:holdout.length, mae:mae(predict), baseline:mae(()=>mean)}

  function forecast({peak=false,rain=false}={}) {
    if (typeof peak !== 'boolean' || typeof rain !== 'boolean') throw Error('Invalid conditions')
    return network.map(edge=>({...edge, delay:predict({edge:edge.id,peak,rain})}))
  }
  function plan({from,to,closed=[],peak=false,rain=false}) {
    if (![from,to].every(id=>Object.hasOwn(stops,id))) throw Error('Unknown stop')
    if (!Array.isArray(closed) || closed.some(id=>!['central','museum'].includes(id)))
      throw Error('Unknown lift')
    const edges = forecast({peak,rain}).map(edge=>({...edge,
      blocked:edge.access==='stairs' || closed.includes(edge.access)
    }))
    if (closed.includes(from) || closed.includes(to)) return {edges,path:[],legs:[],total:null}
    const pending = new Set(Object.keys(stops))
    const best = new Map([[from,{path:[from],legs:[],total:0}]])
    while (pending.size) {
      const node = [...pending].filter(id=>best.has(id)).sort((a,b)=>best.get(a).total-best.get(b).total)[0]
      if (!node) break
      const current = best.get(node)
      if (node===to) return {edges,...current}
      pending.delete(node)
      for (const edge of edges) {
        if (edge.blocked) continue
        const next = edge.a===node ? edge.b : edge.b===node ? edge.a : null
        if (!pending.has(next)) continue
        const total = current.total+edge.minutes+edge.delay
        if (total < (best.get(next)?.total ?? Infinity)) {
          best.set(next,{total,path:[...current.path,next],legs:[...current.legs,{...edge,from:node,to:next}]})
        }
      }
    }
    return {edges,path:[],legs:[],total:null}
  }
  const api = {stops,network,fit,forecast,plan,evaluation}
  if (typeof module !== 'undefined') module.exports = api
  else window.StepFree = api
})()
