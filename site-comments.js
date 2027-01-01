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
const guestbookImageUrl=key=>/^[a-f0-9-]{36}\.(jpg|png|gif|webp)$/.test(key||'')?'https://api.jmeow.co.uk/api/guestbook/media/'+key:'';
function guestbookImage(key,pendingKey){
 const url=guestbookImageUrl(key);if(!url)return null;
 const img=el('img',null,'site-guestbook-image');img.alt='attached image';img.decoding='async';
 if(pendingKey){
   fetch(url,{headers:{Authorization:'Bearer '+pendingKey},cache:'no-store'}).then(r=>{if(!r.ok)throw Error('image unavailable');return r.blob()}).then(blob=>{if(!img.isConnected)return;const object=URL.createObjectURL(blob);img.onload=img.onerror=()=>URL.revokeObjectURL(object);img.src=object}).catch(()=>{img.alt='image unavailable'});
 }else{img.loading='lazy';img.src=url}
 return img;
}
function imageEditor(existingKey){
 const root=el('div',null,'site-guestbook-attachment'),tile=el('div',null,'site-guestbook-attachment-tile'),controls=el('div',null,'site-guestbook-attachment-controls');
 const add=el('button',null,'site-guestbook-attach'),remove=el('button',null,'site-guestbook-remove'),input=el('input'),preview=el('img',null,'site-guestbook-image'),notice=el('span',null,'site-guestbook-image-notice');
 const picture='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/></svg>';
 add.innerHTML=picture;remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
 for(const [button,label] of [[add,'attach image'],[remove,'remove image']]){button.type='button';button.title=label;button.setAttribute('aria-label',label)}
 input.type='file';input.accept='image/jpeg,image/png,image/gif,image/webp';input.hidden=true;preview.alt='image preview';notice.setAttribute('role','status');
 let file=null,keep=Boolean(guestbookImageUrl(existingKey)),revision=0;
 const render=()=>{const attached=Boolean(file||keep);tile.hidden=!attached;root.hidden=!attached&&!notice.textContent;add.title=attached?'replace image':'attach image';add.setAttribute('aria-label',add.title);if(!file){if(keep)preview.src=guestbookImageUrl(existingKey);else preview.removeAttribute('src')}};
 add.onclick=()=>input.click();
 input.onchange=()=>{const chosen=input.files?.[0];input.value='';if(!chosen)return;if(!['image/jpeg','image/png','image/gif','image/webp'].includes(chosen.type)||!chosen.size||chosen.size>5*1024*1024){notice.textContent='choose a jpg, png, gif or webp up to 5 mb';render();return}notice.textContent='';file=chosen;const id=++revision;const reader=new FileReader();reader.onload=()=>{if(id===revision)preview.src=reader.result};reader.onerror=()=>{if(id===revision){file=null;notice.textContent='could not read image';render()}};reader.readAsDataURL(chosen);render()};
 remove.onclick=()=>{revision++;file=null;keep=false;notice.textContent='';render();add.focus({preventScroll:true})};
 controls.append(remove);tile.append(preview,controls);root.append(input,tile,notice);render();
 const mount=row=>{row.classList.add('site-comment-with-image');row.querySelector('.site-comment-tools').prepend(add);row.after(root)};
 return {root,mount,getFile:()=>file,hasImage:()=>Boolean(file||keep),action:()=>keep?'keep':'remove',reset:()=>{revision++;file=null;keep=false;notice.textContent='';render()}};
}
function card(c,{pendingKey}={}){
 const item=el('article',null,'site-comment-card'),head=el('div',null,'site-comment-head');
 if(c.avatar)head.append(glyph(c.avatar));
 head.append(el('strong',c.name||'anonymous'),el('time',date(c.created_at||c.timestamp)));
 item.append(head);if(c.comment)item.append(richText(el('div',null,'site-comment-text'),c.comment));
 const image=guestbookImage(c.image_key,pendingKey);if(image)item.append(image);
 if(c.reply||c.reply_image_key){const r=el('div',null,'site-comment-reply');const author=el('div',null,'site-comment-reply-head');if(c.reply_avatar)author.append(glyph(c.reply_avatar));author.append(el('strong','jamie replied:'));r.append(author);if(c.reply)r.append(richText(el('div',null,'site-comment-text'),c.reply));const replyImage=guestbookImage(c.reply_image_key);if(replyImage)r.append(replyImage);if(c.reply_timestamp)r.append(el('time',date(c.reply_timestamp)));item.append(r)}
 return item;
}
let emojiLoader,emojiData;
function loadEmoji(){
 if(window.EmojiMart?.Picker)return Promise.resolve();
 return emojiLoader||=(new Promise((resolve,reject)=>{
   const script=el('script');script.src='https://cdn.jsdelivr.net/npm/emoji-mart@5.6.0/dist/browser.js';
   script.onload=resolve;script.onerror=()=>{emojiLoader=null;reject(Error('emoji picker unavailable'))};document.head.append(script);
 }));
}
function loadEmojiData(){return emojiData||=fetch('https://cdn.jsdelivr.net/npm/@emoji-mart/data@1.2.1').then(r=>{if(!r.ok)throw Error('emoji data unavailable');return r.json()}).catch(e=>{emojiData=null;throw e})}
function icon(kind){const n=el('span',null,'site-icon site-icon-'+kind);n.setAttribute('aria-hidden','true');return n}
function picker(box,choose,{avatars=false}={}){
 // Native Emoji Mart picker; custom items are exposed through its star category.
 box._disposePicker?.();box.replaceChildren();box.classList.add('site-emoji-picker','site-native-picker');
 const entries=catalog.map(e=>({value:':'+e.id+':',id:e.id,name:e.name,src:e.src}));
 const pixels=avatars?cats.map((v,i)=>({value:v,id:'site_pixel_'+i,name:v.slice(4,-4)+' avatar',src:'/avatars/'+v.slice(4)})):[];
 const lookup=new Map([...entries,...pixels].map(e=>[e.id,e.value]));
 const groups=[...(avatars?[{id:'site_pixels',name:'pixel avatars',emojis:pixels.map(e=>({id:e.id,name:e.name,keywords:['pixel','avatar','cat'],skins:[{src:e.src}]}))}]:[]),
   {id:'custom',name:'custom',emojis:entries.map(e=>({id:e.id,name:e.name,keywords:[e.id,e.name],skins:[{src:e.src}]}))}];
 function makeSection(label,list){
   const section=el('section',null,'site-native-custom-section');
   section.append(el('div',label,'site-native-custom-heading'));
   const grid=el('div',null,'site-native-custom-grid');
   for(const entry of list){
     const button=el('button');button.type='button';button.title=entry.name;button.setAttribute('aria-label',entry.name);
     button.append(glyph(entry.value,'comment-inline-emoji'));
     button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();choose(entry.value)});
     grid.append(button);
   }
   section.append(grid);return section
 }
 let disposed=false,frame=0,host=null,attempts=0;
 box._disposePicker=()=>{disposed=true;cancelAnimationFrame(frame)};
 function schedule(){if(!disposed&&!frame&&attempts++<120)frame=requestAnimationFrame(()=>{frame=0;styleNative()})}
 function styleNative(){
   if(disposed||!box.isConnected)return;
   const root=host?.shadowRoot;
   if(!root?.querySelector('#root')){schedule();return}
   const style=el('style');style.dataset.siteNativeLayout='1';
   style.textContent=`
     #root{width:100%!important;height:100%;max-height:100%;box-sizing:border-box}
     .scroll{width:100%;box-sizing:border-box;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(var(--rgb-color),.30) transparent}
     .scroll::-webkit-scrollbar{width:6px}.scroll::-webkit-scrollbar-thumb{background:rgba(var(--rgb-color),.30);border-radius:6px}
   `;root.append(style);
 }
 const fallback=el('div',null,'site-picker-fallback');
 const fallbackGrid=el('div',null,'site-native-custom-grid');
 standard.forEach(v=>{const b=el('button',v);b.type='button';b.onclick=()=>choose(v);fallbackGrid.append(b)});
 fallback.append(fallbackGrid);
 if(pixels.length)fallback.append(makeSection('pixel avatars',pixels));
 fallback.append(makeSection('custom emojis',entries));box.append(fallback);
 Promise.all([loadEmoji(),loadEmojiData()]).then(([,data])=>{
   if(disposed||!box.isConnected)return;
   // Same options as chat, no restrictive categories array, and a fixed-height
   // native scroll area (no outer competing scrollbar).
   const innerWidth=Math.max(100,box.clientWidth-6),usableWidth=innerWidth-20;
   const columns=Math.max(4,Math.min(10,Math.floor(usableWidth/26)));
   const cellSize=Math.max(22,Math.floor(usableWidth/columns));
   host=new window.EmojiMart.Picker({data:()=>Promise.resolve(data),custom:groups,emojiSize:Math.min(18,cellSize-6),emojiButtonSize:cellSize,perLine:columns,theme:document.documentElement.classList.contains('theme-pastel')||document.documentElement.dataset.dashboardTheme==='pastel'?'light':'dark',previewPosition:'none',onEmojiSelect:e=>{const value=e.native||lookup.get(e.id);if(value)choose(value)}});
   box.replaceChildren(host);schedule();
 }).catch(()=>{});
}
let floating=null,anchor=null,closeObserver=null,sizeObserver=null;
function closePicker(restoreFocus=false){
 const p=floating,a=anchor;floating=null;anchor=null;closeObserver?.disconnect();closeObserver=null;sizeObserver?.disconnect();sizeObserver=null;
 if(a)a.setAttribute('aria-expanded','false');if(p){p.querySelector('.site-native-picker')?._disposePicker?.();try{if(p.matches(':popover-open'))p.hidePopover()}catch{}p.remove()}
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
document.addEventListener('pointerdown',e=>{const path=e.composedPath();if(floating&&!path.includes(floating)&&!path.includes(anchor))closePicker()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&floating){e.preventDefault();e.stopPropagation();closePicker(true)}},true);
window.addEventListener('resize',positionPicker);window.visualViewport?.addEventListener('resize',positionPicker);window.visualViewport?.addEventListener('scroll',positionPicker);document.addEventListener('scroll',e=>{if(floating&&!floating.contains(e.target))positionPicker()},true);
function attach(form,field){
 if(!form||form.dataset.commentReady)return;form.dataset.commentReady='1';
 const name=form.elements.name;if(name){name.maxLength=40;if(!name.value)name.value=get('site_comment_name')||get('chat_name');name.addEventListener('change',()=>set('site_comment_name',name.value.trim()))}
 if(field)field.maxLength=500;
 if(form.matches('.blog-comment-form,.jami-art-comment-form')){const submit=form.querySelector('button[type="submit"]');if(submit){submit.textContent='submit';submit.classList.add('site-comment-submit')}}
 const wrap=el('div',null,'site-comment-name-row'),avatar=el('button');avatar.type='button';avatar.className='site-avatar-select';avatar.setAttribute('aria-label','choose avatar');avatar.setAttribute('aria-expanded','false');avatar.setAttribute('aria-haspopup','dialog');avatar.append(glyph(avatarValue));if(name){name.before(wrap);wrap.append(avatar,name)}else{form.prepend(wrap);wrap.append(avatar)}
 avatar.onclick=()=>openPicker(avatar,v=>{avatarValue=v;set('site_comment_avatar',v);document.querySelectorAll('.site-avatar-select:not([data-reply-avatar])').forEach(b=>b.replaceChildren(glyph(v)))},{avatars:true});
 if(field){const next=field.nextSibling;const holder=replyPicker(field);form.insertBefore(holder,next?.parentNode===form?next:null);}
 form.addEventListener('submit',()=>{if(name)set('site_comment_name',name.value.trim());closePicker()},true);
}
function replyPicker(field){
 const wrap=el('div',null,'site-comment-content-row'),tools=el('div',null,'site-comment-tools'),button=el('button',null,'site-comment-emoji-button');
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9h.01M15 9h.01" stroke-width="1.9"/></svg>';
 button.type='button';button.title='insert emoji';button.setAttribute('aria-label','insert emoji');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
 // Keep the caret and selection when the pointer activates the button.
 button._emojiReturnFocus=field;button.addEventListener('mousedown',e=>e.preventDefault());
 button.onclick=()=>openPicker(button,v=>{field.setRangeText(v,field.selectionStart??field.value.length,field.selectionEnd??field.value.length,'end');field.dispatchEvent(new Event('input',{bubbles:true}));field.focus()});
 tools.append(button);wrap.append(field,tools);return wrap;
}
function adminReplyEditor(field,existingAvatar){
 const editor=el('div',null,'site-admin-reply-editor'),row=el('div',null,'site-comment-name-row'),button=el('button',null,'site-avatar-select');
 let selected=existingAvatar||get('site_admin_reply_avatar')||'🐱';
 button.type='button';button.dataset.replyAvatar='true';button.setAttribute('aria-label','choose reply avatar');button.setAttribute('aria-expanded','false');button.setAttribute('aria-haspopup','dialog');button.append(glyph(selected));
 button.onclick=()=>openPicker(button,v=>{selected=v;set('site_admin_reply_avatar',v);button.replaceChildren(glyph(v))},{avatars:true});
 row.append(button,el('strong','jamie'));editor.append(row,replyPicker(field));
 editor.getAvatar=()=>selected;return editor;
}
let visitor=get('blog_visitor');if(!/^[a-f0-9-]{36}$/.test(visitor)){visitor=crypto.randomUUID();set('blog_visitor',visitor)}
window.JmeowComments={el,glyph,richText,card,picker,openPicker,closePicker,icon,replyPicker,adminReplyEditor,imageEditor,attach,avatar:()=>avatarValue,visitor,date};
})();
