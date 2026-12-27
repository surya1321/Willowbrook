const {test} = require('node:test')
const assert = require('node:assert/strict')
const {stops,plan,fit,forecast,evaluation} = require('./model.js')

const journey = {from:'harbor',to:'park'}
test('chronological holdout beats training mean',()=>{
  console.log(evaluation)
  assert.equal(evaluation.training,448)
  assert.equal(evaluation.holdout,112)
  assert(evaluation.mae > 0 && evaluation.mae < evaluation.baseline)
})
test('regression learns from labels and backs off for sparse contexts',()=>{
  assert.equal(fit([{edge:1,delay:4}])({edge:1,rain:true}),4)
  assert.equal(fit([{edge:1,delay:9}])({edge:2}),9)
  assert.throws(()=>fit([]))
  assert.throws(()=>fit([{edge:1,delay:Infinity}]))
  assert.throws(()=>forecast({peak:'false'}))
  assert(plan({...journey,peak:true}).total > plan(journey).total)
})
test('reroutes around Central, stops when both lifts close',()=>{
  assert.deepEqual(plan(journey).path,['harbor','wharf','central','garden','park'])
  assert.deepEqual(plan({...journey,closed:['central']}).path,['harbor','wharf','museum','garden','park'])
  assert.equal(plan({...journey,closed:['central','museum']}).total,null)
})
test('all endpoint pairs and four closure combinations respect accessibility',()=>{
  for (const from in stops) for (const to in stops)
    for (const closed of [[],['central'],['museum'],['central','museum']]) {
      const {path,legs,total} = plan({from,to,closed})
      const left = ['harbor','wharf']
      const impossible = closed.includes(from) || closed.includes(to) ||
        (closed.length===2 && left.includes(from)!==left.includes(to))
      assert.equal(total===null,impossible)
      if (impossible) continue
      assert.equal(path[0],from)
      assert.equal(path.at(-1),to)
      assert.equal(path.length,legs.length+1)
      assert(!path.some(s=>closed.includes(s)))
      assert(legs.every((leg,i)=>!leg.blocked && leg.access!=='stairs' && leg.from===path[i] && leg.to===path[i+1]))
      assert(Math.abs(total - legs.reduce((sum,e)=>sum+e.minutes+e.delay,0)) < 1e-8)
    }
})
test('reject invalid endpoints and closures',()=>{
  assert.throws(()=>plan({...journey,from:'constructor'}))
  assert.throws(()=>plan({...journey,closed:['broken']}))
})
