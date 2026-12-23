'use strict'
// One writer on one local filesystem. All personal data lives outside tracked files.
const fs = require('node:fs')
const path = require('node:path')
const {randomUUID} = require('node:crypto')
const {run, roles, advance, tell, advise, markdown} = require('./office.cjs')

const root = 'runtime'
const at = (...parts) => path.join(root, ...parts)
const exists = fs.existsSync
const read = file => fs.readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const stamp = () => new Date().toISOString()
const pad = n => String(n).padStart(2, '0')
const dateKey = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const clock = d => pad(d.getHours())+':'+pad(d.getMinutes())
const datePattern = /^\d{4}-\d{2}-\d{2}$/

function write(file, contents) {
  const temp = file+'.'+randomUUID()
  fs.writeFileSync(temp, contents, {flag:'wx',mode:0o600,flush:true})
  fs.renameSync(temp,file)
}
function log(note) {
  fs.appendFileSync(at('historian.md'),'- '+stamp()+' · '+note+'\n',{mode:0o600,flush:true})
}
function settings(args) {
  const flags = ['--watch','--telegram','--ai','--retry-delivery']
  const schedule = args.filter(a=>a.startsWith('--at='))
  if(schedule.length>1 || args.some(a=>!flags.includes(a)&&!/^--at=([01]\d|2[0-3]):[0-5]\d$/.test(a)))
    throw Error('Expected [--watch] [--at=HH:MM] [--ai] [--telegram] [--retry-delivery]')
  const retry = args.includes('--retry-delivery')
  if(retry&&(!args.includes('--telegram')||args.includes('--watch')))
    throw Error('--retry-delivery requires --telegram in a one-time run')
  return {watch:args.includes('--watch'),time:schedule[0]?.slice(5)||'09:00',
    ai:args.includes('--ai'),telegram:args.includes('--telegram'),retry}
}
function acquire(day) {
  // Publish the PID atomically. Never expire a live writer during a long model call.
  const lock = at('writer.pid')
  const mine = at('writer-'+randomUUID())
  fs.writeFileSync(mine,String(process.pid),{flag:'wx',mode:0o600})
  try {
    try {
      fs.linkSync(mine,lock)
    } catch(e) {
      if(e.code!=='EEXIST')throw e
      // One recovery worker. Re-check ownership after taking the guard.
      const guard=at('recover.pid')
      fs.linkSync(mine,guard)
      try {
        if(exists(lock)){
          const pid=Number(read(lock))
          if(!Number.isSafeInteger(pid)||pid<=0)throw Error('Invalid writer PID. See DAILY.md.')
          try{
            process.kill(pid,0)
            throw Error('Writer active. Retry when the current meeting finishes.')
          } catch(err){
            if(err.code!=='ESRCH')throw err
          }
          if(Number(read(lock))!==pid)throw Error('Writer changed. Retry later.')
          record(day,'interrupted','pause','Recovered an interrupted writer.','Check for incomplete work and duplicate API charges.')
          fs.unlinkSync(lock)
        }
        fs.linkSync(mine,lock)
      } finally {fs.unlinkSync(guard)}
    }
    return ()=>fs.unlinkSync(lock)
  } finally { fs.unlinkSync(mine) }
}
function operations() {
  const file = at('incidents.json')
  const items = exists(file)?json(file):[]
  if(!Array.isArray(items))throw Error('Invalid runtime incident ledger')
  return items
}
// Persist across failed runs, even when no meeting could be published that day.
function record(day,code,kind,text,next) {
  const all = operations()
  const item = {id:'ops-'+day+'-'+code,owner:'Historian',kind,status:'open',text,next}
  if(all.some(x=>x.id===item.id))return
  all.push(item)
  write(at('incidents.json'),JSON.stringify(all,null,2))
  log(item.id+' · '+text+' · '+next)
}
const stages = {
  input:['Daily brief unavailable or malformed.','Check brief.json and the example schema.'],
  history:['Saved daily history unreadable.','Restore the last complete runtime folder from backup.'],
  model:['AI meeting failed.','Check model settings and quotas before a manual retry.'],
  meeting:['Meeting could not complete.','Check the brief fields and run the test suite.'],
  storage:['Daily archive could not be published.','Check storage and filesystem permissions.'],
  delivery:['Telegram acceptance unconfirmed.','Check Telegram before retrying to avoid duplicates.']
}
// Reject incomplete archives before reuse or delivery. Never regenerate a paid run here.
function readArchive(day) {
  const saved=json(at(day,'report.json'))
  if(saved.calendarDate!==day || !Array.isArray(saved.world?.incidents) ||
     !Number.isInteger(saved.world.day) || saved.world.step!==4 ||
     !roles.every(n=>Array.isArray(saved.world.people?.[n]?.stream)) ||
     !saved.digest?.trim())throw Error('Missing state')
  const journal=read(at(day,'meeting.md'))
  const digest=read(at(day,'digest.txt'))
  if(!journal.startsWith('# Daily meeting · '+day+'\n') || !journal.includes('## Daily check-in') ||
     !digest.startsWith('Willowbrook · '+day+'\n') || !digest.endsWith(saved.digest+'\n'))
    throw Error('Incomplete meeting archive')
  return {saved,digest}
}
function previous(day) {
  const dates=fs.readdirSync(root).filter(x=>datePattern.test(x)).sort()
  const last=dates.at(-1)
  if(!last)return
  if(last>=day)throw Error('Clock or previous date conflict')
  const {saved}=readArchive(last)
  const gap=(Date.parse(day)-Date.parse(last))/86400000-1
  if(gap>0)record(day,'gap','pause',gap+' calendar day(s) missed after '+last+'.','Check host uptime and missed updates.')
  return saved.world
}
function brief(day,prior) {
  const input=json('brief.json')
  if(!input||typeof input.goal!=='string'||!input.goal.trim()||!Array.isArray(input.incidents??[]))
    throw Error('Invalid brief')
  if(input.event&&(!roles.includes(input.event.to)||typeof input.event.text!=='string'||!input.event.text.trim()))
    throw Error('Invalid event')
  const seen=new Set((input.incidents||[]).map(i=>i.id))
  for(const incident of prior?.incidents||[])seen.add(incident.id)
  input.incidents=[...(input.incidents||[]),...operations().filter(i=>!seen.has(i.id))]
  const updated=dateKey(fs.statSync('brief.json').mtime)
  const note=updated===day?'Brief edited today.':'Reusing brief edited '+updated+'. Updates may be stale.'
  input.asOf=day
  if(updated!==day){delete input.updates;delete input.event}
  if(process.env.WILLOWBROOK_REPO){
    // Only local counts and the abbreviated revision enter the brief. Never run repository code.
    const git=(...args)=>require('node:child_process').execFileSync('git',args,{
      cwd:process.env.WILLOWBROOK_REPO,encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe']
    }).trim()
    const head=git('rev-parse','--short','HEAD')
    const count=git('rev-list','--count','--since=24 hours ago','HEAD')
    input.updates??={}
    input.updates.Engineering=['Git HEAD '+head+' · '+count+(count==='1'?' commit':' commits')+' in 24h',input.updates.Engineering].filter(Boolean).join(' · ')
  }
  let provenance=''
  if(exists(at('work','latest.json'))){
    const work=json(at('work','latest.json'))
    const age=Date.now()-Date.parse(work.started)
    const matches=(!work.goal||work.goal===input.goal)&&(!input.focus||!work.scope||input.focus===work.scope)
    if(!matches)provenance='Work record belongs to another priority. Results excluded.'
    else if(dateKey(new Date(work.started))===day && age>=0 && age<86400000){
      input.updates??={}
      for(const [role,summary] of Object.entries(work.updates)){
        if(!roles.includes(role)||typeof summary!=='string')throw Error('Invalid evidence record')
        input.updates[role]=[input.updates[role],summary].filter(Boolean).join(' · ')
      }
      const failed=Object.entries(work.results).filter(([,s])=>s==='blocked').map(([k])=>k)
      if(failed.length)input.incidents.push({id:'work-'+work.id,owner:'Historian',kind:'blocker',
        status:'open',text:'Unverified tasks · '+failed.join(', '),next:'Inspect work.md and retry affected tasks.'})
      provenance='Evidence · '+work.id+' at '+work.revision.slice(0,10)
    }else provenance='No fresh work record. Earlier results excluded.'
  }
  return {input,note:[note,provenance].filter(Boolean).join(' ')}
}
async function publish(day,opt,setStage) {
  setStage('history')
  const prior=previous(day)
  setStage('input')
  const {input,note}=brief(day,prior)
  setStage(opt.ai?'model':'meeting')
  if(opt.ai&&(!process.env.OPENAI_API_KEY||typeof advise!=='function'))throw Error('Missing model configuration')
  if(operations().some(item=>item.id.startsWith('ops-'+day+'-')))log(day+' · Retrying a paused or failed meeting.')
  const report=await run(input,opt.ai?advise:null,prior)
  setStage('meeting')
  if(input.event)tell(report.world,input.event.to,input.event.text)
  for(let i=0;i<4;i++)advance(report.world)
  if(!report.digest?.trim()||report.messages.length!==2*roles.length*(roles.length-1))
    throw Error('Incomplete report')
  report.calendarDate=day
  const digest=['Willowbrook · '+day,note,report.world.caution,report.digest].filter(Boolean).join('\n')+'\n'
  const journal='# Daily meeting · '+day+'\n\n'+note+'\n\n'+markdown(report)
  setStage('storage')
  const folder=at('.building-'+randomUUID())
  fs.mkdirSync(folder,{mode:0o700})
  write(path.join(folder,'meeting.md'),journal)
  write(path.join(folder,'report.json'),JSON.stringify(report))
  write(path.join(folder,'digest.txt'),digest)
  fs.renameSync(folder,at(day))
  log(day+' · Meeting saved. '+note)
}
async function deliver(day,digest,opt) {
  const state=at(day,'telegram.json')
  if(exists(state)){
    const status=json(state).status
    if(status==='accepted')return
    if(!opt.retry)throw Error('Unconfirmed delivery')
    log(day+' · Explicit delivery retry requested.')
  }
  const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat}=process.env
  if(!/^\d+:[A-Za-z0-9_-]+$/.test(token||'')||!/^\d+$/.test(chat||''))throw Error('Missing private Telegram configuration')
  if(digest.length>4096)throw Error('Digest exceeds Telegram message limit')
  // A timeout could mean the provider accepted the request. Never auto-resend.
  write(state,JSON.stringify({status:'pending',time:stamp()}))
  const response=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{'content-type':'application/json'},
    body:JSON.stringify({chat_id:chat,text:digest,link_preview_options:{is_disabled:true}})
  })
  const result=await response.json()
  if(!response.ok||!result.ok||!result.result?.message_id)throw Error('Telegram declined')
  write(state,JSON.stringify({status:'accepted',time:stamp(),message:result.result.message_id}))
  log(day+' · Telegram accepted the digest.')
}
async function tick(opt,now=new Date()){
  if(opt.watch&&clock(now)<opt.time)return
  fs.mkdirSync(root,{recursive:true,mode:0o700})
  const day=dateKey(now)
  const release=acquire(day)
  let stage='storage'
  try{
    if(exists(at('PAUSE'))){
      record(day,'pause','pause','Scheduler paused by operator.','Review the pause and resume when ready.')
      return 'Paused'
    }
    if(opt.retry&&(!exists(at(day))||!exists(at(day,'telegram.json'))))return 'No pending delivery to retry'
    if(!exists(at(day))){
      await publish(day,opt,s=>{stage=s})
    }
    stage='history'
    const {digest}=readArchive(day)
    if(opt.telegram){
      stage='delivery'
      await deliver(day,digest,opt)
    }
    return digest
  } catch {
    const [reason,next]=stages[stage]
    record(day,stage,'failure',reason,next)
    throw Error(reason+' '+next)
  } finally {release()}
}
async function main(args=process.argv.slice(2)) {
  const opt=settings(args)
  if(!opt.watch){ console.log(await tick(opt));return }
  console.log('Willowbrook daily scheduler · '+opt.time+' local time')
  let previousStatus='',failedDay='',completedDay=''
  while(true){
    const now=new Date()
    if(dateKey(now)!==failedDay && dateKey(now)!==completedDay){
      try{
        const status=await tick(opt,now)
        if(status&&status!==previousStatus)console.log(status)
        if(status&&status!=='Paused')completedDay=dateKey(now)
        previousStatus=status
      }catch(e){
        // Never repeat billable runs or ambiguous sends in an unattended loop.
        failedDay=dateKey(now)
        console.error(stamp(),e.message,'Correct and retry manually today.')
      }
    }
    await new Promise(resolve=>setTimeout(resolve,60000))
  }
}
module.exports={tick,settings,dateKey}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
