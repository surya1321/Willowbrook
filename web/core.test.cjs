const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'dist/core.js'),'utf8')
const {roles,sample,run,markdown,tell,advance,recall}=Function(source+'\nreturn {roles,sample,run,markdown,tell,advance,recall}')()
const issue={id:'QA-1',kind:'failure',owner:'QA',text:'Missing migration',next:'Restore fixture',status:'open'}

test('Each participant reports to and replies to every peer with the right context',async()=>{
  const updates=Object.fromEntries(roles.map(n=>[n,'Evidence from '+n]))
  const r=await run({...sample,updates})
  assert.equal(roles.length,17)
  assert.equal(r.messages.length,544)
  assert.deepEqual(Object.keys(r.outputs),roles)
  for(const from of roles){
    assert.equal(r.received[from].length,16)
    for(const to of roles){
      const pair=r.messages.filter(m=>m.from===from&&m.to===to)
      if(from===to){assert.equal(pair.length,0);continue}
      assert.deepEqual(pair.map(m=>m.round),[1,2])
      assert(pair[0].body.includes(updates[from]))
      assert(pair[1].body.includes(updates[to]))
      assert(r.received[to].includes(pair[1].id))
    }
  }
  assert(r.outputs.Engineering.summary.includes(sample.engineering))
  assert(r.outputs.Admissions.summary.includes(sample.ms))
})

test('Open, repeated, absent, resolved and reopened incidents retain an audit trail',async()=>{
  let previous=null
  const lifecycle=[issue,issue,null,{...issue,status:'resolved',next:'Fixture restored'},
    {...issue,kind:'pause',owner:'DevOps',next:'Await change window'}]
  for(const [i,event] of lifecycle.entries()){
    const before=JSON.stringify(previous)
    const r=await run({...sample,incidents:event?[event]:[]},null,previous)
    assert.equal(JSON.stringify(previous),before)
    assert.equal(r.world.day,i+1)
    assert.equal(r.world.incidents.length,1)
    assert.equal(r.world.incidents[0].history.length,[1,1,1,2,3][i])
    assert.equal(r.outputs.Historian.open,i===3?0:1)
    assert.equal(r.decision.summary,i===3?'Proceed to planning only':'Hold for review')
    if(i===4){
      assert(r.world.people.DevOps.task.includes('Await change window'))
      assert(r.digest.includes('DevOps QA-1'))
      const log=markdown(r)
      for(const text of ['Missing migration','Restore fixture','Fixture restored','Await change window','### 544.'])assert(log.includes(text))
    }
    previous=JSON.parse(JSON.stringify(r.world))
  }
})

test('Long-running simulation caps short-term memory and preserves stable IDs',async()=>{
  let previous
  for(let i=1;i<=7;i++){
    const r=await run({...sample,incidents:i===1?[issue]:[]},null,previous)
    if(i===1){
      tell(r.world,'Research','Venue closed for repairs')
      const spread=[]
      for(let k=0;k<4;k++){
        advance(r.world)
        spread.push(roles.filter(n=>r.world.people[n].alert).length)
      }
      assert.deepEqual(spread,[2,17,17,17])
      assert(recall(r.world.people.Risk,'Venue closed for repairs',r.world.time).some(e=>e.text.includes('Venue closed')))
    }else{
      assert.equal(r.outputs.Chief.history.length,3)
      assert.equal(r.world.people.Research.alert,undefined)
      for(let k=0;k<4;k++) advance(r.world)
    }
    assert.throws(()=>tell(r.world,'Chief','After hours'))
    previous=r.world
  }
  for(const p of Object.values(previous.people)){
    assert.equal(p.stream.length,160)
    assert(p.stream[0].id>1)
    assert.equal(new Set(p.stream.map(m=>m.id)).size,p.stream.length)
    assert(p.stream.every(m=>m.refs.every(id=>id<m.id)))
    assert(p.stream.some(m=>m.type==='reflection'))
  }
  assert.equal(previous.incidents[0].status,'open')
})

test('Reject invalid records before attempting paid requests',async()=>{
  let calls=0
  for(const bad of [{event:{to:'Nobody',text:'Hello'}},{limit:'-1'},{expenses:'Missing amount'},{updates:[]},{updates:{Nobody:'ok'}},
    {incidents:[issue,issue]},{incidents:[{...issue,owner:'Nobody'}]},
    {incidents:[{...issue,id:'../hello'}]},{incidents:[{...issue,status:'closed'}]}]){
    await assert.rejects(run({...sample,...bad},()=>{calls++}))
  }
  assert.equal(calls,0)
})

test('Mock model receives all inboxes and cannot override the budget',async()=>{
  let calls=0
  const r=await run({...sample,limit:'0.10',expenses:'A 0.10\nB 0.20'},async(name,job,goal,inbox)=>{
    if(job.startsWith('Review all peer'))assert.equal(Object.keys(inbox).length,16)
    calls++
    return 'Mock model suggests continuing'
  })
  assert.equal(calls,35)
  assert.equal(r.outputs.Budget.balance,-20)
  assert.equal(r.decision.summary,'Hold for review')
})

test('MS dates, funding and materials use one consistent program',async()=>{
 const input={...sample,asOf:'2030-01-02',programs:'Past | 2030-01-01 | 1 | 0 | none\nNext | 2030-01-05 | 1000.50 | 100 | transcript'}
 const r=await run(input)
 assert.match(r.digest,/3 days left/)
 assert.match(r.digest,/900.50/)
 assert.match(r.digest,/transcript/)
 assert.equal(r.decision.summary,'Hold for review')
 await assert.rejects(run({...input,programs:'Bad | 2030-02-30 | 0 | 0 | CV'}))
})
