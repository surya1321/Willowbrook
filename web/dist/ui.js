const paths={
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
users:'M14 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8 3a4 4 0 1 0 .01 0M16 4a4 4 0 0 1 0 7M17 14a5 5 0 0 1 5 5',
book:'M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 19a2 2 0 0 1 2-2h15M8 8h7M8 12h4',
help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3l-1 1v1M12 17v.2',
plus:'M5 12h14M12 5v14',sun:'M12 7a5 5 0 1 0 .01 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
prev:'M6 5v14M18 5L9 12l9 7z',next:'M18 5v14M6 5l9 7-9 7z',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
chat:'M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2M8 9h8M8 13h5',
search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',link:'M10 14l4-4M9 7l2-2a5.6 5.6 0 0 1 8 8l-2 2M15 17l-2 2a5.6 5.6 0 0 1-8-8l2-2',
play:'M6 4l13 8-13 8z',pause:'M7 5h3v14H7zM15 5h3v14h-3z'
}
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','next','prev'].includes(name)?'currentColor':'none')+'"><path d="'+paths[name]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
const faces=roles.map((role,i)=>{
 ctx.clearRect(0,0,24,24)
 person(12,22,i)
 const face=document.createElement('canvas')
 face.width=face.height=24
 face.getContext('2d').drawImage(canvas,0,0,24,24,0,0,24,24)
 const img=new Image()
 img.src=face.toDataURL();img.alt='';img.className='sprite';img.style.background=colors[i]+'33'
 return img
})
function face(n){return faces[roles.indexOf(n)].cloneNode()}
let speed=1
function route(){
 const key=['agents','journal'].includes(location.hash.slice(1))?location.hash.slice(1):'town'
 for(const a of document.querySelectorAll('nav a')){
   const active=a.dataset.page===key
   a.classList.toggle('current',active)
   if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
   $(a.dataset.page).hidden=!active
 }
 document.querySelector('.scene').classList.remove('zoom')
 $('heading').textContent={town:'Morning standup',agents:'Agent directory',journal:'Meeting journal'}[key]
 if(key!=='town'&&report){playing=false;setPlay()}
 window.scrollTo(0,0)
}
function setPlay(){
 $('play').innerHTML='<i>'+icon(playing?'pause':'play')+'</i>'+(playing?'Pause':'Play')
 $('play').title=playing?'Pause meeting':'Play meeting'
}
function focusRole(n){
 $('who').value=n;statusView()
}
function highlight(){
 document.querySelectorAll('.identity').forEach(el=>el.classList.toggle('active',el.dataset.name===$('who').value))
 $('focus').textContent=$('who').value
 $('date').textContent='Day '+report.world.day+' · '+String(report.world.time%24).padStart(2,'0')+':00'
}
function locationChange(){route();if(report)inspect()}
function setup(){
 roles.forEach((n,i)=>{
  const btn=document.createElement('button'),col=document.createElement('span'),site=document.createElement('small')
  btn.className='identity';btn.dataset.name=n;site.textContent=sites[i];col.append(n,site);btn.append(face(n),col)
  btn.onclick=()=>{focusRole(n);document.querySelector('#agents .panel').scrollIntoView({block:'nearest'})}
  $('roster').append(btn)
 })
 window.onhashchange=locationChange
 route()
 $('help').onclick=()=>$('guide').showModal()
 $('got').onclick=()=>$('guide').close()
 $('load').onclick=()=>$('file').click()
 $('reset').onclick=async()=>{if(confirm('Replace this browser’s current town with sample data? Save your state first to keep a copy.')){preserve=false;show(await run(sample));location.hash='town'}}
 $('view').onclick=()=>{location.hash='town';$('agent').value=$('who').value;feed();statusView()}
 $('search').oninput=()=>feed()
 $('find').onclick=()=>{const s=$('search');s.hidden=!s.hidden;if(s.hidden){s.value='';feed()}else s.focus()}
 $('speed').onclick=()=>{speed=speed===4?1:speed*2;$('speed').textContent=speed+'×'}
 const scene=document.querySelector('.scene')
 $('fullscreen').onclick=()=>{const large=scene.classList.toggle('zoom');$('fullscreen').title=large?'Exit enlarged view':'Enlarge town';$('fullscreen').setAttribute('aria-label',$('fullscreen').title)}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&scene.classList.contains('zoom'))$('fullscreen').click()})
 $('copy').onclick=async()=>{
   const url=location.origin+location.pathname
   try{await navigator.clipboard.writeText(url);$('copy').textContent='Link copied';setTimeout(()=>$('copy').textContent='Copy demo link',2200)}
   catch{prompt('Copy the demo URL',url)}
 }
}
const total=2*roles.length*(roles.length-1)
const short=['Chief','Research','Accts','Budget','Risk','Strategy','Ops','Schedule','Comms','Review','Engineer','QA','DevOps','Admit','Funding','Apply','History']
$('seek').max=total-1
let hovered=-1,showNames=false
function bubble(x,y,text,active=false){
 const w=Math.min(184,Math.max(26,Math.ceil(text.length*5.45)+14))
 const left=Math.max(3,Math.min(637-w,Math.round(x-w/2))),top=y-44
 const border=active?'#3a4d52':'#687e7c'
 bevel(left,top+2,w,18,'#3449554d')
 bevel(left,top,w,18,border)
 bevel(left+1,top+1,w-2,16,'#ffffff')
 const tail=Math.max(left+6,Math.min(left+w-6,x))
 for(let j=0;j<5;j++){
    box(tail-4+j,top+17+j,9-2*j,1,border)
    if(j<4)box(tail-3+j,top+17+j,7-2*j,1,'#fff')
 }
 ctx.fillStyle='#283b43';ctx.font='bold 9px monospace';ctx.textAlign='center'
 ctx.fillText(text,left+w/2,top+12,w-8)
}
function roleLabel(x,y,i){
 if(showNames||hovered===i)label(x,y+10,short[i])
}
$('names').onclick=()=>{showNames=!showNames;$('names').setAttribute('aria-pressed',showNames);draw(performance.now())}
canvas.addEventListener('pointermove',e=>{
 const bounds=canvas.getBoundingClientRect()
 const n=points.findIndex(([x,y])=>Math.abs(e.offsetX*640/bounds.width-x)<17&&Math.abs(e.offsetY*384/bounds.height-y+7)<16)
 if(n!==hovered){hovered=n;draw(performance.now())}
})
canvas.addEventListener('pointerleave',()=>{hovered=-1;draw(performance.now())})
let dayView=false
let report,names,index=0,playing=false,points=[],start=0
function draw(t){
 if(!report)return
 ctx.putImageData(background,0,0)
 if(dayView){
 const w=report.world
 points=names.map((n,i)=>{
 const [x,y]=w.step===2||w.step===3?stations[i]:homes[i]
 if(w.people[n].alert)bubble(x,y,'!')
 if(n===$('who').value)oval(x,y-5,11,11,'#ffe37a')
 person(x,y,i);roleLabel(x,y,i)
 return [x,y]
 })
 return
 }
 const m=report.messages[index],a=names.indexOf(m.from),b=names.indexOf(m.to)
 const plaza=stations
 const progress=!playing?1:(1-Math.cos(Math.PI*Math.min(1,Math.max(0,(t-start)/(1100/speed)))))/2
 points=homes.map(([x,y],i)=>{
 const previous=report.messages[index-1]
 const was=previous && [previous.from,previous.to].includes(names[i])?1:0
 const walk=was*(1-progress)+((i===a||i===b)?progress:0)
 return [Math.round(x+(plaza[i][0]-x)*walk),Math.round(y+(plaza[i][1]-y)*walk+(walk>0&&walk<1?Math.sin(t/55):0))]
 })
 const [x,y]=points[a],[u,v]=points[b]
 if(playing){
    const f=(t%1600)/1600
    const dx=x+(u-x)*f,dy=y+(v-y)*f-7-Math.sin(f*Math.PI)*12
    box(dx-4,dy-3,9,7,ink);box(dx-3,dy-2,7,5,'#fffde8')
    box(dx-2,dy-1,5,1,'#ff9267');box(dx-1,dy,3,1,'#ff9267')
 }
 points.forEach(([px,py],i)=>{
   if(i===a||i===b)oval(px,py,10,3,i===a?'#ffae41':'#7cdacc')
   const walking=playing&&progress<1&&([a,b].includes(i)||[report.messages[index-1]?.from,report.messages[index-1]?.to].includes(names[i]))
   person(px,py,i,walking?(Math.floor(t/140)%2?1:-1):0)
   roleLabel(px,py,i)
 })
 if(!showNames){
   for(const i of [2,4,8,10,13]){
      const [px,py]=points[i]
      if(i===a||i===b||Math.abs(px-x)<120&&Math.abs(py-y)<47||Math.abs(px-u)<55&&Math.abs(py-v)<38)continue
      bubble(px,py,short[i].slice(0,2).toUpperCase()+'  ...')
   }
 }
 const line=m.body.split('\n')[0]
 const phrase=line.length>27?line.slice(0,26).trimEnd()+'…':line
 if(Math.abs(x-u)>115||Math.abs(y-v)>35)bubble(u,v,short[b]+' ...')
 bubble(x,y,phrase,true)
 if(!showNames){label(x,y+11,short[a],'#ffeb99',ink);label(u,v+11,short[b])}
}
let lastDraw=0
function frame(t){
 if(playing&&t-start>4200/speed){if(index===total-1)playing=false;else index++;update()}
 if(playing||t-start<1600||lastDraw<start+1250){draw(t);lastDraw=t}requestAnimationFrame(frame)
}
function update(){
 dayView=false;
 start=performance.now()
 const m=report.messages[index]
 $('seek').value=index;setPlay()
 $('round').textContent=m.round===1?'REPORT':'REPLY'
 $('pair').textContent=m.from+' → '+m.to
 $('portrait').replaceChildren(face(m.from))
 $('speech').textContent=m.body
 const active=$('feed').querySelector('.active')
 if(active)active.classList.remove('active')
 if(index>=pageSize&&!$('agent').value&&!$('search').value){pageSize=Math.min(total,index+32);feed(true)}
 const hit=$('feed').querySelector('[data-num="'+index+'"]')
 if(hit){
   hit.classList.add('active')
   const sc=hit.parentNode.parentNode
   const line=hit.getBoundingClientRect(),bounds=sc.getBoundingClientRect()
   if(line.bottom>bounds.bottom||line.top<bounds.top)sc.scrollTop+=line.top-bounds.top
 }
 $('count').textContent=(index+1)+' / '+total
}
function jump(i){playing=false;index=(i+total)%total;update()}
let pageSize=32
function feed(more=false){
 if(more!==true)pageSize=32
 let matches=0
 const who=$('agent').value
 $('feed').replaceChildren()
 report.messages.forEach((m,i)=>{
 if(who && m.from!==who && m.to!==who)return
 if(![m.from,m.to,m.body].join(' ').toLowerCase().includes($('search').value.trim().toLowerCase()))return
 if(++matches>pageSize)return
 const btn=document.createElement('button')
 btn.className='entry'+(index===i?' active':'');btn.dataset.num=i
 const text=document.createElement('span'),role=document.createElement('strong'),to=document.createElement('em'),excerpt=document.createElement('p')
 to.textContent=' to '+m.to;role.append(m.from,to);excerpt.textContent=m.body
 text.append(role,excerpt);btn.append(face(m.from),text)
 btn.onclick=()=>jump(i)
 $('feed').append(btn)
 })
 $('matches').textContent=matches
 if(!matches){const p=document.createElement('p');p.style.padding='18px';p.textContent='No matching messages.';$('feed').append(p)}
 $('more').hidden=matches<=pageSize
 if(more!==true)$('feed').parentNode.scrollTop=0
}
$('more').onclick=()=>{pageSize+=32;feed(true)}
function show(r){
 $('search').value=''
 $('digest').textContent=r.digest
 $('ledger').replaceChildren()
 $('case').replaceChildren(new Option('New incident',''))
 for(const item of r.world.incidents){
   const p=document.createElement('p')
   p.textContent=item.id+' · '+item.status+' · '+item.kind+' · '+item.owner+'\n'+item.text+' → '+item.next
   p.textContent+='\n'+item.history.map(e=>'Day '+e.day+' · '+e.status+' · '+e.next).join('\n')
   $('ledger').append(p)
   $('case').append(new Option(item.id+' · '+item.owner,item.id))
 }
 if(!r.world.incidents.length)$('ledger').textContent='No incidents recorded.'
 $('case').onchange()
 for(const field of $('updates').children)field.value=''


 report=r;names=Object.keys(r.outputs);index=0
 $('mode').textContent=r.mode==='Offline rules'?'AGENT SIMULATION':'IMPORTED MEETING'
 $('goal').textContent=r.input.goal
 $('decision').textContent=r.decision.summary+' — '+r.outputs.Budget.summary+' · '+r.decision.basis.join(' · ')
 $('agent').replaceChildren(new Option('All agents',''),...names.map(n=>new Option(n,n)))
 for(const k of Object.keys(sample))document.querySelector('form').elements[k].value=r.input[k]??''
 feed();update();inspect();persist()
}
$('agent').onchange=()=>{feed();const first=$('feed').querySelector('button');if(first)first.click()}
canvas.onclick=e=>{
 const bounds=canvas.getBoundingClientRect()
 const i=points.findIndex(([x,y])=>Math.abs(e.offsetX*640/bounds.width-x)<19&&Math.abs(e.offsetY*384/bounds.height-y)<17)
 if(i<0)return
 $('who').value=names[i];inspect()
 $('search').value='';$('agent').value=names[i];feed();jump(report.messages.findIndex(m=>m.from===names[i]))
}
$('prev').onclick=()=>jump(index-1);$('next').onclick=()=>jump(index+1)
$('seek').oninput=e=>jump(Number(e.target.value))
$('play').onclick=()=>{if(!playing&&index===total-1)index=0;playing=!playing;update()}
const dialog=$('brief')
$('open').onclick=()=>{jump(index);dialog.showModal()}
$('close').onclick=()=>dialog.close()
$('owner').replaceChildren(...roles.map(n=>new Option(n,n)))
for(const name of roles){
 const field=document.createElement('input')
 field.placeholder=name+' · reported progress'
 field.setAttribute('aria-label',name+' progress')
 field.id='progress-'+name
 $('updates').append(field)
}
$('case').onchange=()=>{
 const x=report?.world.incidents.find(i=>i.id===$('case').value)
 $('kind').value=x?.kind||'blocker'
 $('owner').value=x?.owner||'Engineering'
 $('problem').value=x?.text||''
 $('action').value=x?.next||''
 $('status').value=x?.status||'open'
}
$('incident').onclick=()=>{$('record').open=true;$('open').click();$('case').focus()}
$('text').onclick=()=>{
 const link=document.createElement('a')
 link.download='digest.txt'
 link.href=URL.createObjectURL(new Blob([report.digest],{type:'text/plain'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 try{const data=Object.fromEntries(new FormData(e.target));data.currency=data.currency.toUpperCase()
 data.updates={}
 for(const n of roles){
   const line=$('progress-'+n).value.trim()
   if(line)data.updates[n]=line
 }
 if($('case').value||$('problem').value||$('action').value){
   data.incidents=[{id:$('case').value||'INC-'+Date.now(),owner:$('owner').value,kind:$('kind').value,
     text:$('problem').value.trim(),next:$('action').value.trim(),status:$('status').value}]
 }
 show(await run(data,null,$('carry').checked?structuredClone(report.world):null));dialog.close();location.hash='town';$('error').textContent=''}catch(err){$('error').textContent=err.message}
}
$('save').onclick=()=>{
 const link=document.createElement('a')
 link.download='meeting-'+Date.now()+'.md'
 link.href=URL.createObjectURL(new Blob([markdown(report)],{type:'text/markdown'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
$('file').onchange=async e=>{
 try{const file=e.target.files[0];if(!file||file.size>32000000)throw Error();const r=JSON.parse(await file.text())
 validateSave(r)
 show(r)
 }catch{alert('Choose a meeting JSON created by office.cjs.')}
}
$('who').replaceChildren(...roles.map(n=>new Option(n,n)))
let preserve=false
function persist(){
 if(preserve){$('storage').textContent='Saved state unreadable. Using session storage only. Download state before closing.';return}
 try{localStorage.setItem('willowbrook-demo-1',JSON.stringify(report));$('storage').textContent='Saved in this browser. '}
 catch{$('storage').textContent='Session only. Save state before closing. '}
}
function inspect(){
 highlight()
 const w=report.world,a=w.people[$('who').value]
 if(w.caution)$('decision').textContent=w.caution+' · '+report.outputs.Budget.summary
 $('clock').textContent='DAY '+w.day+' · '+w.time%24+':00 · '+a.site
 $('step').disabled=$('finish').disabled=$('tell').disabled=w.step>=4
 $('mind').textContent='Now · '+a.task+'\n'+(w.step===4?'Day complete. Use New brief to begin the next day.':'Next · '+a.plan[w.step])+
 '\nReflection · '+a.stream.filter(m=>m.type==='reflection').at(-1)?.text+
 '\nContacts · '+(Object.keys(a.contacts).join(', ')||'No encounters yet')+
 '\n'+a.stream.length+' memories · '+a.stream.at(-1).text
}
function statusView(){
 playing=false;dayView=true;setPlay()
 inspect();persist();draw(0)
 const name=$('who').value
 $('portrait').replaceChildren(face(name));$('pair').textContent=name
 $('round').textContent=report.world.people[name].site
 $('speech').textContent=report.world.people[name].task
}
$('who').onchange=statusView
$('step').onclick=()=>{advance(report.world);statusView()}
$('finish').onclick=()=>{while(report.world.step<4)advance(report.world);statusView()}
$('tell').onclick=()=>{
 const msg=$('note').value.trim()
 if(!msg){$('note').focus();return}
 tell(report.world,$('who').value,msg);$('note').value='';statusView()
}
$('query').onclick=()=>{
 statusView()
 const w=report.world
 const hits=recall(w.people[$('who').value],$('note').value||w.goal,w.time)
 $('mind').textContent=hits.map(h=>'#'+h.id+' · '+h.score+' / 3 · '+h.text).join('\n\n')
 persist()
}
$('briefExport').onclick=()=>{
 const link=document.createElement('a')
 const data={...report.input,incidents:report.world.incidents.map(({history,...current})=>current)}
 delete data.asOf
 link.download='brief.json'
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
$('backup').onclick=()=>{
 const link=document.createElement('a')
 link.download='town-day-'+report.world.day+'.json'
 link.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
function validateSave(r){
 if(!validWorld(r)||r.messages.length!==total||Object.keys(r.outputs).join()!==roles.join()||
    !r.messages.every(m=>roles.includes(m.from)&&roles.includes(m.to)&&typeof m.body==='string')||
    typeof r.mode!=='string'||!r.outputs.Budget.summary||!Array.isArray(r.decision.basis))throw Error('Invalid town data')
 markdown(r)
}
function validWorld(r){
 const w=r.world
 if(!w||!Number.isInteger(w.step)||w.step<0||w.step>4||!Number.isInteger(w.day)||!Number.isFinite(w.time))return false
 incidentLedger(w.incidents,[],w.day+1)
 return Array.isArray(w.events)&&roles.every(n=>{
   const a=w.people[n]
   return Array.isArray(a.plan)&&a.contacts&&a.stream.length&&a.stream.every(m=>typeof m.text==='string')&&sites.includes(a.site)
 })
}
async function boot(){
 let saved
 try{saved=localStorage.getItem('willowbrook-demo-1')}catch{}
 if(saved){
   try{
     const data=JSON.parse(saved)
     validateSave(data)
     show(data)
   }catch{preserve=true;show(await run(sample))}
 }else show(await run(sample))
 requestAnimationFrame(frame)
}
setup()
boot()
