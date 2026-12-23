(() => {
  'use strict';
  const B=window.JmeowBlog,dialog=document.getElementById('blogWindow'),mobile=document.getElementById('blogMobileButton');
  if(!dialog||!B)return;
  const list=dialog.querySelector('#blogList'),post=dialog.querySelector('#blogPost'),back=dialog.querySelector('#blogBack'),more=dialog.querySelector('#blogMore'),status=dialog.querySelector('#blogStatus');
  let enabled=false,offset=0,sequence=0,refreshing=false;
  function syncTerminal(){
    const row=document.querySelector('#buttonRow');
    if(!row?.querySelector('[onclick="toggleHomepageChat()"]'))return;
    let button=row.querySelector('#blogTerminalButton');
    if(!button){button=B.el('button','blog','terminal-button theme-body text-xs');button.id='blogTerminalButton';button.type='button';button.setAttribute('aria-controls','blogWindow');row.append(button);}
    button.hidden=!enabled;
  }
  function availability(value){
    enabled=value===true;syncTerminal();mobile.hidden=!enabled;
    document.documentElement.classList.toggle('site-blog-enabled',enabled);
    if(!enabled&&dialog.open)dialog.close();
    if(!enabled){list.replaceChildren();post.replaceChildren();}
  }
  async function check(){if(refreshing)return;refreshing=true;try{const data=await B.request('/api/blog');availability(data.enabled);}catch{availability(false);}finally{refreshing=false;}}
  function viewList(){post.hidden=true;list.hidden=false;back.hidden=true;}
  async function loadList(append=false){
    const seq=++sequence;viewList();status.textContent='loading...';more.hidden=true;
    if(!append){offset=0;list.replaceChildren();}
    try{
      const data=await B.request('/api/blog?offset='+offset);if(seq!==sequence)return;
      availability(data.enabled);if(!enabled)return;
      for(const p of data.posts){
        const card=B.el('button',undefined,'blog-card');card.type='button';
        if(p.thumbnail){const img=B.el('img');img.alt='';img.loading='lazy';img.src=B.imageUrl(p.id,p.thumbnail);card.append(img);}
        const text=B.el('span',undefined,'blog-card-copy');text.append(B.el('strong',p.title),B.el('small',B.date(p.created_at)));
        if(p.excerpt)text.append(B.el('span',p.excerpt,'blog-excerpt'));
        card.append(text);card.addEventListener('click',()=>showPost(p.id));list.append(card);
      }
      offset+=data.posts.length;more.hidden=!data.more;status.textContent=offset?'':'no posts yet';
    }catch(e){if(seq===sequence)status.textContent=e.message;}
  }
  async function showPost(id){
    const seq=++sequence;list.hidden=true;post.hidden=false;back.hidden=false;more.hidden=true;post.replaceChildren();status.textContent='loading...';
    try{
      const p=await B.request('/api/blog/post/'+id);if(seq!==sequence||!enabled)return;
      const heading=B.el('h2',p.title),time=B.el('time',B.date(p.created_at));time.dateTime=p.created_at;
      const body=B.el('div',undefined,'blog-content');B.style(body,p.font,p.size);B.style(heading,p.font,Math.min(28,p.size+4));B.render(body,p.content,asset=>B.imageUrl(id,asset));post.append(heading,time,body);status.textContent='';dialog.querySelector('.blog-scroll').scrollTop=0;
    }catch(e){if(seq===sequence)status.textContent=e.message;}
  }
  function open(){if(!enabled)return;if(!dialog.open)dialog.show();loadList();}
  document.addEventListener('click',e=>{if(e.target.closest('#blogTerminalButton'))open();});window.openJmeowBlog=open;window.closeJmeowBlog=()=>{if(dialog.open)dialog.close();};
  const terminalContent=document.getElementById('terminalContent');if(terminalContent)new MutationObserver(syncTerminal).observe(terminalContent,{childList:true,subtree:true});
  dialog.querySelector('#blogClose').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{sequence++;list.replaceChildren();post.replaceChildren();window.dispatchEvent(new Event('jmeow-blog-close'));});
  back.addEventListener('click',()=>loadList());more.addEventListener('click',()=>loadList(true));
  window.addEventListener('focus',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  setInterval(()=>{if(!document.hidden)check();},60000);check();
})();
