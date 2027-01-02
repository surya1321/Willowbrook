// Original tile and sprite art. All coordinates are in map pixels.
const $=id=>document.getElementById(id), canvas=document.querySelector('canvas')
canvas.width=640
canvas.height=384
const ctx=canvas.getContext('2d')
ctx.imageSmoothingEnabled=false
const ink='#293247',cream='#fff8dc'
function box(x,y,w,h,c){
 ctx.fillStyle=c
 ctx.fillRect(Math.round(x),Math.round(y),w,h)
}
function oval(x,y,w,h,c){
 for(let i=-h;i<=h;i++){
   const d=Math.round(w*Math.sqrt(1-i*i/h/h))
   box(x-d,y+i,2*d+1,1,c)
 }
}
function bevel(x,y,w,h,c){
 box(x+1,y,w-2,h,c)
 box(x,y+1,w,h-2,c)
}
// Each hex digit encodes one row of a four-pixel-wide glyph.
const glyphs={
 A:'699f99',B:'e9e99e',C:'788887',D:'e9999e',E:'f8e88f',F:'f8e888',G:'788b97',
 H:'999f99',I:'e4444e',J:'7222a4',K:'9acaa9',L:'88888f',M:'9ff999',N:'9ddbb9',
 O:'699996',P:'e99e88',Q:'6999b7',R:'e99ea9',S:'78861e',T:'f22222',U:'999996',
 V:'999966',W:'999ff9',X:'996699',Y:'996222',Z:'f1248f','!':'222202',' ':'000000',
 '0':'699996','1':'262227','2':'69124f','3':'e1611e','4':'999f11','5':'f8e11e',
 '6':'688e96','7':'f12244','8':'696996','9':'699711','-':'000e00'
}
function label(x,y,t,bg='#fffef8',fg='#364754'){
 const text=String(t),upper=text.toUpperCase()
 const pixel=text.length<=14&&/^[A-Z0-9 !-]+$/.test(upper)
 ctx.font='bold 9px monospace'
 ctx.textAlign='center'
 const hw=Math.ceil((pixel?text.length*5:ctx.measureText(text).width)/2)+4
 x=Math.max(hw+2,Math.min(638-hw,Math.round(x)))
 y=Math.round(y)
 bevel(x-hw-1,y-9,2*hw+2,15,'#36475455')
 bevel(x-hw-1,y-10,2*hw+2,14,'#485462')
 bevel(x-hw,y-9,2*hw,12,bg)
 if(!pixel){
   ctx.fillStyle=fg
   ctx.fillText(text,x,y)
   return
 }
 for(let i=0;i<text.length;i++)
   for(let j=0;j<6;j++){
     const row=parseInt(glyphs[upper[i]][j],16)
     for(let p=0;p<4;p++)if(row&(8>>p))box(x-hw+4+5*i+p,y-6+j,1,1,fg)
   }
}
// Presentation titles preserve the role IDs used by all saved meetings.
const titleFor=n=>n==='Chief'?'President':n==='Strategy'?'CEO':n
const homes=[[320,129],[85,216],[512,216],[554,216],[128,216],[320,216],
 [419,349],[461,349],[59,349],[101,349],[163,349],[200,349],[237,349],
 [525,349],[560,349],[595,349],[320,349]]
const stations=homes.map(([x,y])=>[x,y+11])
const offices=[
 [320,106,98,0,'President'],[320,195,60,5,'CEO'],
 [106,195,50,1,'Library'],[533,195,50,3,'Treasury'],
 [80,328,45,8,'Studio'],[200,328,45,10,'Lab'],[320,328,45,16,'Archive'],
 [440,328,45,6,'Workshop'],[560,328,45,13,'Campus']
]
// Walk via the avenues. The President takes the west stairs around the CEO office.
function meetingPoint(i,role){
 if(role<0)return homes[i]
 return [role===0?237:403,251]
}
function walkToMeeting(i,current,previous,t){
 const seat=m=>!m?-1:m.from===names[i]?0:m.to===names[i]?1:-1
 const a=seat(previous),b=seat(current)
 if(a===b||t===1)return meetingPoint(i,b)
 const [x,y]=homes[i],lane=i===0?250:x
 const route=[[x,y]]
 if(i===0)route.push([lane,y])
 if(y>300){
   const alley=20+120*Math.round((x-20)/120)
   route.push([x,363],[alley,363],[alley,251])
 }
 else route.push([lane,251])
 if(a>=0&&b>=0)route.splice(0,route.length,meetingPoint(i,a),meetingPoint(i,b))
 else{
   route.push(meetingPoint(i,Math.max(a,b)))
   if(a>=0)route.reverse()
 }
 const v=t*(route.length-1),k=Math.floor(v)
 return route[k].map((n,j)=>Math.round(n+(route[k+1][j]-n)*(v-k)))
}
function mapAgent(event,points){
 const bounds=canvas.getBoundingClientRect()
 const x=event.offsetX*640/bounds.width,y=event.offsetY*384/bounds.height
 const index=points.findIndex(([u,v])=>Math.abs(u-x)<16&&Math.abs(v-6-y)<17)
 if(index>=0)return index
 return offices.find(([u,v,r])=>Math.abs(u-x)<r&&y<=v&&y>v-(r>80?85:58))?.[3]??-1
}
const colors=['#f0543c','#ae72dc','#4fb1a4','#f19d25','#d95388','#5e9af0','#9359dc','#32b7d5','#ef8155','#a87b60','#4f88cf','#de4c47','#6cbb47','#bf6cc6','#ebae34','#4eae8b','#c85870']
function person(x,y,i,step=0){
 const skin=['#ffc990','#b9724a','#efac74','#ffddac','#a4694b'][i%5]
 const hair=['#663933','#394161','#b55731','#dd9243','#532f4a','#724c35'][i%6]
 const hi=['#a9673d','#64638a','#f18445','#ffd565','#974961','#af7a54'][i%6]
 const palette={k:'#302739',s:skin,h:hair,l:hi,c:colors[i],w:'#fff7cf',b:'#475878',p:'#ee876e'}
 const sprite=[
 '    kkkkkkk    ',
 '  kkhhllllhkk  ',
 ' khhlllhhhhhlk ',
 ' khlhhhhhhhhhk ',
 'khhhhshhshhhhlk',
 'khhhssshssshhhk',
 'khssskssskssshk',
 'khssskssskssshk',
 ' khspssssssphk ',
 '  khssssssshk  ',
 '   kksssss kk  ',
 '  kcckwcwkcck  ',
 ' kccckwcwkccck ',
 ' ksskccwcckssk ',
 ' ksskccccckssk ',
 '  kkkbbbbbbkk  ',
 '    kbbkbbk    ',
 '   kwwkkkwwk   ',
 '   kkkk kkkk   ']
 if(i%4===0){
   sprite[1]='  kkccccccckk  '
   sprite[2]=' kccccwwwcccck '
   sprite[3]=' kccccccccccck '
   sprite[4]='kccccccccccckkk'
 } else if(i%4===1){
   sprite[9]=' khhssssssshhk '
   sprite[10]=' khhkssssskhhk '
   sprite[11]=' khhckwcwkchhk '
 } else if(i%4===2){
   sprite[6]='khskkkkskkkkshk'
   sprite[7]='khskwskkkwskshk'
   sprite[8]=' khskkksskkkhk '
 }
 if(step){
   sprite[18]=step>0?'   kkkk        ':'        kkkk   '
   sprite[17]=step>0?'   kwwkkkkk    ':'    kkkkkwwk   '
 }
 oval(x,y,7,2,'#40364570')
 sprite.forEach((row,j)=>{
   for(let n=0;n<row.length;n++)if(palette[row[n]])box(x+n-7,y+j-19,1,1,palette[row[n]])
 })
}
function paintTown(){
 let seed=1892
 function rnd(n){seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
 function pick(list){return list[rnd(list.length)]}
 const dark='#574b4c',wood='#b7623f',oak='#dc8d4f',gold='#ffc667',mint='#75d76c'
 function tree(x,y){
   oval(x,y,14,4,'#579c54')
   box(x-4,y-9,9,11,dark);box(x-3,y-9,6,10,'#a9683f');box(x,y-9,2,8,wood)
   for(const [dx,dy,r] of [[0,0,14],[-8,-1,8],[8,-1,8],[0,-10,11],[-2,-16,8]]){
     const left=x+dx,top=y-13+dy
     oval(left,top,r,r-2,'#376f50')
     oval(left,top-2,r-1,r-3,'#449956')
     oval(left-1,top-4,r-3,r-4,'#63bf59')
     box(left-4,top-r+1,6,2,'#b3eb61')
     box(left-7,top-r+4,4,2,'#b3eb61')
     box(left+1,top-r+5,4,2,'#72d858')
   }
 }
 function flowers(x,y){
   const petal=pick(['#fffce9','#ff748b','#ffe355','#fff9ce'])
   for(const [dx,dy] of [[0,0],[6,2],[4,-4]]){
     box(x+dx-2,y+dy+1,5,2,'#409c56');box(x+dx,y+dy-2,1,4,petal)
     box(x+dx-2,y+dy-1,5,2,petal);box(x+dx,y+dy-1,1,1,wood)
   }
 }
 function path(x,y,w,h){
   bevel(x-2,y-2,w+4,h+4,'#9aca56')
   bevel(x-1,y-1,w+2,h+2,'#edd980')
   bevel(x,y,w,h,'#fff59b')
   for(let i=0;i<w*h/66;i++){
     const u=x+1+rnd(w-5),v=y+1+rnd(h-4)
     box(u,v,2+rnd(3),1,pick(['#f4e290','#eeda86','#fffbc4']))
   }
 }
 box(0,0,640,384,'#aff278')
 for(let i=0;i<4400;i++){
   const x=rnd(640),y=rnd(384)
   box(x,y,rnd(5)+2,2,pick(['#a5ed70','#9ee975','#bdfb83']))
   if(i%8===0){box(x,y,2,3,'#76cb62');box(x+3,y-1,1,3,'#76cb62')}
 }
 for(let i=0;i<120;i++)flowers(rnd(640),rnd(384))
 // A raised northern garden and twin spring-fed pools.
 const stone='#6c5360'
 for(const [y,h,c] of [[98,29,'#648a4a'],[98,26,'#965549'],[98,22,'#d98b53'],[98,11,'#f6b96c'],[98,7,'#79c754']])box(0,y,640,h,c)
 for(let x=0;x<640;x+=13){
   box(x,109,3,12,'#ac6947');box(x+2,109,8,3,'#ffd681')
   box(x+5,119,6,2,'#b16c49');box(x,104,10,2,'#45994e')
 }
 for(let x=0;x<670;x+=23)tree(x,19+rnd(5))
 for(const cx of [107,533]){
   for(let y=44;y<=104;y+=3){
     const width=Math.round(62*Math.sqrt(1-((y-74)/32)**2))+rnd(5)
     for(const [d,c] of [[0,'#438c59'],[2,'#dca25f'],[4,'#ffdf8d'],[6,'#b9ffff'],[8,'#62d9f2'],[12,'#459edc']])
       box(cx-width+d,y,2*(width-d),3,c)
     for(let i=0;i<3;i++)box(cx-width+12+rnd(width*2-30),y,6,1,'#9ceffa')
   }
   for(const x of [cx-27,cx+34]){
     oval(x,84,7,4,'#27769e');oval(x,82,6,3,'#62ca70')
     box(x-3,77,7,3,'#ff7298');box(x-1,75,3,4,cream)
   }
   for(const x of [cx-75,cx-53,cx+53,cx+75])tree(x,51)
   for(let x=cx-28;x<cx+31;x+=22)tree(x,36)
   for(let x=cx-85;x<=cx+85;x+=170)tree(x,95)
   for(let j=-16;j<=16;j++){
     box(cx+j,97,1,30,pick(['#48a1e1','#57c1ed','#79dbfa']))
     box(cx+j,99+rnd(3),1,rnd(15)+3,'#bcf6ff')
     if(j%5===0)oval(cx+j,127+rnd(3),5,3,'#e0ffff')
   }
   for(let x=cx-72;x<cx+80;x+=15)flowers(x,131)
 }
 for(const x of [106,320,533])path(x-19,180,38,76)
 for(const x of [80,200,320,440,560])path(x-17,245,34,141)
 path(-5,230,650,36)
 for(const x of [80,106,200,320,440,533,560])box(x-15,226,30,44,'#fce598')
 for(const x of [9,631])for(let y=43;y<390;y+=27)tree(x,y)
 for(const x of [198,442]){
   for(let y=52;y<230;y+=27)tree(x,y)
   for(const dx of [-23,23])for(let j=0;j<3;j++)flowers(x+dx,152+25*j)
 }
 for(const x of [20,140,260,380,500,620]){
   path(x-7,260,14,109)
   for(let j=0;j<4;j++)flowers(x+6,283+j*17)
 }
 for(let x=0;x<660;x+=23)tree(x,407+rnd(4))
 function rail(x,y,w){
   box(x,y-5,w,6,stone);box(x,y-4,w,3,'#ffc578')
   for(let i=0;i<w;i+=13){
     box(x+i,y-10,6,15,stone);box(x+i+1,y-9,4,13,oak);box(x+i+1,y-9,4,5,'#ffe79e')
   }
 }
 for(const x of [43,153,487,597]){
   box(x-3,194,6,9,stone);box(x-2,194,4,7,oak)
   oval(x,191,8,7,'#288561');oval(x,188,7,6,'#75cd53')
   flowers(x-3,187)
 }
 for(const x of [26,374]){
   rail(x,218,66);rail(x+174,218,66)
 }
 // A small fountain divides the two speaking positions.
 for(const [y,r,h,c] of [[251,22,12,'#bf925b'],[248,22,12,stone],[247,21,11,cream],[247,19,9,'#5981ad'],[248,18,8,'#65dbff']])oval(320,y,r,h,c)
 oval(320,249,7,3,'#398bc4');box(317,237,7,12,'#8692af');box(318,237,3,12,cream)
 oval(320,238,10,4,stone);oval(320,237,10,4,cream);oval(320,237,8,3,'#54b3ec')
 for(const x of [313,325]){
   box(x,237,3,12,'#86ecff');box(x,238,1,10,cream);box(x-2,249,6,1,cream)
 }
 box(319,228,3,11,'#54bafa');box(319,228,1,9,cream);oval(320,228,4,2,'#82ecff')
 for(const x of [33,133,462,562]){
   bevel(x,241,45,13,'#bd8652');bevel(x,240,45,12,cream);bevel(x+1,241,43,10,'#68c05d')
   for(let j=0;j<4;j++)flowers(x+4+j*10,247)
 }

 for(const x of [227,413]){
   path(x-4,126,8,81)
   for(let j=0;j<5;j++)flowers(x-3,133+16*j)
 }
 // Four-tone roof tiles, stepped eaves and a contrasting ridge.
 const roofs=[
 ['#883452','#c43a52','#f25750','#ff9880'],
 ['#354277','#4856ad','#5683ed','#8ac6ff'],
 ['#523b78','#8052ac','#aa76de','#ddafff'],
 ['#885231','#c77728','#f6aa36','#ffdf72'],
 ['#81315a','#c5467d','#f1739a','#ffc0bb'],
 ['#215671','#197e9c','#2eb4c4','#81ece4'],
 ['#574681','#7656b1','#9674e5','#c7b3ff'],
 ['#8c4433','#c35a39','#f2833f','#ffc476'],
 ['#226054','#268d70','#44c18a','#94ed97']
 ]
 function roof(cx,y,r,h,p){
   for(let i=0;i<h;i++){
     const a=r-Math.floor((h-i)/3)
     box(cx-a,y+i,a*2,1,dark)
     box(cx-a+2,y+i,2*a-4,1,p[i%5===4?1:i%5===0?3:2])
     if(i%5!==4)for(let x=cx-a+8;x<cx+a-5;x+=10)box(x,y+i,1,1,p[1])
     box(cx-a+2,y+i,2,1,p[3]);box(cx+a-5,y+i,3,1,p[0])
   }
   bevel(cx-r+Math.floor(h/3)-1,y-3,2*(r-Math.floor(h/3))+2,6,dark)
   box(cx-r+Math.floor(h/3),y-2,2*(r-Math.floor(h/3)),3,p[3])
   box(cx-r,y+h,2*r,5,dark);box(cx-r+1,y+h,2*r-2,2,p[1])
   box(cx-r+1,y+h+2,2*r-2,1,p[0])
 }
 function windowPane(x,y){
   box(x-8,y-1,16,18,stone);box(x-7,y,14,15,'#fff5c2')
   box(x-6,y+1,12,13,'#35628d');box(x-5,y+3,10,10,'#66cbef')
   for(let j=0;j<6;j++)box(x-5+j,y+8-j,2,2,'#b9fcff')
   box(x-1,y+1,2,13,cream);box(x-6,y+6,12,1,cream)
   box(x-9,y+15,18,3,stone);box(x-8,y+15,16,2,cream)
 }
 function facade(cx,y,r){
   bevel(cx-r-2,y-29,2*r+4,34,'#52895b')
   box(cx-r,y-36,2*r,37,dark);box(cx-r+2,y-35,2*r-4,34,'#ffedbc')
   for(let j=6;j<32;j+=6)box(cx-r+2,y-j,2*r-4,1,'#f6cf96')
   box(cx-r+2,y-6,2*r-4,5,'#ac7771');box(cx-r+2,y-6,2*r-4,2,'#eab38a')
   for(const sign of [-1,1]){
     const x=cx+sign*(r-6)
     box(x-3,y-33,6,30,'#d39d80');box(x-2,y-33,3,28,cream)
     if(r>22)windowPane(cx+sign*Math.round(r*.59),y-24)
   }
   if(r===22)return
   box(cx-10,y-23,20,24,dark);box(cx-8,y-21,16,21,'#40527a')
   for(const x of [cx-7,cx+1]){
     box(x,y-19,6,18,'#ad563c');box(x,y-18,6,8,'#70ccea')
     box(x+1,y-8,4,6,oak);box(x+2,y-9,2,2,gold)
   }
   box(cx-13,y,26,4,stone);box(cx-12,y,24,2,cream)
 }
 function flag(x,y){
   box(x-1,y,3,24,dark);box(x,y,1,23,cream)
   box(x-2,y-3,5,5,stone);box(x-1,y-2,3,3,gold)
   for(let j=0;j<11;j++){
     box(x+2,y+2+j,15-Math.min(j,10-j),1,'#a6384a')
     box(x+2,y+2+j,13-Math.min(j,10-j),1,'#ff5258')
   }
   box(x+4,y+5,3,5,cream);box(x+3,y+6,5,3,cream)
 }
 offices.forEach(([x,y,r,role,name],i)=>{
   const p=roofs[i]
   if(i===0){
     for(let j=0;j<7;j++){
       box(x-44-j,y+4*j,88+2*j,4,stone)
       box(x-43-j,y+4*j,86+2*j,3,'#ffe7bc')
     }
     facade(x,y-6,r-4);roof(x,y-66,r,30,p)
     for(const dx of [-74,74]){
       flag(x+dx,15)
       facade(x+dx,y,22);roof(x+dx,y-73,26,39,p)
       windowPane(x+dx,y-26)
     }
     facade(x,y,48);roof(x,y-79,52,44,p)
     // Clock tower with a gold weathervane.
     box(x-1,5,3,16,stone);oval(x,6,3,3,gold)
     for(let j=0;j<17;j++){
       box(x-j-1,12+j,3+2*j,1,stone);box(x-j,12+j,1+2*j,1,j%4?gold:'#ffec98')
     }
     box(x-15,29,31,25,stone);box(x-13,29,27,24,'#ffe4a1')
     for(const [r,c] of [[12,stone],[11,gold],[9,cream]])oval(x,40,r,r,c)
     box(x,33,2,8,ink);box(x-5,40,7,2,ink)
   }else{
     facade(x,y,r-4);roof(x,y-(i===1?59:53),r,i===1?26:20,p)
   }
   label(x,y-(i===0?42:37),name,i===0?'#ffe375':cream,ink)
 })
}
paintTown()
const background=ctx.getImageData(0,0,640,384)
