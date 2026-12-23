const total=2*roles.length*(roles.length-1)
const short=['Chief','Research','Accts','Budget','Risk','Strategy','Ops','Schedule','Comms','Review','Engineer','QA','DevOps','Admit','Funding','Apply','History']
$('seek').max=total-1
let dayView=false
let report,names,index=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,points=[],start=0
function draw(t){
 if(!report)return
 ctx.putImageData(background,0,0)
 if(dayView){
 const w=report.world
 points=names.map((n,i)=>{
 const [x,y]=w.step===2||w.step===3?stations[i]:homes[i]
 if(w.people[n].alert)label(x,y-29,'!','#983827')
 if(n===$('who').value)oval(x,y-5,11,11,'#ffe37a')
 person(x,y,i);label(x,y+9,short[i])
 return [x,y]
 })
 return
 }
 const m=report.messages[index],a=names.indexOf(m.from),b=names.indexOf(m.to)
 const plaza=stations
 const progress=!playing?1:(1-Math.cos(Math.PI*Math.min(1,Math.max(0,(t-start)/1250))))/2
 points=homes.map(([x,y],i)=>{
 const previous=report.messages[index-1]
 const was=previous && [previous.from,previous.to].includes(names[i])?1:0
 const walk=was*(1-progress)+((i===a||i===b)?progress:0)
 return [Math.round(x+(plaza[i][0]-x)*walk),Math.round(y+(plaza[i][1]-y)*walk+(walk>0&&walk<1?Math.sin(t/55):0))]
 })
 const [x,y]=points[a],[u,v]=points[b]
 for(let f=0;f<1;f+=.055)box(x+(u-x)*f,y+(v-y)*f-5,2,2,'#475552')
 let f=playing?(t%1700)/1700:.5
 oval(x+(u-x)*f,y+(v-y)*f-5,3,3,ink);oval(x+(u-x)*f,y+(v-y)*f-5,2,2,cream)
 points.forEach(([px,py],i)=>{
 if(i===a||i===b)oval(px,py-5,10,11,i===a?'#ffed67':'#fffce9')
 person(px,py,i)
 const title=short[i]
 label(px,py+9,title,i===a?'#963c26':ink)
 })
 const phrase=m.body.slice(0,32).split('\n')[0]+(m.body.length>32?'…':'')
 label(Math.min(547,Math.max(93,x)),y-30,phrase,cream,ink)
 box(x-2,y-28,5,3,cream);box(x-1,y-25,2,2,cream)
}
let lastDraw=0
function frame(t){
 if(playing&&t-start>3600){if(index===total-1)playing=false;else index++;update()}
 if(playing||t-start<1600||lastDraw<start+1250){draw(t);lastDraw=t}requestAnimationFrame(frame)
}
function update(){
 dayView=false;
 start=performance.now()
 const m=report.messages[index]
 $('seek').value=index;$('play').textContent=playing?'Pause':'Play'
 $('round').textContent=m.round===1?'01 / SHARING REPORTS':'02 / PEER RESPONSES'
 $('pair').textContent=m.from+' → '+m.to
 $('speech').textContent=m.body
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
 if(++matches>pageSize)return
 const btn=document.createElement('button'),title=document.createElement('b')
 title.textContent=m.id+' · '+m.from+' → '+m.to
 btn.append(title,m.body.slice(0,75)+(m.body.length>75?'…':''))
 btn.onclick=()=>jump(i)
 $('feed').append(btn)
 })
 $('more').hidden=matches<=pageSize
 if(more!==true)$('feed').scrollTop=0
}
$('more').onclick=()=>{pageSize+=32;feed(true)}
function show(r){
 $('digest').textContent=r.digest
 $('ledger').replaceChildren()
 $('case').replaceChildren(new Option('New incident',''))
 for(const item of r.world.incidents){
   const p=document.createElement('p')
   p.textContent=item.id+' · '+item.status+' · '+item.kind+' · '+item.owner+'\n'+item.text+' → '+item.next
   $('ledger').append(p)
   $('case').append(new Option(item.id+' · '+item.owner,item.id))
 }
 if(!r.world.incidents.length)$('ledger').textContent='No incidents recorded.'
 $('case').onchange()
 for(const field of $('updates').children)field.value=''


 report=r;names=Object.keys(r.outputs);index=0
 $('mode').textContent=r.mode.toUpperCase()+' · 17 AGENTS · MEETING REPLAY'
 $('goal').textContent=r.input.goal
 $('decision').textContent=r.decision.summary+' — '+r.outputs.Budget.summary+' · '+r.decision.basis.join(' · ')
 $('agent').replaceChildren(new Option('All agents',''),...names.map(n=>new Option(n,n)))
 for(const k of Object.keys(sample))document.querySelector('form').elements[k].value=r.input[k]??''
 feed();update();inspect();persist()
}
$('agent').onchange=feed
canvas.onclick=e=>{
 const bounds=canvas.getBoundingClientRect()
 const i=points.findIndex(([x,y])=>Math.abs(e.offsetX*640/bounds.width-x)<19&&Math.abs(e.offsetY*384/bounds.height-y)<17)
 if(i<0)return
 $('who').value=names[i];inspect()
 $('agent').value=names[i];feed();if(dayView){draw(0);return}jump(report.messages.findIndex(m=>m.from===names[i]))
}
$('prev').onclick=()=>jump(index-1);$('next').onclick=()=>jump(index+1)
$('seek').oninput=e=>jump(Number(e.target.value))
$('play').onclick=()=>{if(!playing&&index===total-1)index=0;playing=!playing;update()}
const dialog=document.querySelector('dialog')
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
 show(await run(data,null,$('carry').checked?structuredClone(report.world):null));dialog.close();$('error').textContent=''}catch(err){$('error').textContent=err.message}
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
 try{localStorage.setItem('willowbrook-v4',JSON.stringify(report));$('storage').textContent='Saved in this browser. '}
 catch{$('storage').textContent='Session only. Save state before closing. '}
}
const narrow=matchMedia('(max-width:940px)')
function placeDialogue(){
 if(narrow.matches)$('timeline').before($('chat'))
 else document.querySelector('aside').prepend($('chat'))
}
narrow.addEventListener('change',placeDialogue)
placeDialogue()
function inspect(){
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
 playing=false;dayView=true;$('play').textContent='Replay'
 inspect();persist();draw(0)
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
 try{saved=localStorage.getItem('willowbrook-v4')}catch{}
 if(saved){
   try{
     const data=JSON.parse(saved)
     validateSave(data)
     show(data);statusView()
   }catch{preserve=true;show(await run(sample))}
 }else show(await run(sample))
 requestAnimationFrame(frame)
}
boot()
