'use strict'
const $ = id => document.getElementById(id)
const {teams,predict} = globalThis.RelayModel
const tickets = []
let active, filter = 'All'

function add(author,subject,text) {
  active = {id:1041+tickets.length,author,subject,text,model:predict(text),decision:null}
  tickets.unshift(active)
}
add('Jordan Ellis','A question about my order','Can someone check on this for me? I’m not sure what to do next.')
add('Maya Ross','Parcel still in transit','My package hasn’t arrived. The tracking number shows the shipment has been delayed for six days.')
add('Theo Park','App crashes on launch','Since the latest update, the app crashes with an error whenever I try to open it.')
add('Lila Cruz','Locked out of my account','I forgot my password and the reset link expired. Could you help me sign in again?')
add('Sam Patel','Charged twice for my subscription','Hi, I was charged twice for my monthly subscription. Both payments appear on my credit card statement, but I only received one invoice. Could you refund the duplicate charge?')

function show(parent,tag,text,cls='') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  parent.append(node)
  return node
}
for(const name of ['',...teams]) $('team').add(new Option(name || 'Choose team',name))
function render() {
  const count = tickets.filter(t => t.decision).length
  $('counts').textContent = (tickets.length-count)+' pending · '+count+' decided'
  $('export').disabled = !count
  for(const tab of $('tabs').children) tab.setAttribute('aria-pressed',tab.textContent===filter)
  const visible = tickets.filter(t => filter==='All' || Boolean(t.decision)===(filter==='Decided'))
  if(!visible.includes(active)) active = visible[0]
  const list = $('list')
  list.replaceChildren()
  for(const t of visible) {
    const item = show(list,'button','','ticket')
    item.setAttribute('aria-pressed',t===active)
    const line = show(item,'span','','row')
    show(line,'span',(t.decision?'✓ ':'')+'#'+t.id+' · '+t.author)
    const team = t.decision?.team || t.model.team
    show(line,'span',team,'tag '+team)
    show(item,'b',t.subject)
    show(item,'small',t.text)
    item.onclick = () => {
      active = t
      $('notice').textContent = ''
      render()
      if(matchMedia('(max-width:760px)').matches) $('detail').scrollIntoView({block:'nearest'})
    }
  }
  $('detail').hidden = !active
  $('empty').hidden = Boolean(active)
  if(!active) return
  const {id,subject,author,text,decision,model} = active
  $('reference').textContent = 'TICKET #'+id
  $('status').className = decision?'done':'queued'
  $('status').textContent = decision?'Decided · '+decision.team:'Pending review'
  $('subject').textContent = subject
  $('author').textContent = author
  $('message').textContent = text
  $('suggestion').textContent = model.team==='Review'?'Manual review':model.team
  $('score').textContent = model.confidence+' / 100'
  $('bar').style.width = model.confidence+'%'
  $('keywords').textContent = model.keywords.length?'Matched terms':'No matching terms'
  for(const term of model.keywords) show($('keywords'),'span',term)
  $('team').value = decision?.team || (model.team==='Review'?'':model.team)
  $('confirm').textContent = decision?'Update team':'Confirm team'
}
for(const tab of $('tabs').children) tab.onclick = () => {
  filter = tab.textContent
  $('notice').textContent = ''
  render()
}
$('decision').onsubmit = event => {
  event.preventDefault()
  const {id,text,model} = active
  const team = $('team').value
  if(!teams.includes(team)) return
  active.decision = {id,text,suggestion:model.team,team,score:model.confidence,
    keywords:model.keywords,decidedAt:new Date().toISOString()}
  $('notice').textContent = 'Saved #'+id+' for '+team+'.'
  render()
}
$('newTicket').onclick = () => $('compose').showModal()
$('cancel').onclick = () => $('compose').close()
$('ticketText').oninput = () => $('ticketText').setCustomValidity('')
$('ticketForm').onsubmit = event => {
  event.preventDefault()
  const text = $('ticketText').value.trim()
  if(!text){
    $('ticketText').setCustomValidity('Enter a message.')
    $('ticketText').reportValidity()
    return
  }
  add('You','New request #'+(1041+tickets.length),text)
  filter = 'All'
  $('compose').close()
  $('ticketForm').reset()
  $('list').scrollTop = 0
  $('notice').textContent = ''
  render()
}
$('export').onclick = () => {
  const records = tickets.map(t => t.decision).filter(Boolean)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}))
  a.download = 'relay-decisions.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
render()
