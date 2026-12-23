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
let emojiLoader;
function loadEmoji(){if(window.EmojiMart?.Picker)return Promise.resolve();return emojiLoader||=(new Promise((resolve,reject)=>{const script=el('script');script.src='https://cdn.jsdelivr.net/npm/emoji-mart@5.6.0/dist/browser.js';script.onload=resolve;script.onerror=reject;document.head.append(script)}))}
function picker(box,choose,{avatars=false}={}){
 box.replaceChildren();box.classList.add('site-emoji-picker');
 const normal=el('div',null,'site-standard-emoji'),customBox=el('div',null,'site-emoji-grid');
 function add(parent,value,label){const b=el('button');b.type='button';b.setAttribute('aria-label',label||value);b.append(glyph(value,'comment-inline-emoji'));b.onclick=()=>choose(value);parent.append(b)}
 const fallback=el('div',null,'site-emoji-grid');standard.forEach(v=>add(fallback,v));normal.append(fallback);box.append(normal);
 if(avatars){box.append(el('strong','pixel avatars'));const grid=el('div',null,'site-emoji-grid');cats.forEach(v=>add(grid,v));box.append(grid)}
 box.append(el('strong','custom emojis'),customBox);catalog.forEach(e=>add(customBox,':'+e.id+':',e.name));
 loadEmoji().then(()=>{if(!box.isConnected||!normal.isConnected)return;const picker=new window.EmojiMart.Picker({onEmojiSelect:e=>{if(e.native)choose(e.native)},theme:document.documentElement.classList.contains('theme-pastel')||document.documentElement.dataset.dashboardTheme==='pastel'?'light':'dark',previewPosition:'none',maxFrequentRows:2,perLine:7});normal.replaceChildren(picker)}).catch(()=>{});
}
function attach(form,field){
 if(!form||form.dataset.commentReady)return;form.dataset.commentReady='1';
 const name=form.elements.name;if(name){name.maxLength=40;if(!name.value)name.value=get('site_comment_name')||get('chat_name');name.addEventListener('change',()=>set('site_comment_name',name.value.trim()))}
 if(field)field.maxLength=500;
 const wrap=el('div',null,'site-comment-tools'),avatar=el('button'),emoji=el('button','☺ emoji'),box=el('div');box.hidden=true;
 avatar.type=emoji.type='button';avatar.className='site-avatar-select';avatar.setAttribute('aria-label','choose comment avatar');emoji.setAttribute('aria-label','insert emoji');
 function refresh(){avatar.replaceChildren(glyph(avatarValue),el('span','avatar'))}
 refresh();wrap.append(avatar,emoji);form.prepend(wrap,box);
 let mode='';function show(which){if(!box.hidden&&mode===which){box.hidden=true;return;}mode=which;box.hidden=false;picker(box,v=>{if(which==='avatar'){avatarValue=v;set('site_comment_avatar',v);document.querySelectorAll('.site-avatar-select').forEach(b=>b.replaceChildren(glyph(v),el('span','avatar')))}else if(field){field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');field.focus()}box.hidden=true},{avatars:which==='avatar'})}
 avatar.onclick=()=>show('avatar');emoji.onclick=()=>show('emoji');
 form.addEventListener('submit',()=>{if(name)set('site_comment_name',name.value.trim())},true);
}
function replyPicker(field){const wrap=el('div',null,'site-reply-picker'),button=el('button','☺ emoji'),box=el('div');button.type='button';box.hidden=true;button.onclick=()=>{box.hidden=!box.hidden;if(!box.hidden)picker(box,v=>{field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');box.hidden=true;field.focus();})};wrap.append(button,box);return wrap;}
let visitor=get('blog_visitor');if(!/^[a-f0-9-]{36}$/.test(visitor)){visitor=crypto.randomUUID();set('blog_visitor',visitor)}
window.JmeowComments={el,glyph,richText,card,picker,replyPicker,attach,avatar:()=>avatarValue,visitor,date};
})();
