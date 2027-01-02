const $ = id => document.getElementById(id)
const key = location.hash.slice(1) || sessionStorage.getItem('key')
history.replaceState(null, '', '/')
if (key) sessionStorage.setItem('key', key)
let current, tab = 'Worklist'
const el = (parent, tag, text, cls = '') => {
  const n = document.createElement(tag)
  n.className = cls
  n.textContent = text
  parent.append(n)
  return n
}
async function fetchPlan(data) {
  const response = await fetch('/plan', {
    method: data ? 'POST' : 'GET',
    headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}
async function request(data) {
  $('msg').textContent = ''
  try {
    current = await fetchPlan(data)
    $('cap').value = current.rows.length || current.history.length ? current.cap : ''
    $('file').value = ''
    $('brief').disabled = $('report').disabled = !current.rows.length
    render()
  } catch (error) { $('msg').textContent = error.message }
}
function render() {
  const view = $('view')
  view.replaceChildren()
  const {rows, version} = current
  $('summary').textContent = rows.length + ' programs · ' +
    rows.filter(r => r.urgent && r.stage !== 'Done').length + ' due within 30 days'
  if (tab === 'Team') {
    const duties = ['Ranks open decisions', 'Combines timing and evidence', 'Calculates days left',
      'Flags missing links', 'Escalates costs', 'Calculates annual difference', 'Records progress and blockers']
    function tree(parent, name) {
      const node = el(parent, 'div', '', 'branch')
      el(node, 'b', name)
      el(node, 'div', duties[Object.keys(current.team).indexOf(name)] || 'Sets budget and reviews decisions')
      for (const [child, lead] of Object.entries(current.team)) if (lead === name) tree(node, child)
    }
    tree(el(view, 'div', 'Seven rule-based roles', 'box'), 'Owner')
    return
  }
  if (tab === 'History') {
    for (const [time, event] of current.history) {
      const box = el(view, 'div', event, 'box')
      el(box, 'div', new Date(time).toLocaleString())
    }
    if (!current.history.length) el(view, 'div', 'No decisions recorded yet.', 'box')
    return
  }
  if (!rows.length) el(view, 'div', 'Choose a CSV and annual limit, or try the fictional example.', 'box')
  for (const r of rows) {
    const card = el(view, 'article', '')
    const left = el(card, 'div', '')
    el(left, 'small', r.campus)
    el(left, 'h2', r.school)
    el(left, 'p', r.program)
    el(left, 'mark', r.timing, r.urgent ? 'warn' : '')
    el(left, 'div', r.when + ' · ' + r.basis)
    el(left, 'mark', r.total + ' annual · ' + r.budget, r.risk ? 'warn' : '')
    el(left, 'div', r.source)
    r.urls.forEach((url, i) => {
      const a = el(left, 'a', 'Source ' + (i + 1) + ' ↗ ')
      a.href = url
      a.rel = 'noopener noreferrer'
      a.target = '_blank'
    })
    const right = el(card, 'div', '')
    el(right, 'h3', r.action)
    const note = el(right, 'textarea', r.note)
    note.maxLength = 600
    note.placeholder = 'Decision, blocker or next step'
    note.setAttribute('aria-label', 'Note for ' + r.program)
    const controls = el(right, 'div', '', 'row')
    const select = el(controls, 'select', '')
    select.setAttribute('aria-label', 'Status for ' + r.program)
    for (const stage of ['To review','In progress','Blocked','Done']) el(select, 'option', stage)
    select.value = r.stage
    el(controls, 'button', 'Save', 'primary').onclick = () => request({version,id:r.id,stage:select.value,note:note.value})
  }
}
document.querySelectorAll('nav button').forEach(button => button.onclick = () => {
  if (!current) return
  document.querySelector('nav .active').classList.remove('active')
  button.classList.add('active')
  tab = button.textContent
  render()
})
$('import').onsubmit = async e => {
  e.preventDefault()
  const file = $('file').files[0]
  if (file && current?.rows.length && !confirm('Replace the current shortlist?')) return
  if (file && file.size > 3500000) { $('msg').textContent = 'File exceeds 3.5 MB.'; return }
  const data = {version:current?.version,cap:$('cap').value}
  if (file) data.csv = await file.text()
  await request(data)
}
$('sample').onclick = () => {
  if (current?.rows.length && !confirm('Replace the current shortlist with examples?')) return
  request({version:current?.version,cap:'30000',csv:'University,Program,Campus,Sheet total USD,Date or planning estimate,Date basis,Sources\nExample Hills,MS Computing,West,28500,Rolling,Recurring,\nExample Grove,MS Data Science,North,34000,2027-02-01,Planning estimate,'})
}
for (const id of ['report','brief']) $(id).onclick = async () => {
  $('msg').textContent = ''
  try {
    // Fetch without re-rendering so unsaved form fields survive the download.
    const saved = await fetchPlan()
    const a = document.createElement('a')
    a.download = id === 'report' ? 'GradPath.md' : 'gradpath-brief.json'
    const content = id === 'report' ? saved.report : JSON.stringify(saved.brief,null,2)
    a.href = URL.createObjectURL(new Blob([content]))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    if (saved.report !== current.report) {
      $('msg').textContent = 'Exported the latest saved plan. Copy your edits and reload to review the changes.'
    }
  } catch (error) { $('msg').textContent = error.message }
}
request()
