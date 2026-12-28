'use strict'
const el = id => document.getElementById(id)
const hints = {
  review: '',
  rejected: 'Review closed. No ticket was sent.',
  failed: 'Ticket saved. Retry the failed Slack delivery without creating another ticket.',
  sent: 'Slack delivery complete. Sync the simulated status back to GitHub.',
  synced: 'Status synchronized. This handoff is complete.'
}
let runs = []
let selected = null
let busy = false

async function request(path, body) {
  const headers = {'X-FlowForge':'local'}
  const options = {headers}
  if (body) {
    headers['Content-Type'] = 'application/json'
    options.method = 'POST'
    options.body = JSON.stringify(body)
  }
  const response = await fetch(path, options)
  if (!response.ok) throw new Error('Request failed')
  return response.json()
}

function render() {
  const run = runs.find(row => row.id === selected) || runs[0]
  selected = run?.id
  el('empty').hidden = !!run
  el('detail').hidden = !run
  el('count').textContent = runs.length
  const list = el('runs')
  list.replaceChildren()
  if (!run) {
    const note = document.createElement('p')
    note.textContent = 'No runs yet'
    list.append(note)
    return
  }
  for (const row of runs) {
    const button = document.createElement('button')
    button.setAttribute('aria-current', String(row.id === selected))
    const name = document.createElement('strong')
    name.textContent = row.title
    const status = document.createElement('small')
    status.textContent = 'Run #' + row.id + ' · ' + row.state
    button.append(name, status)
    button.onclick = () => {
      selected = row.id
      render()
      el('detail').scrollIntoView({block:'nearest'})
    }
    list.append(button)
  }
  el('number').textContent = 'Run #' + run.id
  el('title').textContent = run.title
  el('state').textContent = run.state
  el('state').dataset.state = run.state
  el('review').hidden = run.state !== 'review'
  el('retry').hidden = run.state !== 'failed'
  el('sync').hidden = run.state !== 'sent'
  el('team').value = run.team
  el('fail').checked = false
  el('summary').textContent = run.state === 'review'
    ? 'AI suggestion · ' + run.team + ' · ' + Math.round(run.confidence * 100) + '% model confidence'
    : [run.team,run.ticket].filter(Boolean).join(' · ')
  el('hint').textContent = hints[run.state]
  el('history').replaceChildren(...run.events.map(event => {
    const item = document.createElement('li')
    const stamp = document.createElement('time')
    stamp.textContent = event.time
    item.append(event.text,stamp)
    return item
  }))
}

async function update(action) {
  if (busy) return
  busy = true
  el('error').hidden = true
  document.querySelectorAll('button, select, input').forEach(node => node.disabled = true)
  try {
    if (action) {
      const path = action === 'demo' ? '/api/demo' : '/api/runs/' + selected + '/' + action
      const body = action === 'approve' ? {team:el('team').value,fail:el('fail').checked} : {}
      const run = await request(path,body)
      selected = run.id
    }
    runs = await request('/api/runs')
    render()
  } catch {
    el('error').hidden = false
    el('error').textContent = 'Could not confirm the current state. Refresh the runs before trying again.'
  } finally {
    busy = false
    document.querySelectorAll('button, select, input').forEach(node => node.disabled = false)
  }
}
for (const action of ['demo','approve','reject','retry','sync']) {
  el(action).onclick = () => update(action)
}
el('refresh').onclick = () => update()
update()
