(() => {
  'use strict';
  const B=window.JmeowBlog,dialog=document.getElementById('blogWindow'),mobile=document.getElementById('blogMobileButton');
  if(!dialog||!B)return;
  const list=dialog.querySelector('#blogList'),post=dialog.querySelector('#blogPost'),back=dialog.querySelector('#blogBack'),more=dialog.querySelector('#blogMore'),status=dialog.querySelector('#blogStatus');
  let enabled=false,offset=0,sequence=0,refreshing=false,tagFilter='',lastMonth='',loadedPosts=[];const C=window.JmeowComments;
  function syncTerminal(){
    const row=document.querySelector('#buttonRow');
    const watchParty=row?.querySelector('[onclick="toggleHomepageChat()"]');
    if(!watchParty)return;
    let button=row.querySelector('#blogTerminalButton');
    if(!button){button=B.el('button','blog','terminal-button theme-body text-xs');button.id='blogTerminalButton';button.type='button';button.setAttribute('aria-controls','blogWindow');}
    if(button.nextElementSibling!==watchParty)row.insertBefore(button,watchParty);
    button.hidden=!enabled;
  }
  function availability(value){
    enabled=value===true;syncTerminal();mobile.hidden=!enabled;
    document.documentElement.classList.toggle('site-blog-enabled',enabled);
    if(!enabled&&dialog.open)dialog.close();
    if(!enabled){list.replaceChildren();post.replaceChildren();}
  }
  async function check(){if(refreshing)return;refreshing=true;try{const data=await B.request('/api/blog');availability(data.enabled);}catch{availability(false);}finally{refreshing=false;}}
  // Hover/focus cards: no remote request before the reader interacts with a link.
  const preview=B.el('aside',undefined,'blog-link-preview');preview.hidden=true;preview.setAttribute('role','tooltip');document.body.append(preview);
  let previewAnchor=null,previewSeq=0;const metadataCache=new Map();
  function hidePreview(){previewAnchor=null;previewSeq++;preview.hidden=true;preview.replaceChildren();}
  function positionPreview(){
    if(!previewAnchor||preview.hidden)return;
    const r=previewAnchor.getBoundingClientRect(),w=preview.offsetWidth,h=preview.offsetHeight,pad=8;
    preview.style.left=Math.max(pad,Math.min(r.left,innerWidth-w-pad))+'px';
    preview.style.top=Math.max(pad,Math.min(r.bottom+8+h<innerHeight?r.bottom+8:r.top-h-8,innerHeight-h-pad))+'px';
  }
  function externalImage(url){
    try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return null;return u.href;}catch{return null;}
  }
  function addPreviewImage(url,seq){
    const src=externalImage(url);if(!src||seq!==previewSeq)return;
    const img=B.el('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';
    img.addEventListener('load',()=>{if(seq===previewSeq)positionPreview();});
    img.addEventListener('error',()=>{img.remove();positionPreview();});preview.prepend(img);img.src=src;
  }
  function metadata(url){
    if(metadataCache.has(url))return metadataCache.get(url);
    const task=(async()=>{
      try{const res=await fetch('https://api.microlink.io?url='+encodeURIComponent(url),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});if(!res.ok)return null;const data=await res.json();return data.status==='success'?data.data:null;}catch{return null;}
    })();
    metadataCache.set(url,task);return task;
  }
  async function showPreview(anchor){
    if(previewAnchor===anchor)return;hidePreview();
    const href=B.safeLink(anchor.href);if(!href)return;
    const u=new URL(href);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return;
    previewAnchor=anchor;const seq=++previewSeq;
    const heading=B.el('strong',anchor.textContent.trim().slice(0,110)||u.hostname),host=B.el('small',u.hostname);
    preview.append(heading,host);preview.hidden=false;positionPreview();
    if(/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(u.pathname)){addPreviewImage(href,seq);return;}
    // Avoid sending fragment identifiers or potentially private query parameters to metadata providers.
    u.hash='';u.search='';
    if(u.protocol!=='https:')return;
    const data=await metadata(u.href);if(seq!==previewSeq||!data)return;
    if(typeof data.title==='string'&&data.title)heading.textContent=data.title.slice(0,110);
    if(typeof data.description==='string'&&data.description)preview.append(B.el('p',data.description.slice(0,180)));
    if(data.image?.url)addPreviewImage(data.image.url,seq);positionPreview();
  }
  post.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const a=e.target.closest('a[href]');if(a)showPreview(a);});
  post.addEventListener('pointerout',e=>{if(previewAnchor&&!previewAnchor.contains(e.relatedTarget)&&document.activeElement!==previewAnchor)hidePreview();});
  post.addEventListener('focusin',e=>{const a=e.target.closest('a[href]');if(a)showPreview(a);});
  post.addEventListener('focusout',hidePreview);
  dialog.querySelector('.blog-scroll').addEventListener('scroll',hidePreview,{passive:true});
  window.addEventListener('resize',hidePreview,{passive:true});
  function tagButtons(tags){const row=B.el('div',undefined,'blog-tags');for(const tag of tags||[]){const b=B.el('button',undefined,'blog-tag');b.type='button';b.setAttribute('aria-label','filter posts tagged '+tag);C.richText(b,'# '+tag);b.onclick=()=>{tagFilter=tag;loadList()};row.append(b);}return row;}
  function month(value){return new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'Europe/London'}).format(new Date(value)).toLowerCase();}
  function reaction(kind,count){const n=B.el('button',undefined,'blog-stat blog-stat-comments');n.type='button';n.append(C.icon(kind),B.el('span',String(count??0)));n.setAttribute('aria-label','view '+String(count??0)+' comments');return n}
  // Both list and post use the same anonymous vote endpoint and visitor.
  const pendingVotes=new Map();
  function voteControl(p,compact=false){
    const vote=B.el('button',undefined,compact?'blog-stat blog-stat-vote':'blog-vote');
    vote.type='button';vote.disabled=true;let active=false;
    const endpoint='/api/blog/post/'+p.id+'/vote';
    vote.append(C.icon('heart'),B.el('span',String(p.votes??0)));vote.setAttribute('aria-label','upvote');
    function update(data){
      active=!!data.active;p.votes=data.votes;
      vote.setAttribute('aria-pressed',String(active));vote.replaceChildren(C.icon('heart'),B.el('span',String(data.votes)));
      vote.setAttribute('aria-label',(active?'remove upvote':'upvote')+' · '+data.votes);vote.disabled=false;vote.removeAttribute('title');
    }
    Promise.resolve(pendingVotes.get(p.id)).catch(()=>{}).then(()=>B.request(endpoint+'?visitor='+encodeURIComponent(C.visitor))).then(update).catch(()=>{vote.title='upvotes unavailable'});
    vote.onclick=async e=>{
      e.stopPropagation();if(vote.disabled)return;vote.disabled=true;
      const request=B.request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitor:C.visitor,active:!active})});pendingVotes.set(p.id,request);
      try{update(await request);}
      catch{vote.disabled=false;vote.title='could not update vote'}
      finally{if(pendingVotes.get(p.id)===request)pendingVotes.delete(p.id)}
    };
    return vote;
  }
  function makeCard(p){
    const card=B.el('article',undefined,'blog-card'),open=B.el('button',undefined,'blog-card-open');open.type='button';open.setAttribute('aria-label','read '+p.title);open.onclick=()=>showPost(p.id);card.append(open);
    const inner=B.el('div',undefined,'blog-card-inner');if(p.thumbnail){const img=B.el('img');img.alt='';img.loading='lazy';img.src=B.imageUrl(p.id,p.thumbnail);inner.append(img);}
    const text=B.el('div',undefined,'blog-card-copy'),meta=B.el('div',undefined,'blog-card-meta');
    const d=new Date(p.created_at),parts=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/London'}).formatToParts(d),part=k=>parts.find(x=>x.type===k)?.value||'';
    const date=B.el('span',undefined,'blog-date-ticket');date.append(B.el('b',part('day')),B.el('span',part('month').toLowerCase()+' '+part('hour')+':'+part('minute')));meta.append(date);
    const title=B.el('strong',p.title,'blog-card-title'),stats=B.el('span',undefined,'blog-stats');
    if(window.JmeowContentVotesEnabled&&p.votes_enabled)stats.append(voteControl(p,true));if(window.JmeowContentCommentsEnabled&&p.comments_enabled){const notes=reaction('comment',p.comment_count);notes.onclick=e=>{e.stopPropagation();showPost(p.id,true)};stats.append(notes)}
    text.append(meta,title);
    if(p.custom_excerpt||p.excerpt)text.append(C.richText(B.el('span',undefined,'blog-excerpt'),p.custom_excerpt||p.excerpt));
    inner.append(text);card.append(inner);
    if(p.tags?.length||stats.childNodes.length){
      const footer=B.el('div',undefined,'blog-card-footer');
      if(p.tags?.length)footer.append(tagButtons(p.tags));
      if(stats.childNodes.length)footer.append(stats);
      card.append(footer);
    }
    return card;
  }
  async function postEngagement(p,seq){if(!C||(!(window.JmeowContentCommentsEnabled&&p.comments_enabled)&&!(window.JmeowContentVotesEnabled&&p.votes_enabled)))return;
    const section=B.el('section',undefined,'blog-engagement'),bar=B.el('div',undefined,'blog-engagement-bar');section.append(bar);post.append(section);
    const endpoint='/api/blog/post/'+p.id,send=(path,data)=>B.request(endpoint+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(window.JmeowContentVotesEnabled&&p.votes_enabled)bar.append(voteControl(p));
    if(!window.JmeowContentCommentsEnabled||!p.comments_enabled)return;
    const heading=B.el('strong','comments','blog-comments-title'),comments=B.el('div',undefined,'blog-comments-list'),form=B.el('form',undefined,'blog-comment-form'),name=B.el('input'),message=B.el('textarea'),submit=B.el('button','post comment'),note=B.el('p',undefined,'blog-comment-note'),honey=B.el('input');name.name='name';name.placeholder='your name';name.required=true;name.maxLength=40;message.name='comment';message.placeholder='leave a comment...';message.required=true;message.minLength=2;message.maxLength=500;honey.name='website';honey.hidden=true;honey.tabIndex=-1;submit.type='submit';note.setAttribute('role','status');form.append(name,message,honey,submit,note);C.attach(form,message);section.append(heading,comments,form);
    async function refresh(){try{const data=await B.request(endpoint+'/comments');if(seq!==sequence)return;heading.textContent='comments';comments.replaceChildren(...data.comments.map(C.card));}catch{comments.textContent='could not load comments';}}
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;note.textContent='sending...';try{const data=await send('/comments',{name:name.value,comment:message.value,avatar:C.avatar(),website:honey.value});message.value='';note.textContent=data.status==='pending'?'sent for approval':'comment posted';await refresh();}catch(e){note.textContent=e.message;}finally{submit.disabled=false;}};
    await refresh();
  }
  function viewList(){C.closePicker();hidePreview();post.hidden=true;list.hidden=false;back.hidden=true;}
  async function loadList(append=false){
    const seq=++sequence;viewList();status.textContent='loading...';more.hidden=true;
    if(!append){offset=0;lastMonth='';loadedPosts=[];list.replaceChildren();if(tagFilter){const clear=B.el('button','show all posts ×','blog-clear-tag');clear.type='button';clear.onclick=()=>{tagFilter='';loadList()};list.append(clear);}}
    try{
      const data=await B.request('/api/blog?offset='+offset+'&tag='+encodeURIComponent(tagFilter));if(seq!==sequence)return;
      availability(data.enabled);if(!enabled)return;
      for(const p of data.posts){const m=month(p.created_at);if(lastMonth!==m){list.append(B.el('div',m,'blog-month'));lastMonth=m;}loadedPosts.push(p);list.append(makeCard(p));}
      offset+=data.posts.length;more.hidden=!data.more;status.textContent=offset?'':'no posts yet';
    }catch(e){if(seq===sequence)status.textContent=e.message;}
  }
  async function showPost(id,jumpToComments=false){
    C.closePicker();const seq=++sequence;list.hidden=true;post.hidden=false;back.hidden=false;more.hidden=true;post.replaceChildren();status.textContent='loading...';
    try{
      const p=await B.request('/api/blog/post/'+id);if(seq!==sequence||!enabled)return;
      const heading=B.el('h2',p.title),time=B.el('time',B.date(p.created_at));time.dateTime=p.created_at;
      const body=B.el('div',undefined,'blog-content');B.style(body,p.font,p.size);B.style(heading,p.font,Math.min(28,p.size+4));B.render(body,p.content,asset=>B.imageUrl(id,asset));post.append(heading,time,tagButtons(p.tags),B.el('hr',undefined,'blog-rule'),body);const nav=B.el('div',undefined,'blog-post-nav');for(const [label,index] of [['← older post',p.older],['newer post →',p.newer]]){const b=B.el('button',label);b.type='button';b.disabled=!index;b.onclick=()=>showPost(index);nav.append(b)}post.append(nav);status.textContent='';dialog.querySelector('.blog-scroll').scrollTop=0;if(root.classList.contains('mobile-site'))dialog.scrollIntoView({block:'start'});await postEngagement(p,seq);if(jumpToComments&&seq===sequence){const heading=post.querySelector('.blog-comments-title');if(heading)heading.scrollIntoView({block:'start',behavior:'auto'});}
    }catch(e){if(seq===sequence)status.textContent=e.message;}
  }
  // Same interact.js as the other desktop windows; phones stay in tab mode.
  const root=document.documentElement;
  const handle=B.el('span',undefined,'blog-resize-handle');handle.setAttribute('aria-hidden','true');dialog.append(handle);
  let desktopInteraction=null,desktopMode=null;
  const desktop=()=>!root.classList.contains('mobile-site');
  const clamp=(n,min,max)=>Math.min(Math.max(n,min),Math.max(min,max));
  function place(left,top,width,height){
    if(!desktop()||!dialog.open)return;
    const pad=8,maxW=Math.max(1,innerWidth-2*pad),maxH=Math.max(1,innerHeight-2*pad);
    width=clamp(width,Math.min(300,maxW),maxW);height=clamp(height,Math.min(260,maxH),maxH);
    left=clamp(left,pad,innerWidth-width-pad);top=clamp(top,pad,innerHeight-height-pad);
    dialog.dataset.blogPositioned='true';
    for(const [k,v] of Object.entries({left,top,width,height}))dialog.style.setProperty('--blog-'+k,Math.round(v)+'px');
  }
  function pin(){const r=dialog.getBoundingClientRect();place(r.left,r.top,r.width,r.height);}
  function syncDesktop(){
    const on=desktop();if(on===desktopMode||!window.interact)return;desktopMode=on;
    desktopInteraction ||= window.interact(dialog);
    if(!on){desktopInteraction.draggable(false).resizable(false);return;}
    desktopInteraction.draggable({
      allowFrom:'.blog-header',ignoreFrom:'button, a',inertia:true,
      listeners:{start:pin,move(e){const r=dialog.getBoundingClientRect();place(r.left+e.dx,r.top+e.dy,r.width,r.height);}}
    }).resizable({
      edges:{right:'.blog-resize-handle',bottom:'.blog-resize-handle'},inertia:false,
      listeners:{start:pin,move(e){
        const r=dialog.getBoundingClientRect();
        place(r.left,r.top,Math.min(e.rect.width,innerWidth-r.left-8),Math.min(e.rect.height,innerHeight-r.top-8));
      }}
    });
    if(dialog.open&&dialog.dataset.blogPositioned)pin();
  }
  window.addEventListener('resize',()=>{syncDesktop();if(desktop()&&dialog.open&&dialog.dataset.blogPositioned)pin();});
  new MutationObserver(syncDesktop).observe(root,{attributes:true,attributeFilter:['class']});syncDesktop();
  function open(){if(!enabled)return;if(!dialog.open)dialog.show();syncDesktop();if(desktop()&&dialog.dataset.blogPositioned)pin();loadList();}
  document.addEventListener('click',e=>{if(e.target.closest('#blogTerminalButton'))open();});window.openJmeowBlog=open;window.closeJmeowBlog=()=>{if(dialog.open)dialog.close();};
  const terminalContent=document.getElementById('terminalContent');if(terminalContent)new MutationObserver(syncTerminal).observe(terminalContent,{childList:true,subtree:true});
  dialog.querySelector('#blogClose').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{hidePreview();sequence++;list.replaceChildren();post.replaceChildren();window.dispatchEvent(new Event('jmeow-blog-close'));});
  back.addEventListener('click',()=>loadList());more.addEventListener('click',()=>loadList(true));
  window.addEventListener('focus',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  setInterval(()=>{if(!document.hidden)check();},60000);check();
})();


