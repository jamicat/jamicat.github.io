(()=>{
'use strict';
const catalog=window.JmeowCustomEmojis||[],custom=new Map(catalog.map(e=>[':'+e.id+':',e]));
const cats=['original','orange','blue','pink','black','duck','duckfeet'].map(x=>'cat:'+x+'.gif');
const standard=['😊','🐱','🐾','❤️','✨','🌸','🥺','😂','😭','💖','🌙','⭐','🍓','🎵','💌','🫶','🐶','🦊','🐻','🐰','🐥','🦋','🍀','☁️','🌈','🖤','🎀','🍄'];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let avatarValue=get('site_comment_avatar')||'cat:'+(get('chat_avatar')||'original.gif');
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
let emojiLoader,emojiData;
function loadEmoji(){if(window.EmojiMart?.Picker)return Promise.resolve();return emojiLoader||=(new Promise((resolve,reject)=>{const script=el('script');script.src='https://cdn.jsdelivr.net/npm/emoji-mart@5.6.0/dist/browser.js';script.onload=resolve;script.onerror=reject;document.head.append(script)}))}
function loadEmojiData(){return emojiData||=fetch('https://cdn.jsdelivr.net/npm/@emoji-mart/data@1.2.1').then(r=>{if(!r.ok)throw Error('emoji data unavailable');return r.json()}).catch(()=>{emojiData=null;return null})}
function icon(kind){const n=el('span',null,'site-icon site-icon-'+kind);n.setAttribute('aria-hidden','true');return n}
function picker(box,choose,{avatars=false}={}){
 box.replaceChildren();box.classList.add('site-emoji-picker');
 function add(parent,value,label){const b=el('button');b.type='button';b.setAttribute('aria-label',label||value);b.append(glyph(value,'comment-inline-emoji'));b.onclick=()=>choose(value);parent.append(b)}
 // One list: normal emoji first, pixel avatars and custom categories after them.
 const fallback=el('div',null,'site-emoji-grid');standard.forEach(v=>add(fallback,v));box.append(fallback);
 if(avatars){box.append(el('strong','pixel avatars'));const grid=el('div',null,'site-emoji-grid');cats.forEach(v=>add(grid,v));box.append(grid)}
 const customBox=el('div',null,'site-emoji-grid');box.append(el('strong','custom emojis'),customBox);catalog.forEach(e=>add(customBox,':'+e.id+':',e.name));
 const customGroups=[...(avatars?[{id:'site_pixels',name:'pixel avatars',emojis:cats.map((v,i)=>({id:'site_pixel_'+i,name:v.slice(4,-4),keywords:['pixel','avatar','cat'],skins:[{src:'/avatars/'+v.slice(4)}]}))}]:[]),{id:'site_custom',name:'custom emojis',emojis:catalog.map((e,i)=>({id:'site_custom_'+i,name:e.name,keywords:[e.id,e.name],skins:[{src:e.src}]}))}];
 const generation=Symbol();box._emojiGeneration=generation;
 Promise.all([loadEmoji(),loadEmojiData()]).then(([,data])=>{if(!box.isConnected||box._emojiGeneration!==generation||!data)return;
   const options={data,custom:customGroups,categories:['frequent','people','nature','foods','activity','places','objects','symbols','flags',...customGroups.map(c=>c.id)],onEmojiSelect:e=>{if(e.native)choose(e.native);else if(e.id?.startsWith('site_pixel_')){const v=cats[Number(e.id.slice(11))];if(v)choose(v)}else if(e.id?.startsWith('site_custom_')){const v=catalog[Number(e.id.slice(12))];if(v)choose(':'+v.id+':')}},theme:document.documentElement.classList.contains('theme-pastel')||document.documentElement.dataset.dashboardTheme==='pastel'?'light':'dark',previewPosition:'none',maxFrequentRows:1,perLine:7};
   const p=new window.EmojiMart.Picker(options);box.replaceChildren(p);
 }).catch(()=>{});
}
let floating=null,anchor=null,closeObserver=null,sizeObserver=null;
function closePicker(restoreFocus=false){
 const p=floating,a=anchor;floating=null;anchor=null;closeObserver?.disconnect();closeObserver=null;sizeObserver?.disconnect();sizeObserver=null;
 if(a)a.setAttribute('aria-expanded','false');if(p){try{if(p.matches(':popover-open'))p.hidePopover()}catch{}p.remove()}
 if(restoreFocus&&a?.isConnected)a.focus({preventScroll:true});
}
function positionPicker(){if(!floating||!anchor)return;if(!anchor.isConnected||!anchor.getClientRects().length){closePicker();return}
 const r=anchor.getBoundingClientRect(),v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight,pad=8;
 const width=Math.min(338,w-2*pad),height=Math.min(410,h-2*pad);floating.style.width=width+'px';floating.style.maxHeight=height+'px';
 const actual=Math.min(floating.offsetHeight||height,height),bottom=y+h-pad;
 const top=r.bottom+actual+6<=bottom?r.bottom+6:r.top-actual-6>=y+pad?r.top-actual-6:Math.max(y+pad,Math.min(r.bottom+6,bottom-actual));
 floating.style.left=Math.max(x+pad,Math.min(r.left,x+w-width-pad))+'px';floating.style.top=top+'px';
}
function openPicker(button,choose,{avatars=false,field=null}={}){
 if(anchor===button){closePicker(true);return}closePicker();anchor=button;
 const p=el('div',null,'site-floating-picker'),bar=el('div',null,'site-picker-bar'),box=el('div');p.setAttribute('role','dialog');p.setAttribute('aria-label',avatars?'choose an emoji or avatar':'choose an emoji');p.setAttribute('popover','manual');p.id='siteFloatingEmojiPicker';floating=p;
 const close=el('button','×','site-picker-close');close.type='button';close.setAttribute('aria-label','close emoji picker');close.onclick=()=>closePicker(true);
 let mode='avatar';function render(){picker(box,v=>{const current=mode;closePicker();if(avatars&&current==='message'&&field){field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');field.focus()}else{choose(v);if(avatars&&button.isConnected)button.focus({preventScroll:true})}},{avatars:avatars&&mode==='avatar'});positionPicker()}
 if(avatars&&field){const modes=el('div',null,'site-picker-modes');for(const [key,label] of [['avatar','avatar'],['message','comment emoji']]){const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(key===mode));b.onclick=()=>{mode=key;for(const child of modes.children)child.setAttribute('aria-pressed',String(child===b));render()};modes.append(b)}bar.append(modes)}else bar.append(el('strong','choose emoji'));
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
 avatar.onclick=()=>openPicker(avatar,v=>{avatarValue=v;set('site_comment_avatar',v);document.querySelectorAll('.site-avatar-select').forEach(b=>b.replaceChildren(glyph(v)))},{avatars:true,field});
 form.addEventListener('submit',()=>{if(name)set('site_comment_name',name.value.trim());closePicker()},true);
}
function replyPicker(field){const wrap=el('div',null,'site-reply-picker'),button=el('button','☺ emoji');button.type='button';button.setAttribute('aria-haspopup','dialog');button.onclick=()=>openPicker(button,v=>{field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');field.focus()});wrap.append(button);return wrap;}
let visitor=get('blog_visitor');if(!/^[a-f0-9-]{36}$/.test(visitor)){visitor=crypto.randomUUID();set('blog_visitor',visitor)}
window.JmeowComments={el,glyph,richText,card,picker,openPicker,closePicker,icon,replyPicker,attach,avatar:()=>avatarValue,visitor,date};
})();
