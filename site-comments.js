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
 // Use the same native Emoji Mart picker and shadow-scroll custom section as chat.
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
 let disposed=false,frame=0,observer=null,host=null,section=null,root=null,searchInput=null;
 box._disposePicker=()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();searchInput?.removeEventListener('input',schedule)};
 function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(()=>{frame=0;inject()})}
 function inject(){
   if(disposed||!box.isConnected)return;
   root=host?.shadowRoot;
   const scroll=root?.querySelector('.scroll.flex-grow.padding-lr')||root?.querySelector('.scroll');
   if(!scroll){schedule();return}
   if(!observer){observer=new MutationObserver(schedule);observer.observe(root,{childList:true,subtree:true})}
   if(!root.querySelector('style[data-site-native-custom]')){
     const style=el('style');style.dataset.siteNativeCustom='1';
     style.textContent=`
       #root{width:100%;height:100%;max-height:100%;box-sizing:border-box}
       .scroll{min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(var(--rgb-color),.30) transparent}
       .scroll::-webkit-scrollbar{width:6px}.scroll::-webkit-scrollbar-thumb{background:rgba(var(--rgb-color),.30);border-radius:6px}
       .site-native-custom-section{padding:8px 0 10px;border-top:1px solid rgba(var(--rgb-color),.15)}
       .site-native-custom-heading{margin-bottom:6px;font-size:13px;font-weight:500;color:rgb(var(--rgb-color))}
       .site-native-custom-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(28px,1fr));gap:2px}
       .site-native-custom-grid button{display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:2px;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font-size:19px}
       .site-native-custom-grid button:hover,.site-native-custom-grid button:focus-visible{background:rgba(var(--rgb-color),.12)}
       .site-native-custom-grid img{width:22px;height:22px;object-fit:contain}
     `;root.append(style);
   }
   const input=root.querySelector('input[type=search]')||root.querySelector('input');
   if(searchInput!==input){searchInput?.removeEventListener('input',schedule);searchInput=input;searchInput?.addEventListener('input',schedule)}
   const query=(input?.value||'').trim().toLowerCase(),match=e=>[e.name,e.id].some(v=>v.toLowerCase().includes(query));
   // The chat picker supplies its custom list inside the native scroll area.
   // Append it after the native categories (not above the Unicode emojis).
   if(!section||section.dataset.query!==query){
      section?.remove();section=el('div');section.dataset.siteNativeEntries='1';section.dataset.query=query;
      const p=pixels.filter(match),c=entries.filter(match);
      if(p.length)section.append(makeSection('pixel avatars',p));
      if(c.length)section.append(makeSection('custom emojis',c));
   }
   // Native search/category rendering may replace the scroll contents. Restore
   // the injected section only if it was actually removed.
   if(section.parentNode!==scroll)scroll.append(section);
 }
 box._jumpCustom=()=>{
   if(!root)return;const input=root.querySelector('input[type=search]')||root.querySelector('input');if(input?.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true,composed:true}))}
   requestAnimationFrame(()=>{inject();if(section?.parentNode){const scroll=section.parentNode;scroll.scrollTop+=section.getBoundingClientRect().top-scroll.getBoundingClientRect().top}});
 };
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
   host=new window.EmojiMart.Picker({data:()=>Promise.resolve(data),custom:groups,emojiSize:16,emojiButtonSize:26,perLine:Math.max(4,Math.min(10,Math.floor((box.clientWidth-26)/26))),theme:document.documentElement.classList.contains('theme-pastel')||document.documentElement.dataset.dashboardTheme==='pastel'?'light':'dark',previewPosition:'none',onEmojiSelect:e=>{const value=e.native||lookup.get(e.id);if(value)choose(value)}});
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
 const jump=el('button','custom','site-picker-custom-jump');jump.type='button';jump.title='jump to custom emojis';jump.onclick=()=>box._jumpCustom?.();bar.append(jump,close);p.append(bar,box);document.body.append(p);button.setAttribute('aria-expanded','true');button.setAttribute('aria-controls',p.id);try{p.showPopover()}catch{p.removeAttribute('popover')};
 render();positionPicker();if(window.ResizeObserver){sizeObserver=new ResizeObserver(positionPicker);sizeObserver.observe(p)}closeObserver=new MutationObserver(()=>{if(!anchor?.isConnected||!anchor.getClientRects().length)closePicker()});closeObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open','style','class']});
}
document.addEventListener('pointerdown',e=>{const path=e.composedPath();if(floating&&!path.includes(floating)&&!path.includes(anchor))closePicker()},true);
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
