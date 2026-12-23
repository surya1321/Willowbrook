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
const centersBySite={
 Library:[78,88],'Town Hall':[222,88],Treasury:[366,88],Archive:[510,88],
 Studio:[78,321],Lab:[222,321],Workshop:[366,321],Campus:[510,321]
}
const homes=[[199,87],[55,87],[343,87],[389,87],[101,87],[245,87],[343,320],[389,320],[55,320],[101,320],[196,316],[248,316],[222,344],[482,316],[538,316],[510,344],[510,87]]
const stations=[[189,165],[52,165],[349,165],[411,165],[117,165],[250,165],[357,222],[418,222],[54,222],[115,222],[177,222],[236,222],[144,191],[479,222],[543,222],[505,192],[517,165]]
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
 for(let i=0;i<164;i++)flowers(rnd(640),rnd(384))
 for(const x of [78,222,366,510])path(x-13,103,26,178)
 path(-4,151,575,69)
 for(const x of [12,95,173,256,318,410,462,539]){
   const y=151+rnd(6)
   box(x,y-3,22,9,'#fff59b')
   box(x+4,y-6,12,5,'#fff59b')
   box(x,216,20,7,'#fff59b')
 }
 for(const x of [78,222,366,510]){
   for(const y of [146,224])box(x-11,y-2,22,10,'#fff59b')
 }
 // Creek backed by terraced banks, lilies and a footbridge.
 for(let y=0;y<384;y+=4){
   const x=586+Math.round(1.8*Math.sin(y/27))*2
   for(const [d,c] of [[0,'#489859'],[2,'#bb8d53'],[4,'#f8da84'],[6,'#a5f0ee'],[8,'#59d4e4'],[11,'#479ccc']])
     box(x+d,y,43-2*d,4,c)
   if(rnd(3))box(x+8+rnd(19),y+rnd(4),4+rnd(6),1,'#a5f0ee')
 }
 for(const y of [38,129,252,350]){
   oval(610,y,6,3,'#266989');oval(610,y-1,6,3,'#4bc773')
   box(609,y-5,3,4,'#ff7c9e');box(607,y-4,6,2,'#ffc8cf')
 }
 for(let x=565;x<640;x+=7){
   box(x,165,7,48,wood);box(x,166,6,46,oak);box(x,170,1,37,gold)
   box(x+4,174,1,rnd(25),wood)
 }
 for(let y of [165,206]){
   box(565,y,76,5,dark);box(565,y+1,76,2,gold)
   for(let x=565;x<640;x+=17){box(x,y-5,7,10,dark);box(x+1,y-4,5,8,wood);box(x+1,y-4,5,3,gold)}
 }
 for(let x=0;x<580;x+=24)tree(x,19+rnd(6))
 for(let x of [0,150,294,438,578,641])for(let y of [46,74,102,134,263,295,323,353])tree(x,y)
 function plant(x,y){
   box(x-4,y-6,8,6,dark);box(x-3,y-5,6,4,wood);box(x-5,y-7,10,2,gold)
   oval(x,y-11,6,5,'#247454');oval(x-1,y-13,5,4,'#54ad54')
   box(x-2,y-16,3,3,mint);box(x+2,y-14,3,2,mint)
 }
 function shelf(x,y){
   box(x,y,23,21,dark)
   for(let dy of [0,9,18]){
     box(x+1,y+dy+1,21,1,gold)
     if(dy===18)continue
     for(let dx=2;dx<21;dx+=3){
       const h=5+rnd(3)
       box(x+dx,y+dy+9-h,2,h,pick([mint,'#fb6269','#7c95fc',gold,cream,'#53cabd']))
       box(x+dx,y+dy+7,2,1,cream)
     }
   }
 }
 function desk(x,y,w,pc){
   box(x,y,w,17,dark);box(x+1,y+1,w-2,12,oak);box(x+1,y+1,w-2,2,gold)
   box(x+2,y+14,w-4,2,wood)
   box(x+4,y+5,6,7,cream);box(x+5,y+7,4,1,'#ad99a0');box(x+5,y+9,3,1,'#ad99a0')
   if(pc){
     box(x+w-18,y-6,15,13,dark);box(x+w-17,y-5,13,10,'#aec3d2')
     box(x+w-16,y-4,11,8,'#346898')
     box(x+w-15,y-3,6,1,'#7effef');box(x+w-15,y-1,3,1,'#7effef')
     box(x+w-13,y+1,7,1,'#7effef')
     box(x+w-16,y+8,10,3,cream)
   }else{
     oval(x+w-7,y+8,3,2,dark);oval(x+w-7,y+6,3,2,cream);box(x+w-8,y+6,3,1,wood)
   }
 }
 function bench(x,y){
   box(x,y,29,9,dark);box(x+1,y+1,27,2,gold);box(x+1,y+4,27,3,oak)
   box(x+2,y+9,3,3,wood);box(x+24,y+9,3,3,wood)
 }
 function room(x,y,name,color,light,kind){
   const l=x-58,r=x+58
   box(l+4,y+5,116,96,'#36674a78');box(l,y,116,96,dark)
   box(l+2,y+2,112,92,'#997264');box(l+4,y+4,108,88,'#dfb77b')
   for(let n=0;n<14;n++){
     box(l+5,y+7+n*6,106,5,n%2?'#f8dc9d':'#f7d59b')
     for(let i=0;i<3;i++)box(l+10+n%2*14+i*37,y+7+n*6,1,5,'#dcba85')
   }
   box(l+6,y+7,104,17,'#ffdeb2');box(l+6,y+23,104,2,'#9f6555')
   for(const dx of [-20,4]){
     box(x+dx,y+8,17,14,wood);box(x+dx+1,y+9,15,12,'#7acee4')
     box(x+dx+2,y+9,6,5,'#ceffff');box(x+dx+8,y+9,1,12,cream);box(x+dx+1,y+14,15,1,cream)
   }
   // Color-coded wall caps and a carpet with ornamental corners.
   box(l+1,y+1,114,5,color);box(l+2,y+1,112,2,light)
   for(const dx of [l+1,r-5]){box(dx,y+2,4,91,color);box(dx,y+2,1,89,light)}
   if(kind==='hall'||kind==='study'){
     box(x-37,y+44,74,39,color);box(x-35,y+46,70,35,light);box(x-34,y+47,68,33,color)
     box(x-34,y+47,68,33,'#fff2c345')
   }else if(kind==='lab'){
     for(let i=0;i<6;i++)for(let j=0;j<5;j++){
       box(x-49+17*i,y+44+8*j,16,7,(i+j)%2?'#cde8e2':'#edf8e8')
     }
   }else{
     shelf(l+7,y+32);shelf(r-30,y+32)
     box(x-12,y+54,24,26,'#dd9c67')
     box(x-11,y+55,22,24,'#ffe4ad')
     for(let i=0;i<3;i++)box(x-9,y+59+i*8,18,1,'#e2ae77')
   }
   for(let u of [x-32,x+29])for(let v of [y+49,y+75])box(u,v,3,3,light)
   if(kind==='books'){
     shelf(l+7,y+8);shelf(r-30,y+8);desk(x-17,y+27,34,false)
   }else if(kind==='lab'){
     desk(l+9,y+22,34,true);desk(r-43,y+22,34,true)
     plant(x,y+29)
   }else if(kind==='hall'){
     plant(l+14,y+31);plant(r-14,y+31)
     desk(x-26,y+28,52,false)
     for(const u of [x-17,x-2,x+13]){box(u,y+22,7,6,dark);box(u+1,y+23,5,5,color)}
   }else{
     shelf(l+7,y+9);plant(r-15,y+28)
     desk(x-17,y+28,34,true)
   }
   for(const dx of [l+1,x+11]){
     box(dx,y+88,46,5,color);box(dx,y+87,46,2,light)
   }
   box(x-11,y+88,22,8,oak);box(x-11,y+89,22,2,gold);box(x-11,y+93,22,2,wood)
   plant(l+13,y+81);plant(r-13,y+81)
   label(x,y+5,name,'#fff6d8','#504335')
 }
 const rooms=[
  ['Library','#b095ab','#ffd4e8','books'],['Town Hall','#e3815c','#ffc574','hall'],
  ['Treasury','#418c9d','#89eadc','study'],['Archive','#99775e','#fff3bd','books'],
  ['Studio','#d78679','#ffd4de','study'],['Lab','#4777c3','#a5d9ff','lab'],
  ['Workshop','#c98436','#ffe17c','lab'],['Campus','#319971','#a0f4b5','books']]
 rooms.forEach((args,i)=>room(78+i%4*144,i<4?24:257,...args))
 for(let x=0;x<=574;x+=22)tree(x,395+rnd(5))
 function rail(x,y,count){
   box(x,y,count*10,5,'#8e6945')
   box(x,y+1,count*10,2,'#ffe7a7')
   for(let k=0;k<=count;k++){
     const u=x+k*10-2
     box(u,y-4,5,12,'#9d7049');box(u+1,y-3,3,10,'#f0ba7c')
     box(u+1,y-4,3,3,'#fff8c7')
   }
 }
 for(const x of [16,99,164,244,308,386,454,532])rail(x,235,3)
 for(const x of [108,233,377,520])rail(x,129,3)
 // Small planted medians split the east and west walking lanes.
 for(const x of [17,182,331]){
   const w=x===17?97:x===182?64:124
   bevel(x,182,w,15,'#d1a662')
   bevel(x,180,w,15,'#fff4be')
   bevel(x+2,182,w-4,11,'#81c65b')
   for(let n=8;n<w-10;n+=13)flowers(x+n,189)
 }
 for(const x of [8,136,156,425,562]){
   box(x-2,143,4,13,dark);box(x,143,1,12,oak)
   box(x-4,134,8,10,dark);box(x-3,135,6,7,gold);box(x-2,135,4,6,cream)
   box(x-5,133,10,2,ink);box(x-3,131,6,3,ink);box(x-1,129,2,2,ink)
 }
 for(const x of [35,119,178,262,323,406,469,551]){
   if(x%2===0)bench(x-14,130)
   else flowers(x,135)
   if(x%2)bench(x-14,244)
   else flowers(x,242)
 }
 // Two-tier stone fountain.
 for(const [dy,w,h,c] of [[3,32,23,'#ba935d'],[1,31,22,'#595872'],[-1,31,22,'#fcf3d5'],[-1,28,19,'#a3918e'],[-1,26,17,'#498eb7'],[-2,25,15,'#59cff4']])
   oval(294,189+dy,w,h,c)
 for(let i=0;i<14;i++)box(276+rnd(33),180+rnd(17),4,1,'#c8faf5')
 oval(294,190,11,6,'#396e99');oval(294,188,10,5,cream)
 box(290,175,8,14,'#c4bdb2');box(291,174,3,14,cream)
 oval(294,175,15,7,'#9990a1');oval(294,173,15,6,cream);oval(294,173,12,4,'#49ace2')
 for(const dx of [-9,-3,7]){
   box(294+dx,175,4,14,'#5ad4fa');box(294+dx,176,1,10,'#c9ffff');box(293+dx,189,6,2,cream)
 }
 box(292,161,5,14,'#5ad4fa');box(293,161,2,10,cream)
 oval(294,160,6,3,'#5acaf2');box(292,158,4,2,cream)
}
paintTown()
const background=ctx.getImageData(0,0,640,384)
