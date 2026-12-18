'use strict';
const $=s=>document.querySelector(s), all=s=>document.querySelectorAll(s);
const modal=$('dialog'), page=$('article');
const compact=matchMedia('(max-width:980px),(max-height:620px)');
let timer,topLayer=1,palette=0;
function notify(text){
  clearTimeout(timer);
  $('#notice').textContent=text;
  timer=setTimeout(()=>$('#notice').textContent='',2600);
}
function show(kind,html){
  page.className=kind;
  page.innerHTML=html;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
$('#close').onclick=()=>modal.close();
modal.onclose=()=>page.replaceChildren();
function reset(){
  all('.panel').forEach(p=>{p.style.cssText='';p.hidden=false});
}
addEventListener('resize',()=>all('.panel').forEach(p=>p.style.cssText=''));
for(const panel of all('.panel')){
  const bar=panel.querySelector('.bar');
  panel.onpointerdown=()=>{panel.style.zIndex=++topLayer};
  bar.onpointerdown=e=>{
    if(compact.matches||e.target.closest('button')||e.button!==0)return;
    const box=panel.getBoundingClientRect();
    const originX=parseFloat(panel.style.left)||0,originY=parseFloat(panel.style.top)||0;
    const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove=m=>{
      panel.style.left=originX+clamp(m.clientX-e.clientX,5-box.left,innerWidth-box.right-5)+'px';
      panel.style.top=originY+clamp(m.clientY-e.clientY,5-box.top,innerHeight-box.bottom-5)+'px';
    };
    bar.onlostpointercapture=()=>bar.onpointermove=null;
  };
}
function toggle(id,fromNav){
  const win=$('#'+id);
  if(compact.matches && fromNav){
    win.hidden=false;win.scrollIntoView({block:'center'});return;
  }
  win.hidden=!win.hidden;
  if(!win.hidden){win.style.zIndex=++topLayer;if(compact.matches)win.scrollIntoView({block:'center'})}
}
$('#talk').onsubmit=e=>{
  e.preventDefault();
  const input=$('#talk input');
  if(!input.value.trim())return;
  $('#sleep').hidden=true;
  const msg=document.createElement('p');
  msg.textContent=input.value;
  $('#log').append(msg);
  $('#log').scrollTop=$('#log').scrollHeight;
  input.value='';
};
// Local music box. Render short original loops into a PCM WAV in memory.
function musicBox(notes){
  const rate=22050,n=rate*24,bytes=new ArrayBuffer(44+n*2),v=new DataView(bytes);
  function label(i,s){for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))}
  const u32=(i,x)=>v.setUint32(i,x,true),u16=(i,x)=>v.setUint16(i,x,true);
  label(0,'RIFF');u32(4,n*2+36);label(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
  u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16);label(36,'data');u32(40,n*2);
  const samples=new Float32Array(n);
  function tone(start,key,gain){
    const f=2*Math.PI*440*2**((key-69)/12);
    for(let j=0;j<rate*2 && start+j<n;j++){
      const t=j/rate;
      samples[start+j]+=gain*Math.min(1,t*60)*Math.exp(-2.8*t)*(Math.sin(t*f)+.2*Math.sin(t*f*2.002));
    }
  }
  for(let i=0;i<48;i++){
    const key=notes[i%16]+(i>=16&&i<32?5:0);
    tone(i*rate/2,key,.42);
    if(i%4===0)tone(i*rate/2,key-24,.32);
  }
  for(let i=0;i<n;i++)v.setInt16(44+2*i,Math.max(-1,Math.min(1,samples[i]))*30000,true);
  return new Blob([bytes],{type:'audio/wav'});
}
const tracks=[
  {name:'moonlit windows',notes:[60,67,71,74,57,64,69,72,53,60,67,69,55,62,67,71]},
  {name:'letters to the stars',notes:[62,69,74,76,59,66,71,74,55,62,69,74,57,64,69,73]},
  {name:'tilly’s lullaby',notes:[65,69,72,77,60,67,72,76,62,65,69,72,58,65,70,74]}
];
const audio=new Audio();
audio.volume=.6;
let current=0,url;
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function playlist(){
  $('#songs').replaceChildren();
  tracks.forEach((track,i)=>{
    const b=document.createElement('button');
    b.textContent=(track.loved?'♥':'✧')+'　'+track.name;
    if(i===current)b.className='active';
    b.onclick=()=>select(i,true);
    $('#songs').append(b);
  });
  $('#love').textContent=tracks[current].loved?'♥':'♡';
}
function select(i,start){
  current=(i+tracks.length)%tracks.length;
  const track=tracks[current];
  $('#title').textContent=track.name;
  $('#artist').textContent=track.file?'local audio':'testy • music box';
  if(url)URL.revokeObjectURL(url);
  audio.src=url=URL.createObjectURL(track.file||musicBox(track.notes));
  playlist();
  if(start)play();
}
function play(){audio.play().catch(e=>{if(e.name!=='AbortError')notify('Unable to play this file')})}
audio.onplay=audio.onpause=()=>all('.play').forEach(b=>b.textContent=audio.paused?'▶':'Ⅱ');
audio.onended=()=>select(current+1,true);
audio.ontimeupdate=audio.onloadedmetadata=()=>{
  $('#duration').textContent=clock(audio.duration||0);
  $('#elapsed').textContent=clock(audio.currentTime);
  $('#seek').value=audio.currentTime/(audio.duration||1)*100;
};
$('#seek').oninput=e=>{if(audio.duration)audio.currentTime=audio.duration*e.target.value/100};
$('#volume').oninput=e=>audio.volume=e.target.value/100;
$('#files').onchange=e=>{
  const n=tracks.length;
  for(const file of e.target.files)tracks.push({name:file.name,file});
  if(n<tracks.length)select(n,true);
};
select(0,false);
const art=[
  ['jamie & teph','saproena','jamieteph.png','jamieteph_thumb.jpg'],
  ['jamie & feara','haru','jamiefeara.png','feara_thumb.jpg'],
  ['Jamie kemonomimi!!','Tanuki','Jamie.jpg','Jamie_thumb.jpg']
];
let tab=0,paper=1,clip=1;
const hearts=new Set(),notes=[];
function gallery(){
  const ids=[[0,1],[2],[...hearts]][tab];
  show('gallery',`<h2>Jamie’s gallery</h2><div class="tabs">${['fursona','kemonomimi','♡ favourites'].map((t,i)=>`<button class="${tab===i?'chosen':''}" data-tab="${i}">${t}</button>`).join('')}</div>
  <div class="photos">${ids.map(i=>`<figure><button data-pic="${i}"><img src="media/${art[i][3]}" alt="${art[i][0]}"><b>${art[i][0]}</b></button><button class="fav" aria-label="Favourite" data-heart="${i}">${hearts.has(i)?'♥':'♡'}</button><small>art by ${art[i][1]}</small></figure>`).join('')||'Tap a heart to collect artwork here.'}</div><button data-do="close">← back home</button>`);
}
function book(){
  show('book',`<div class="pages"><div><img src="media/chibi2.png" alt=""><h2>guestbook!</h2><form id="sign"><input required maxlength="40" placeholder="your name" aria-label="Your name"><textarea required rows="4" maxlength="500" placeholder="leave a message…" aria-label="Message"></textarea><button class="submit">✉　sign guestbook</button><small>Preview only • clears on refresh</small></form></div><div><h2>recent notes</h2><div id="notes"></div><small>✧ sample entries</small><p><b>Teph</b><br>Silent hill cat vibes :3</p><p><b>bababooey</b><br>bababooey</p><p>↳ Jamie replied<br>beabadoobee*</p></div></div>`);
  for(const [name,text] of notes){
    const p=document.createElement('p'),b=document.createElement('b');
    b.textContent=name;p.append(b,'\n'+text);$('#notes').append(p);
  }
  $('#sign').onsubmit=e=>{
    e.preventDefault();
    notes.unshift([$('#sign input').value,$('#sign textarea').value]);
    book();$('#notes').scrollIntoView({block:'nearest'});
  };
}
let draft='';
function letter(){
  show('letter',`<h2>write a letter</h2><form id="letter"><textarea required id="paper" maxlength="500" aria-label="Your letter" placeholder="write your letter…"></textarea><div class="papers">${Array.from({length:18},(_,i)=>`<button type="button" data-paper="${i+1}"><img alt="Paper ${i+1}" src="media/Letter${String(i+1).padStart(2,'0')}.png"></button>`).join('')}</div><button class="submit">✉　keep draft</button><small>Local preview • nothing sent • clears on refresh</small></form>`);
  $('#paper').value=draft;
  choosePaper(paper);
  $('#letter').onsubmit=e=>{
    e.preventDefault();draft=$('#paper').value;modal.close();notify('Draft kept until refresh ♡');
  };
}
function choosePaper(i){
  paper=i;
  $('#paper').style.backgroundImage='url(media/Letter'+String(i).padStart(2,'0')+'.png)';
  all('[data-paper]').forEach(b=>b.classList.toggle('chosen',+b.dataset.paper===i));
}
function tilly(){
  audio.pause();
  show('clips',`<h2>tilly cam ♡</h2><video controls playsinline src="media/tilly${clip}.mp4" poster="media/tilly${clip}_thumb.jpg"></video><div class="tabs"><button data-do="other">other clip →</button></div>`);
}
const actions={
  gallery,book,reset,tilly,mail:letter,other(){clip=3-clip;tilly()},
  close:()=>modal.close(),chat:b=>toggle('chat',b.closest('nav')),music:b=>toggle('music',b.closest('nav')),
  play:()=>audio.paused?play():audio.pause(),next:()=>select(current+1,true),prev:()=>select(current-1,true),
  mute(){audio.muted=!audio.muted;$('#mute').textContent=audio.muted?'×':'♫'},
  loop(){audio.loop=!audio.loop;$('#loop').classList.toggle('active',audio.loop)},
  love(){tracks[current].loved=!tracks[current].loved;playlist()},
  emoji(){const field=$('#talk input');field.value+=' ฅ^•ﻌ•^ฅ';field.focus()},
  skin(){palette=(palette+1)%3;document.body.className=['','peach','mint'][palette]},
  wave(){const img=$('#fox');img.src=img.src.endsWith('1.png')?'media/chibi2.png':'media/chibi1.png';notify('hello there! ฅ^•ﻌ•^ฅ')},
  help(){show('help','<h2>moonlit playground</h2><p>Drag the window titles, tap the crescent to change colours, or visit Tilly at the edge of the screen. Use reset to bring back your windows.</p><p>Chat, notes, favourites and drafts stay in this tab until refresh. No live messages are sent. The music box plays three demo loops or audio you choose from your device.</p><button class="submit" data-do="close">got it ♡</button>')}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.do)actions[d.do](b);
  if(d.tab){tab=+d.tab;gallery()}
  if(d.heart){const i=+d.heart;hearts.has(i)?hearts.delete(i):hearts.add(i);gallery()}
  if(d.pic){
    const [title,artist,file]=art[+d.pic];
    show('gallery',`<img class="full" alt="${title}" src="media/${file}"><p>${title} • art by ${artist}</p><button data-do="gallery">← back to gallery</button>`);
  }
  if(d.paper)choosePaper(+d.paper);
});
