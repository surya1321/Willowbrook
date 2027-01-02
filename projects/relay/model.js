// Offline, positive-evidence text classifier trained once per page load.
// The score describes model support, not a calibrated probability of correctness.
(() => {
  'use strict'
  const training = {
    Billing: [
      'My credit card was charged twice for a subscription',
      'Please refund the duplicate charge on my card',
      'I need an invoice with the right tax details',
      'The payment for my subscription was declined',
      'Please send a receipt for my payment',
      'A duplicate invoice appeared on my statement',
      'My debit card payment failed during checkout',
      'I want to cancel the renewal and request a refund',
      'Unexpected billing charge after my trial ended',
      'Where is the refund for the annual plan',
      'Why was I charged twice for a single order',
      'Please update the billing address on my invoice'
    ],
    Account: [
      'I cannot log in after resetting my password',
      'My password reset link has expired',
      'I am locked out of my account and need access',
      'The verification code for my login never arrived',
      'I need to change my email address to sign in',
      'I cannot access the account after changing phones',
      'The two factor authentication code is invalid',
      'My login fails even with a new password',
      'Please unlock my profile and reset my password',
      'Unable to sign in with my email and verification code',
      'My account is locked after several login attempts',
      'Recover my account after losing my authenticator'
    ],
    Technical: [
      'The app crashes when I upload a file',
      'A blank screen appears after the latest update',
      'The dashboard freezes and the page stops responding',
      'The API returns a server error on every request',
      'My file upload hangs with a timeout error',
      'The mobile app keeps crashing on startup',
      'I get a 500 error when loading the dashboard',
      'The page will not load on my browser',
      'The app is stuck on a loading screen',
      'After the update sync stopped working on mobile',
      'My browser freezes during the export and download',
      'The API connection times out with a timeout'
    ],
    Delivery: [
      'My package has not arrived yet',
      'The tracking number for my shipment is incorrect',
      'My order is marked delivered but the parcel is missing',
      'Please change the delivery address before shipping',
      'The courier has delayed my shipment again',
      'I received the wrong item in my order',
      'The package arrived damaged and an item was missing',
      'Please send the tracking link for my parcel',
      'My order is late and shipping is delayed',
      'Can you confirm the expected delivery date',
      'My tracking status has been stuck in transit',
      'The courier delivered my package to the wrong house'
    ]
  }
  const teams = Object.freeze(Object.keys(training))
  const stop = new Set(('a after again am an and appeared appears are as at be been before but can cannot ' +
    'date details did do during even every expected for from get has have how i in is it keeps ' +
    'latest me my need never new no not of on or out please request right send several single ' +
    'status the this to unable was want when where why will with working yet you').split(' '))

  function terms(text) {
    const words = text.toLowerCase().replace(/\blog[ -]in\b/g, 'login').replace(/\bsign[ -]in\b/g, 'signin')
      .match(/[a-z0-9]+/g) || []
    return new Set(words.filter(word => !stop.has(word)))
  }

  // Train class centroids using document frequency, with a discount for
  // terms shared across teams. Equal class sizes give uniform prior support.
  const weights = new Map()
  for (const [index, team] of teams.entries()) {
    for (const example of training[team]) {
      for (const term of terms(example)) {
        if (!weights.has(term)) weights.set(term, teams.map(() => 0))
        weights.get(term)[index]++
      }
    }
  }
  for (const [term, counts] of weights) {
    const idf = Math.log(teams.length / counts.filter(Boolean).length)
    weights.set(term, counts.map(count => Math.log1p(count) * idf))
  }

  function predict(text) {
    const scores = teams.map((team, index) => ({team, index, score: 0}))
    const evidence = []
    for (const term of terms(typeof text === 'string' ? text : '')) {
      const vector = weights.get(term)
      if (!vector) continue
      for (const item of scores) item.score += vector[item.index]
      evidence.push({term, vector})
    }
    scores.sort((a, b) => b.score - a.score)
    const [best, second] = scores
    const total = scores.reduce((sum, item) => sum + item.score, 0)
    const share = total ? best.score / total : 0
    const strength = Math.min(1, best.score / 2.8)
    const confidence = Math.round(100 * share * strength)
    const team = confidence >= 55 && second.score < best.score * 0.55 ? best.team : 'Review'
    // For ambiguous requests, surface the strongest terms from either side.
    const weight = vector => team === 'Review' ? Math.max(...vector) : vector[best.index]
    const keywords = evidence.filter(item => weight(item.vector) > 0)
      .sort((a, b) => weight(b.vector) - weight(a.vector))
      .slice(0, 5).map(item => item.term)
    return {team, confidence, keywords}
  }

  const model = Object.freeze({predict, teams})
  globalThis.RelayModel = model
  if (typeof module !== 'undefined' && module.exports) module.exports = model
})()
