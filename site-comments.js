(()=>{
'use strict';
const catalog=window.JmeowCustomEmojis||[],custom=new Map(catalog.map(e=>[':'+e.id+':',e]));
const cats=['original','orange','blue','pink','black','duck','duckfeet'].map(x=>'cat:'+x+'.gif');
const standard=['😊','🐱','🐾','❤️','✨','🌸','🥺','😂','😭','💖','🌙','⭐','🍓','🎵','💌','🫶','🐶','🦊','🐻','🐰','🐥','🦋','🍀','☁️','🌈','🖤','🎀','🍄'];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let avatarValue=get('site_comment_avatar')||'🐱';
if(!cats.includes(avatarValue)&&!custom.has(avatarValue)&&!(/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(avatarValue)))avatarValue='🐱';
function glyph(value,cls='comment-avatar'){
 const e=custom.get(value),src=e?.src||(cats.includes(value)?'/avatars/'+value.slice(4):null);
 if(src){const img=el('img',null,cls);img.src=src;img.alt=e?.name||'pixel avatar';img.loading='lazy';if(e){img.dataset.commentEmoji=value;img.contentEditable='false'}return img}
 return el('span',value||'🐱',cls)
}
function richText(node,value){
 const split=String(value??'').split(/(:[a-z0-9_+-]+:)/gi);for(const part of split)node.append(custom.has(part)?glyph(part,'comment-inline-emoji'):document.createTextNode(part));
 return node;
}
function date(value){const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23',timeZone:'Europe/London'}).format(d):''}
function card(c){
 const item=el('article',null,'site-comment-card'),head=el('div',null,'site-comment-head');
 if(c.avatar)head.append(glyph(c.avatar));
 head.append(el('strong',c.name||'anonymous'),el('time',date(c.created_at||c.timestamp)));
 item.append(head,richText(el('div',null,'site-comment-text'),c.comment));
 if(c.reply){const r=el('div',null,'site-comment-reply');r.append(el('strong','jamie replied:'),richText(el('div',null,'site-comment-text'),c.reply));if(c.reply_timestamp)r.append(el('time',date(c.reply_timestamp)));item.append(r)}
 return item;
}
let emojiData;
function loadEmojiData(){return emojiData||=fetch('https://cdn.jsdelivr.net/npm/@emoji-mart/data@1.2.1').then(r=>{if(!r.ok)throw Error('emoji data unavailable');return r.json()}).catch(()=>{emojiData=null;return null})}
function icon(kind){const n=el('span',null,'site-icon site-icon-'+kind);n.setAttribute('aria-hidden','true');return n}
const emojiCategories=[
 ['frequent','recent','◷'],['people','smileys & people','☺'],['nature','animals & nature','🐻'],
 ['foods','food & drink','🍎'],['activity','activities','⚽'],['places','travel & places','🚘'],
 ['objects','objects','💡'],['symbols','symbols','♫'],['flags','flags','⚑']
];
function picker(box,choose,{avatars=false}={}){
 // Each picker owns its state: no shared EmojiMart initialization or DOM replacement.
 box.replaceChildren();box.classList.add('site-emoji-picker','site-independent-picker');
 const nav=el('div',null,'site-emoji-categories');nav.setAttribute('aria-label','emoji categories');
 const search=el('input',null,'site-emoji-search');search.type='search';search.placeholder='search emojis...';search.setAttribute('aria-label','search emojis');
 const skin=el('select',null,'site-emoji-skin');skin.setAttribute('aria-label','skin tone');
 ['🟡','🏻','🏼','🏽','🏾','🏿'].forEach((v,i)=>{const opt=el('option',v);opt.value=String(i);skin.append(opt)});
 const toolbar=el('div',null,'site-emoji-search-row');toolbar.append(search,skin);
 const scroller=el('div',null,'site-emoji-scroll');box.append(nav,toolbar,scroller);
 const makeEntry=(value,name,keywords=[],skins=[])=>({value,name,keywords,skins});
 const customEntries=catalog.map(e=>makeEntry(':'+e.id+':',e.name,[e.id]));
 const pixelEntries=cats.map(v=>makeEntry(v,v.slice(4,-4)+' avatar',['pixel','cat','avatar']));
 let stored=[];try{stored=JSON.parse(get('site_recent_emojis')||'[]')}catch{}if(!Array.isArray(stored))stored=[];
 const groups=new Map(emojiCategories.map(([id,label])=>[id,{label,entries:[]}]));
 groups.get('frequent').entries=Array.from(new Set([...stored,...standard])).filter(v=>avatars||!cats.includes(v)).slice(0,28).map(v=>makeEntry(v,custom.get(v)?.name||v));
 groups.get('people').entries=standard.map(v=>makeEntry(v,v));
 if(avatars)groups.set('pixels',{label:'pixel avatars',entries:pixelEntries});
 groups.set('custom',{label:'custom emojis',entries:customEntries});
 const tabs=[...emojiCategories,...(avatars?[['pixels','pixel avatars','🐱']]:[]),['custom','custom emojis','✦']];
 let active='frequent';
 const buttons=new Map();
 function selectEntry(entry){
   const value=entry.skins[Number(skin.value)]?.native||entry.value;
   set('site_recent_emojis',JSON.stringify(Array.from(new Set([value,...stored])).slice(0,28)));
   choose(value);
 }
 function render(){
   const query=search.value.trim().toLowerCase(),entries=query?
     Array.from(new Map([...groups.values()].flatMap(g=>g.entries).filter(e=>[e.value,e.name,...e.keywords].some(x=>String(x).toLowerCase().includes(query))).map(e=>[e.value,e])).values()):
     groups.get(active)?.entries||[];
   buttons.forEach((button,id)=>button.setAttribute('aria-pressed',String(!query&&id===active)));
   scroller.replaceChildren();scroller.scrollTop=0;
   scroller.append(el('strong',query?'search results':groups.get(active)?.label));
   const grid=el('div',null,'site-emoji-grid');scroller.append(grid);
   for(const entry of entries){
     const value=entry.skins[Number(skin.value)]?.native||entry.value;
     const b=el('button');b.type='button';b.title=entry.name;b.setAttribute('aria-label',entry.name);b.append(glyph(value,'comment-inline-emoji'));b.onclick=()=>selectEntry(entry);grid.append(b);
   }
   if(!entries.length)scroller.append(el('div',query?'no matching emojis':'no emojis available','site-emoji-empty'));
 }
 for(const [id,label,symbol] of tabs){const b=el('button',symbol);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=()=>{active=id;search.value='';render()};buttons.set(id,b);nav.append(b)}
 search.addEventListener('input',render);skin.addEventListener('change',render);render();
 const generation=Symbol();box._emojiGeneration=generation;
 loadEmojiData().then(data=>{
   if(!data||!box.isConnected||box._emojiGeneration!==generation)return;
   for(const c of data.categories||[]){
     if(!groups.has(c.id)||c.id==='frequent')continue;
     const entries=c.emojis.map(id=>data.emojis[id]).filter(e=>e?.skins?.[0]?.native).map(e=>makeEntry(e.skins[0].native,e.name||e.id,[e.id,...(e.keywords||[])],e.skins));
     if(entries.length)groups.get(c.id).entries=entries;
   }
   // Don't recreate the controls or remove custom groups when unicode data arrives.
   if(search.value.trim()||!['frequent','pixels','custom'].includes(active))render();
 }).catch(()=>{});
}
let floating=null,anchor=null,closeObserver=null,sizeObserver=null;
function closePicker(restoreFocus=false){
 const p=floating,a=anchor;floating=null;anchor=null;closeObserver?.disconnect();closeObserver=null;sizeObserver?.disconnect();sizeObserver=null;
 if(a)a.setAttribute('aria-expanded','false');if(p){try{if(p.matches(':popover-open'))p.hidePopover()}catch{}p.remove()}
 if(restoreFocus&&a?.isConnected)(a._emojiReturnFocus||a).focus({preventScroll:true});
}
function positionPicker(){if(!floating||!anchor)return;if(!anchor.isConnected||!anchor.getClientRects().length){closePicker();return}
 const r=anchor.getBoundingClientRect(),v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight,pad=8;
 const width=Math.min(310,w-2*pad),height=Math.min(410,h-2*pad);floating.style.width=width+'px';floating.style.maxHeight=height+'px';floating.style.setProperty('--site-picker-height',height+'px');
 const actual=Math.min(floating.offsetHeight||height,height),bottom=y+h-pad;
 const top=r.bottom+actual+6<=bottom?r.bottom+6:r.top-actual-6>=y+pad?r.top-actual-6:Math.max(y+pad,Math.min(r.bottom+6,bottom-actual));
 floating.style.left=Math.max(x+pad,Math.min(r.left,x+w-width-pad))+'px';floating.style.top=top+'px';
}
function openPicker(button,choose,{avatars=false}={}){
 if(anchor===button){closePicker(true);return}closePicker();anchor=button;
 const p=el('div',null,'site-floating-picker'),bar=el('div',null,'site-picker-bar'),box=el('div');p.setAttribute('role','dialog');p.setAttribute('aria-label',avatars?'choose avatar':'choose an emoji');p.setAttribute('popover','manual');p.id='siteFloatingEmojiPicker';floating=p;
 const close=el('button','×','site-picker-close');close.type='button';close.setAttribute('aria-label','close emoji picker');close.onclick=()=>closePicker(true);
 function render(){picker(box,v=>{closePicker();choose(v);if(avatars&&button.isConnected)button.focus({preventScroll:true})},{avatars});positionPicker()}
 bar.append(el('strong',avatars?'choose avatar':'choose emoji'));
 bar.append(close);p.append(bar,box);document.body.append(p);button.setAttribute('aria-expanded','true');button.setAttribute('aria-controls',p.id);try{p.showPopover()}catch{p.removeAttribute('popover')};
 render();positionPicker();if(window.ResizeObserver){sizeObserver=new ResizeObserver(positionPicker);sizeObserver.observe(p)}closeObserver=new MutationObserver(()=>{if(!anchor?.isConnected||!anchor.getClientRects().length)closePicker()});closeObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open','style','class']});
}
document.addEventListener('pointerdown',e=>{if(floating&&!floating.contains(e.target)&&!anchor?.contains(e.target))closePicker()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&floating){e.preventDefault();e.stopPropagation();closePicker(true)}},true);
window.addEventListener('resize',positionPicker);window.visualViewport?.addEventListener('resize',positionPicker);window.visualViewport?.addEventListener('scroll',positionPicker);document.addEventListener('scroll',e=>{if(floating&&!floating.contains(e.target))positionPicker()},true);
function attach(form,field){
 if(!form||form.dataset.commentReady)return;form.dataset.commentReady='1';
 const name=form.elements.name;if(name){name.maxLength=40;if(!name.value)name.value=get('site_comment_name')||get('chat_name');name.addEventListener('change',()=>set('site_comment_name',name.value.trim()))}
 if(field)field.maxLength=500;
 const wrap=el('div',null,'site-comment-name-row'),avatar=el('button');avatar.type='button';avatar.className='site-avatar-select';avatar.setAttribute('aria-label','choose avatar');avatar.setAttribute('aria-expanded','false');avatar.setAttribute('aria-haspopup','dialog');avatar.append(glyph(avatarValue));if(name){name.before(wrap);wrap.append(avatar,name)}else{form.prepend(wrap);wrap.append(avatar)}
 avatar.onclick=()=>openPicker(avatar,v=>{avatarValue=v;set('site_comment_avatar',v);document.querySelectorAll('.site-avatar-select').forEach(b=>b.replaceChildren(glyph(v)))},{avatars:true});
 if(field){const next=field.nextSibling;const holder=replyPicker(field);form.insertBefore(holder,next?.parentNode===form?next:null);}
 form.addEventListener('submit',()=>{if(name)set('site_comment_name',name.value.trim());closePicker()},true);
}
function replyPicker(field){
 const wrap=el('div',null,'site-comment-content-row'),button=el('button','☺︎','site-comment-emoji-button');
 button.type='button';button.setAttribute('aria-label','insert emoji');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
 // Keep the caret and selection when the pointer activates the button.
 button._emojiReturnFocus=field;button.addEventListener('mousedown',e=>e.preventDefault());
 button.onclick=()=>openPicker(button,v=>{field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');field.dispatchEvent(new Event('input',{bubbles:true}));field.focus()});
 wrap.append(field,button);return wrap;
}
let visitor=get('blog_visitor');if(!/^[a-f0-9-]{36}$/.test(visitor)){visitor=crypto.randomUUID();set('blog_visitor',visitor)}
window.JmeowComments={el,glyph,richText,card,picker,openPicker,closePicker,icon,replyPicker,attach,avatar:()=>avatarValue,visitor,date};
})();
