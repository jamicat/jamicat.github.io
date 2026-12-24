(() => {
  'use strict';
  const B=window.JmeowBlog, panel=document.getElementById('panelBlog');
  if(!B||!panel)return;
  const get=id=>document.getElementById(id), editor=get('blogEditor'),title=get('blogTitle'),font=get('blogFont'),size=get('blogSize'),toggle=get('blogEnabled'),status=get('blogAdminStatus'),list=get('blogAdminList'),thumb=get('blogThumbPreview'),form=get('blogForm'),save=get('blogSave'),more=get('blogAdminMore');
  const C=window.JmeowComments,tags=get('blogTags'),excerpt=get('blogExcerpt'),postComments=get('blogPostComments'),postVotes=get('blogPostVotes');
  const credential=()=>sessionStorage.getItem('jmeow_admin_key')||'';
  let postFont='fredoka',selectedImage=null,selectedVideo=null,fontRange=null,serverFormat=0;
  const imageTools=get('blogImageTools'),imageSize=get('blogImageSize'),imageSizeValue=get('blogImageSizeValue'),imageNumber=get('blogImageWidthNumber'),fontLabel=get('blogFontLabel');
  const videoTools=get('blogVideoTools'),videoSlider=get('blogVideoSize'),videoValue=get('blogVideoSizeValue');
  let postId=null,thumbnail=null,range=null,dirty=false,busy=false,generation=0,listGeneration=0,offset=0,enabled=null,urls=new Map(),created=false;
  const req=(path,options={})=>B.request('/api/admin/blog'+path,{...options,headers:{Authorization:'Bearer '+credential(),...options.headers}});
  const send=(path,data)=>req(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  function report(text){status.textContent=text;}
  function release(){for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();}
  function setBusy(value){busy=value;save.disabled=value;toggle.disabled=value||enabled===null;for(const button of panel.querySelectorAll('[data-blog-edit],#blogNew,#blogAdminMore'))button.disabled=value;}
  function mark(){dirty=true;}
  function syncVideoTools(){
    if(!selectedVideo)return;
    const size=Number(selectedVideo.dataset.blogVideoSize)||480,index=Math.max(0,B.videoSizes.indexOf(size));
    videoSlider.value=String(index);videoValue.textContent=['small','medium','large','extra large'][index]+' · '+B.videoSizes[index]+'px';
    for(const button of videoTools.querySelectorAll('[data-blog-video-align]'))button.setAttribute('aria-pressed',String(button.dataset.blogVideoAlign===(selectedVideo.dataset.blogAlign||'center')));
  }
  function selectVideo(node){
    selectedVideo?.classList.remove('blog-selected-video');selectedVideo=node&&editor.contains(node)?node:null;
    videoTools.hidden=!selectedVideo;if(selectedVideo){selectImage(null);selectedVideo.classList.add('blog-selected-video');syncVideoTools();}
  }
  function selectImage(img){
    selectedImage?.classList.remove('blog-selected-image');selectedImage=img&&editor.contains(img)?img:null;
    imageTools.hidden=!selectedImage;
    if(selectedImage){selectVideo(null);selectedImage.classList.add('blog-selected-image');syncImageTools();}
  }
  function syncImageTools(){
    if(!selectedImage)return;
    const host=selectedImage.parentElement||editor,style=getComputedStyle(host);
    const available=Math.max(1,host.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0));
    const explicit=Number(selectedImage.dataset.blogWidth),width=explicit||Math.min(100,Math.max(1,Math.round(selectedImage.getBoundingClientRect().width/available*100)));
    imageSize.value=imageNumber.value=String(width);imageSizeValue.textContent=explicit?width+'%':'auto';
    for(const button of imageTools.querySelectorAll('[data-blog-image-align]'))button.setAttribute('aria-pressed',String(button.dataset.blogImageAlign===(selectedImage.dataset.blogAlign||'center')));
  }
  function setWidth(value){
    if(!selectedImage||!editor.contains(selectedImage)||!Number.isFinite(value))return;
    B.imageWidth(selectedImage,Math.min(100,Math.max(1,Math.round(value))));syncImageTools();mark();
  }
  function fontUI(){const inline=range&&!range.collapsed&&editor.contains(range.commonAncestorContainer);fontLabel.textContent=inline?'selected text font':'post font';font.value=inline?'':postFont;}
  editor.addEventListener('click',e=>{const video=e.target.closest('[data-blog-video]');if(video){selectVideo(video);return;}selectVideo(null);const img=e.target.closest('img[data-blog-image]');selectImage(img);});
  editor.addEventListener('focusin',e=>{const video=e.target.closest('[data-blog-video]');if(video)selectVideo(video);});
  videoSlider.addEventListener('input',()=>{if(selectedVideo&&editor.contains(selectedVideo)){B.videoSize(selectedVideo,B.videoSizes[Number(videoSlider.value)]);syncVideoTools();mark();}});
  for(const button of videoTools.querySelectorAll('[data-blog-video-align]'))button.onclick=()=>{if(selectedVideo&&editor.contains(selectedVideo)){B.imageAlign(selectedVideo,button.dataset.blogVideoAlign);syncVideoTools();mark();}};
  get('blogRemoveVideo').onclick=()=>{if(selectedVideo){selectedVideo.remove();selectVideo(null);range=null;mark();}};
  get('blogYoutube').addEventListener('mousedown',e=>e.preventDefault());
  get('blogYoutube').onclick=()=>{
    if(busy)return;remember();const raw=prompt('paste a youtube video url');if(raw===null)return;
    const id=B.youtubeId(raw);if(!id){report('enter a valid youtube video url');return;}
    restore();const video=B.createVideo({id,size:480,align:'center'},true);
    document.execCommand('insertHTML',false,video.outerHTML+'<br>');remember();mark();
    const added=Array.from(editor.querySelectorAll('[data-blog-video]')).filter(n=>n.dataset.blogVideo===id).at(-1);if(added)selectVideo(added);report('youtube video added');
  };
  imageSize.addEventListener('input',()=>setWidth(Number(imageSize.value)));
  imageNumber.addEventListener('change',()=>{if(imageNumber.value.trim())setWidth(Number(imageNumber.value));else syncImageTools();});
  imageNumber.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();imageNumber.blur();}});
  get('blogImageAuto').onclick=()=>{if(selectedImage){B.imageWidth(selectedImage,null);syncImageTools();mark();}};
  for(const button of imageTools.querySelectorAll('[data-blog-image-align]'))button.onclick=()=>{if(selectedImage&&editor.contains(selectedImage)){B.imageAlign(selectedImage,button.dataset.blogImageAlign);syncImageTools();mark();}};
  get('blogRemoveImage').onclick=()=>{if(!selectedImage)return;selectedImage.remove();selectImage(null);range=null;mark();};
  function canLeave(){return !dirty||confirm('discard unsaved changes?');}
  function newPost(force=false){
    if(!force&&(busy||!canLeave()))return;
    generation++;release();postId=crypto.randomUUID();thumbnail=null;range=null;fontRange=null;dirty=false;created=false;title.value='';tags.value='';excerpt.value='';postComments.checked=postVotes.checked=true;postFont='fredoka';font.value=postFont;size.value='16';selectVideo(null);selectImage(null);editor.style.removeProperty('text-align');editor.replaceChildren();fontUI();thumb.hidden=true;thumb.removeAttribute('src');get('blogRemoveThumb').hidden=true;get('blogEditorHeading').textContent='new post';B.style(editor,postFont,size.value);form.hidden=false;
  }
  async function resolveImage(id,owner=postId){
    if(urls.has(id))return urls.get(id);
    const gen=generation, res=await fetch(B.imageUrl(owner,id,true),{headers:{Authorization:'Bearer '+credential()},cache:'no-store'});
    if(!res.ok)throw Error('image unavailable');
    const blob=await res.blob();if(gen!==generation)return '';
    const url=URL.createObjectURL(blob);if(urls.has(id)){URL.revokeObjectURL(url);return urls.get(id);}urls.set(id,url);return url;
  }
  async function showThumb(){
    const gen=generation,id=thumbnail;
    thumb.hidden=!id;get('blogRemoveThumb').hidden=!id;
    if(!id){thumb.removeAttribute('src');return;}
    const src=await resolveImage(id).catch(()=>null);
    if(gen===generation&&thumbnail===id&&src)thumb.src=src;
  }
  async function refresh(append=false){
    if(!credential())return;const seq=++listGeneration;if(!append){offset=0;list.replaceChildren();}
    toggle.disabled=true;more.hidden=true;
    try{
      const data=await req('?offset='+offset);if(seq!==listGeneration||!credential())return;
      enabled=data.enabled===true;serverFormat=Number(data.formatVersion)||0;toggle.checked=enabled;toggle.disabled=busy;if(data.settings){get('blogGlobalComments').checked=data.settings.comments;get('blogGlobalVotes').checked=data.settings.votes;get('blogApproval').checked=data.settings.approval;}
      for(const p of data.posts){
        const row=B.el('div',undefined,'blog-admin-row');const info=B.el('div');info.append(B.el('strong',p.title),B.el('small',B.date(p.created_at)));const actions=B.el('div',undefined,'actions');
        const edit=B.el('button','edit'),del=B.el('button','delete','danger-button');edit.type=del.type='button';edit.dataset.blogEdit=del.dataset.blogEdit='';edit.disabled=del.disabled=busy;
        edit.onclick=()=>openPost(p.id);del.onclick=()=>deletePost(p.id,p.title);actions.append(edit,del);row.append(info,actions);list.append(row);
      }
      offset+=data.posts.length;more.hidden=!data.more;
      if(!offset)list.append(B.el('p','no posts yet','muted'));
      if(!postId)newPost(true);
    }catch(e){if(seq===listGeneration)report(e.message);}
  }
  async function openPost(id){
    if(busy||!canLeave())return;const gen=++generation;setBusy(true);report('loading...');
    try{
      const p=await req('/post/'+id);if(gen!==generation)return;
      release();postId=p.id;created=true;thumbnail=p.thumbnail||null;range=null;fontRange=null;dirty=false;title.value=p.title;tags.value=(p.tags||[]).join(', ');excerpt.value=p.custom_excerpt||'';postComments.checked=p.comments_enabled!==false;postVotes.checked=p.votes_enabled!==false;postFont=p.font;font.value=postFont;size.value=String(p.size);selectVideo(null);selectImage(null);editor.style.removeProperty('text-align');fontUI();B.style(editor,postFont,size.value);B.render(editor,p.content,asset=>resolveImage(asset,p.id),true);await showThumb();if(gen!==generation)return;get('blogEditorHeading').textContent='edit post';form.hidden=false;report('');
    }catch(e){if(gen===generation)report(e.message);}finally{if(gen===generation)setBusy(false);}
  }
  async function deletePost(id,name){
    if(busy||!confirm('delete “'+name+'”? this cannot be undone.'))return;const gen=generation;setBusy(true);
    try{await send('/delete',{id});if(gen!==generation)return;if(postId===id)newPost(true);report('post deleted');await refresh();}catch(e){report(e.message);}finally{setBusy(false);}
  }
  function remember(){const sel=window.getSelection();if(sel?.rangeCount&&editor.contains(sel.anchorNode)&&editor.contains(sel.focusNode)){range=sel.getRangeAt(0).cloneRange();fontUI();}}
  function restore(){editor.focus();const sel=window.getSelection();if(range&&editor.contains(range.commonAncestorContainer)){sel.removeAllRanges();sel.addRange(range);}else{const r=document.createRange();r.selectNodeContents(editor);r.collapse(false);sel.removeAllRanges();sel.addRange(r);}}
  function command(cmd,value=null){restore();document.execCommand('styleWithCSS',false,false);document.execCommand(cmd,false,value);remember();mark();}
  document.addEventListener('selectionchange',remember);editor.addEventListener('input',()=>{if(selectedImage&&!editor.contains(selectedImage))selectImage(null);if(selectedVideo&&!editor.contains(selectedVideo))selectVideo(null);remember();mark();});
  editor.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));mark();});
  editor.addEventListener('drop',e=>e.preventDefault());
  for(const button of panel.querySelectorAll('[data-blog-command]')){
    button.addEventListener('mousedown',e=>e.preventDefault());button.onclick=()=>command(button.dataset.blogCommand);
  }
  get('blogLink').addEventListener('mousedown',e=>e.preventDefault());get('blogLink').onclick=()=>{remember();const raw=prompt('link url (https:// or mailto:)');if(raw===null)return;const href=B.safeLink(raw);if(!href){report('enter a valid link');return;}restore();if(window.getSelection().isCollapsed){const a=B.el('a',href);a.href=href;document.execCommand('insertHTML',false,a.outerHTML);remember();mark();}else command('createLink',href);};
  const emojiBox=get('blogEmojiBox'),emojiButton=get('blogEmoji');emojiButton.addEventListener('mousedown',e=>e.preventDefault());emojiButton.onclick=()=>{remember();C.openPicker(emojiButton,emoji=>{if(emoji.startsWith(':')){restore();const image=C.glyph(emoji,'comment-inline-emoji');document.execCommand('insertHTML',false,image.outerHTML);remember();mark();}else command('insertText',emoji);});};
  const tagEmoji=get('blogTagEmoji');tagEmoji.onclick=()=>C.openPicker(tagEmoji,emoji=>{tags.setRangeText(emoji,tags.selectionStart??tags.value.length,tags.selectionEnd??tags.value.length,'end');mark();tags.focus()});
  async function upload(file,asThumb){
    if(!file||busy)return;if(file.size>8000000){report('image must be under 8 mb');return;}
    const gen=generation,id=postId;setBusy(true);report('uploading...');
    try{
      const data=new FormData();data.append('image',file);const result=await req('/upload/'+id,{method:'POST',body:data});if(gen!==generation)return;
      urls.set(result.id,URL.createObjectURL(file));
      if(asThumb){thumbnail=result.id;await showThumb();}
      else {restore();const img=B.el('img');img.dataset.blogImage=result.id;img.src=urls.get(result.id);img.alt=file.name.replace(/\.[^.]+$/,'').slice(0,300);img.contentEditable='false';document.execCommand('insertHTML',false,img.outerHTML+'<br>');remember();const added=Array.from(editor.querySelectorAll('img[data-blog-image]')).find(n=>n.dataset.blogImage===result.id);if(added)selectImage(added);}
      mark();report('image added; save the post to publish');
    }catch(e){if(gen===generation)report(e.message);}finally{if(gen===generation)setBusy(false);}
  }
  get('blogImage').addEventListener('mousedown',e=>e.preventDefault());get('blogImage').onclick=()=>{remember();get('blogImageFile').click();};
  get('blogImageFile').onchange=e=>{upload(e.target.files[0],false);e.target.value='';};
  get('blogThumbFile').onchange=e=>{upload(e.target.files[0],true);e.target.value='';};
  get('blogRemoveThumb').onclick=()=>{if(busy)return;thumbnail=null;showThumb();mark();};
  title.addEventListener('input',mark);title.addEventListener('focus',()=>{range=null;fontRange=null;fontUI();});
  font.addEventListener('pointerdown',()=>{fontRange=range&&!range.collapsed?range.cloneRange():null;});
  size.addEventListener('input',()=>{B.style(editor,postFont,size.value);mark();});
  font.addEventListener('change',()=>{
    const chosen=font.value;if(fontRange&&editor.contains(fontRange.commonAncestorContainer))range=fontRange;fontRange=null;if(!Object.hasOwn(B.fontFaces,chosen)){fontUI();return;}
    if(range&&!range.collapsed&&editor.contains(range.commonAncestorContainer)){
      // Explicitly restore the highlighted range after the native selector takes focus.
      command('fontName',B.fontFaces[chosen]);fontUI();
    }else{postFont=chosen;B.style(editor,postFont,size.value);fontUI();mark();}
  });
  form.onsubmit=async e=>{
    e.preventDefault();if(busy)return;const gen=generation,content=B.serialize(editor);
    if(!title.value.trim()||(!editor.textContent.trim()&&!editor.querySelector('img[data-blog-image],img[data-comment-emoji],[data-blog-video]'))){report('enter a title and post body');return;}
    const advanced=nodes=>nodes.some(n=>n&&typeof n==='object'&&(n.tag==='span'||n.align!==undefined||(n.tag==='img'&&n.width!==undefined&&n.width<25)||(Array.isArray(n.children)&&advanced(n.children))));
    const embeds=nodes=>nodes.some(n=>n&&typeof n==='object'&&(n.tag==='youtube'||(Array.isArray(n.children)&&embeds(n.children))));
    const requiredVersion=5;
    if(serverFormat<requiredVersion){
      setBusy(true);report('checking worker version...');
      // Ask the server again: the Worker may have been deployed while this draft was open.
      try{const latest=await req('?offset=0');serverFormat=Number(latest.formatVersion)||0;}catch{}
      if(gen!==generation||!credential())return;
      if(serverFormat<requiredVersion){report('deploy the latest blog worker before saving this formatting or video. your draft is still here.');setBusy(false);return;}
    }
    setBusy(true);report('saving...');
    try{await send('/save',{id:postId,title:title.value,font:postFont,size:Number(size.value),thumbnail,content,tags:tags.value.split(',').map(x=>x.trim()).filter(Boolean),custom_excerpt:excerpt.value,comments_enabled:postComments.checked,votes_enabled:postVotes.checked});if(gen!==generation)return;created=true;dirty=false;get('blogEditorHeading').textContent='edit post';report(enabled?'post published':'post saved (blog hidden)');await refresh();}
    catch(e){if(gen===generation)report(e.message);}finally{if(gen===generation)setBusy(false);}
  };
  toggle.onchange=async()=>{const previous=enabled,gen=generation;setBusy(true);try{const res=await send('/settings',{enabled:toggle.checked});if(gen!==generation)return;enabled=res.enabled;toggle.checked=enabled;report(enabled?'blog enabled':'blog hidden; posts kept');}catch(e){toggle.checked=previous;report(e.message);}finally{if(gen===generation)setBusy(false);}};
  get('blogNew').onclick=()=>{newPost();report('');};more.onclick=()=>refresh(true);
  get('blogAdminRefresh').onclick=()=>refresh();
  for(const field of [tags,excerpt,postComments,postVotes])field.addEventListener('input',mark);
  get('blogSaveSettings').onclick=async()=>{if(serverFormat<5){report('deploy the latest blog worker first');return;}try{await send('/settings',{comments:get('blogGlobalComments').checked,votes:get('blogGlobalVotes').checked,approval:get('blogApproval').checked});report('blog settings saved');}catch(e){report(e.message);}};
  async function moderation(){const host=get('blogModerationList');host.replaceChildren(B.el('p','loading...'));try{const data=await req('/comments');host.replaceChildren();const act=async payload=>{try{await send('/comments',payload);await moderation();}catch(e){report(e.message)}};
    for(const c of data.comments){const row=B.el('div',undefined,'blog-moderation-row');row.append(C.card(c),B.el('small','post: '+c.post_id+' · '+c.status));const reply=B.el('textarea');reply.value=c.reply||'';reply.maxLength=500;reply.placeholder='write a reply...';const editor=C.adminReplyEditor(reply,c.reply_avatar);row.append(editor);const actions=B.el('div',undefined,'blog-admin-options');for(const action of [...(c.status==='pending'?['approve']:[]),'reply','delete','ban']){const b=B.el('button',action==='reply'?'save reply':action);b.type='button';b.onclick=()=>{if(['delete','ban'].includes(action)&&!confirm(action+' this commenter/comment?'))return;act({id:c.id,action,reply:reply.value,reply_avatar:editor.getAvatar()})};actions.append(b)}row.append(actions);host.append(row)}
    if(!data.comments.length)host.append(B.el('p','no comments yet'));
    host.append(B.el('h3','banned commenters'));for(const ban of data.bans){const row=B.el('div',undefined,'blog-admin-options'),b=B.el('button','unban');b.type='button';b.onclick=()=>act({action:'unban',hash:ban.ip_hash});row.append(B.el('span',ban.name+' · '+B.date(ban.created_at)),b);host.append(row)}if(!data.bans.length)host.append(B.el('p','none'));
  }catch(e){host.replaceChildren(B.el('p',e.message))}}
  get('blogCommentsRefresh').onclick=moderation;get('blogModeration').addEventListener('toggle',()=>{if(get('blogModeration').open)moderation()});
  window.dashboardBlog={open:()=>refresh(),reset(){generation++;listGeneration++;release();postId=null;thumbnail=null;range=null;fontRange=null;dirty=false;enabled=null;serverFormat=0;busy=false;selectVideo(null);selectImage(null);editor.style.removeProperty('text-align');editor.replaceChildren();title.value='';list.replaceChildren();get('blogModerationList').replaceChildren();get('blogModeration').open=false;form.hidden=true;emojiBox.hidden=true;C.closePicker();report('');toggle.disabled=true;}};
  window.addEventListener('beforeunload',e=>{if(dirty&&credential()){e.preventDefault();e.returnValue='';}});
})();




