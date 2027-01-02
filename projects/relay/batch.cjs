'use strict'
const fs = require('node:fs')
const {predict} = require('./model.js')

// Each step passes structured data to the next one. The original text stays local.
function intake(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 1000)
    throw Error('Expected 1 to 1000 tickets')
  const ids = new Set()
  return rows.map(row => {
    if (!row || typeof row.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(row.id)
        || ids.has(row.id) || typeof row.text !== 'string' || !row.text.trim() || row.text.length > 4000)
      throw Error('Each ticket needs a unique simple ID and 1–4000 characters of text')
    ids.add(row.id)
    return {id:row.id, text:row.text.trim()}
  })
}

function triage(ticket) {
  return {...ticket, suggestion:predict(ticket.text)}
}

function review(ticket, seen) {
  const {id, text, suggestion} = ticket
  const key = text.toLowerCase().replace(/\s+/g,' ')
  const duplicateOf = seen.get(key)
  if (!duplicateOf) seen.set(key,id)
  const reasons = []
  if (duplicateOf) reasons.push('Possible duplicate')
  if (suggestion.team === 'Review') reasons.push('Insufficient or mixed evidence')
  if (/\b(fraud|stolen|unauthorized|hacked|compromised)\b/i.test(text))
    reasons.push('Sensitive report')
  return {id, suggestion, queue:reasons.length ? 'Review' : suggestion.team,
          duplicateOf:duplicateOf || null, reasons}
}

function coordinate(rows) {
  const seen = new Map()
  const tickets = intake(rows).map(triage).map(ticket => review(ticket, seen))
  const counts = {}
  for (const {queue} of tickets) counts[queue] = (counts[queue] || 0) + 1
  return {counts,tickets}
}

module.exports = {coordinate}
if (require.main === module) {
  try {
    const rows = JSON.parse(fs.readFileSync(process.argv[2] || 0,'utf8'))
    console.log(JSON.stringify(coordinate(rows),null,2))
  } catch {
    console.error('Could not process batch. Check the file and ticket format in README.md.')
    process.exitCode = 1
  }
}
