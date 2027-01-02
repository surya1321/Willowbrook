'use strict'
const {stops, plan, evaluation} = window.StepFree
const $ = id => document.getElementById(id)
const nameOf = id => stops[id][0]
for (const field of ['from','to']) {
  for (const id in stops) $(field).add(new Option(nameOf(id),id,id===(field==='from'?'harbor':'park'),id===(field==='from'?'harbor':'park')))
}
$('mae').textContent = 'Mean absolute error '+evaluation.mae.toFixed(2)+' min per segment · '+evaluation.holdout+' synthetic test cases · baseline '+evaluation.baseline.toFixed(2)+' min'
function svg(parent,type,attrs,text='') {
  const node = document.createElementNS('http://www.w3.org/2000/svg',type)
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value)
  node.textContent = text
  $(parent).append(node)
}
function render() {
  const closed = ['central','museum'].filter(id=>$(id).checked)
  const {edges,path,legs,total} = plan({from:$('from').value,to:$('to').value,closed,peak:$('peak').checked,rain:$('rain').checked})
  $('route').textContent = path.length ? path.map(nameOf).join(' → ') : 'No step-free route'
  $('time').textContent = total===null ? 'Unavailable' : total.toFixed(1)+' min'
  $('summary').textContent = total===null ? 'Try another station or restore a lift.' : legs.length ?
    'Includes '+legs.reduce((s,e)=>s+e.delay,0).toFixed(1)+' min predicted delay. Stairs excluded.' : 'Already at destination.'
  $('lines').replaceChildren()
  $('nodes').replaceChildren()
  $('legs').replaceChildren()
  for (const edge of edges) {
    const [,x1,y1]=stops[edge.a], [,x2,y2]=stops[edge.b]
    const active = legs.some(leg=>leg.id===edge.id)
    svg('lines','line',{x1,y1,x2,y2,stroke:active?'#274ec5':edge.blocked?'#b54333':'#7b8996','stroke-width':active?12:6,'stroke-dasharray':edge.blocked?'10 7':'none'})
  }
  for (const [id,[name,x,y]] of Object.entries(stops)) {
    const off = closed.includes(id)
    svg('nodes','circle',{cx:x,cy:y,r:12,stroke:off?'#b54333':path.includes(id)?'#274ec5':'#526579','stroke-width':6,fill:'#fff'})
    if (off) svg('nodes','path',{d:'M'+(x-6)+' '+(y-6)+'l12 12m0 -12l-12 12',stroke:'#b54333','stroke-width':3})
    const ty = id==='central'?y-25:y+40
    svg('nodes','text',{x,y:ty,'text-anchor':'middle','font-size':21,'font-weight':750,'paint-order':'stroke',stroke:'#fff','stroke-width':5,fill:'#132a45'},name)
  }
  if (!legs.length) $('legs').textContent = path.length ? 'No travel required.' : 'No accessible segments connect these stops.'
  for (const leg of legs) {
    const row = document.createElement('div')
    row.className = 'row'
    for (const text of [nameOf(leg.from)+' → '+nameOf(leg.to), (leg.minutes+leg.delay).toFixed(1)+' min']) {
      const label = document.createElement('span')
      label.textContent=text
      row.append(label)
    }
    $('legs').append(row)
  }
}
$('controls').onchange = render
$('reset').onclick = () => { HTMLFormElement.prototype.reset.call($('controls')); render() }
render()
