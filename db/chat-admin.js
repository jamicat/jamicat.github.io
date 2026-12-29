(() => {
  const $ = id => document.getElementById(id);
  const panel = $('panelChat'), status = $('chatAdminStatus');
  let generation = 0, busy = false, snapshot = null, party = null, tree = null, motdEdited = false;
  const clientId = 'dashboard-' + (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join(''));
  const current = () => party?.state || {};
  const fmt = value => { if(!value) return ''; const date = new Date(value);return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString().toLowerCase(); };
  const time = value => {const n=Math.max(0,Math.trunc(Number(value)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
  const element = (tag, text, cls) => {const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const btn = (label, fn, danger=false) => { const b=element('button',label,danger?'danger-button':'');b.type='button';b.addEventListener('click',fn);b.dataset.action='1';return b; };
  async function request(path, payload, credential) {
    const r = await fetch(API+path, {
      method: payload===undefined?'GET':'POST',cache:'no-store',
      headers:{Authorization:'Bearer '+credential,...(payload===undefined?{}:{'Content-Type':'application/json'})},
      ...(payload===undefined?{}:{body:JSON.stringify(payload)})
    });
    const data=await r.json().catch(()=>null);
    if(!r.ok||!data||data.success===false) {
      if(r.status===404 && path==='/api/admin/chat/dashboard')throw Error('the new worker is not deployed yet. deploy the updated worker and refresh.');
      if(r.status===423)throw Error('chat is locked. unlock it using the existing chat lock control first.');
      throw Error(data?.error || 'request failed ('+r.status+')');
    }
    return data;
  }
  function empty(container, message){container.replaceChildren(element('p',message,'muted'));}
  function row(container, title, detail, meta, buttons=[], active=false) {
    const box=element('article',undefined,'chat-admin-row'+(active?' is-active':''));
    box.append(element('strong',title));
    if(detail)box.append(element('p',detail));
    if(meta)box.append(element('small',meta,'muted'));
    if(buttons.length){const actions=element('div',undefined,'actions');actions.append(...buttons);box.append(actions);}
    container.append(box);
  }
  function ban(clientId, name) {
    if(!clientId)return;
    const reason=prompt('ban '+String(name||'this member')+'? enter a reason (optional).','');
    if(reason===null)return;
    if(!confirm('permanently ban '+String(name||'this member')+' from chat?'))return;
    mutate('/api/admin/chat/ban',{clientId,name,reason:reason.slice(0,250)},'member banned.');
  }
  function syncPartyAddMode(disabled) {
    const listMode=$('chatPartyListMode').checked;
    const single=$('chatPartyUrl'), list=$('chatPartyListInput');
    $('chatPartyUrlLabel').hidden=single.hidden=listMode;
    $('chatPartyListLabel').hidden=list.hidden=!listMode;
    single.required=!listMode;single.disabled=disabled||listMode;
    list.required=listMode;list.disabled=disabled||!listMode;
    $('chatPartyPlaylist').disabled=disabled;
    $('chatPartyListMode').disabled=disabled;
    const submit=$('chatPartyAdd').querySelector('button');
    submit.disabled=disabled;
    submit.textContent=listMode?'add list to queue':'add to queue';
  }
  function updateAvailability() {
    const unavailable=busy||!snapshot||snapshot.locked;
    panel.querySelectorAll('button:not(#chatAdminRefresh),input,textarea').forEach(e=>e.disabled=unavailable);
    $('chatAdminRefresh').disabled=busy;
    const noParty=unavailable||!party;
    $('chatPartyToggle').disabled=noParty;
    const disabled=noParty||!current().enabled;
    $('chatPartyClear').disabled=disabled||!party?.queue?.length;
    $('chatPartyPrev').disabled=disabled||!current().currentVideoId;
    $('chatPartyPlay').disabled=disabled||!current().currentVideoId;
    $('chatPartyNext').disabled=disabled||!current().currentVideoId;
    $('chatSeekSeconds').disabled=disabled||!current().currentVideoId;
    $('chatPartySeek').querySelector('button').disabled=disabled||!current().currentVideoId;
    syncPartyAddMode(disabled);
    $('chatTreeToggle').disabled=unavailable||!tree;
    $('chatAdminQueue').querySelectorAll('button').forEach(e=>e.disabled=disabled);
  }
  function render() {
    if(!snapshot)return;
    const members=snapshot.members||[],bans=snapshot.bans||[],recent=snapshot.recent||[];
    const memberList=$('chatAdminMembers'),banList=$('chatAdminBans'),messages=$('chatAdminMessages');
    $('chatMemberCount').textContent='('+members.length+')';$('chatBanCount').textContent='('+bans.length+')';
    $('chatAdminLock').textContent=snapshot.locked?'chat is locked. moderation changes require unlocking it with the existing chat lock control.':'chat is unlocked.';
    if(!motdEdited)$('chatMotdInput').value=snapshot.motd||'';
    memberList.replaceChildren();banList.replaceChildren();messages.replaceChildren();
    if(!members.length)empty(memberList,'nobody online.');
    for(const m of members)row(memberList,m.name||'anonymous',m.afk?'away':'online','',[btn('ban',()=>ban(m.clientId,m.name),true)]);
    if(!bans.length)empty(banList,'no banned members.');
    for(const b of bans) {
      const expired=b.expires_at && Date.parse(b.expires_at)<=Date.now();
      row(banList,b.name||'anonymous',b.reason||'no reason provided',
        [fmt(b.created_at),b.expires_at?(expired?'expired '+fmt(b.expires_at):'until '+fmt(b.expires_at)):'permanent'].filter(Boolean).join(' · '),
        [btn('unban',()=>{if(confirm('unban '+String(b.name||'this member')+'?'))mutate('/api/admin/chat/unban',{clientId:b.client_id},'ban removed.');})]);
    }
    if(!recent.length)empty(messages,'no messages.');
    for(const m of recent)row(messages,m.name||'anonymous',String(m.message||('['+(m.message_type||'message')+']')).slice(0,1000),fmt(m.created_at),[
      btn('delete',()=>{if(confirm('permanently delete this message?'))mutate('/api/admin/chat/delete',{id:m.id},'message deleted.');},true),
      ...(m.client_id?[btn('ban sender',()=>ban(m.client_id,m.name),true)]:[])
    ]);
    const st=current(), queue=party?.queue||[];
    $('chatPartyState').textContent=party?(st.enabled?(st.paused?'enabled · paused':'enabled'):'disabled'):'watch party unavailable.';
    $('chatPartyToggle').textContent=st.enabled?'end party':'enable party';
    const playing=queue[st.currentIndex];
    $('chatPartyCurrent').textContent=st.currentVideoId?'now playing: '+(playing?.videoId===st.currentVideoId?playing.title||st.currentVideoId:st.currentVideoId):'nothing playing.';
    $('chatPartyPlay').textContent=st.paused?'resume':'pause';
    $('chatPartyCount').textContent='('+queue.length+')';
    const list=$('chatAdminQueue');list.replaceChildren();
    if(!queue.length)empty(list,'the queue is empty.');
    for(const [i,item] of queue.entries())row(list,(i+1)+'. '+(item.title||item.videoId),[item.requestedByName?'requested by '+item.requestedByName:'',item.duration?time(item.duration):''].filter(Boolean).join(' · '),'',[
      btn('play',()=>mutate('/api/watchparty/play',{clientId,queueId:item.id},'playing selected video.')),
      btn('remove',()=>{if(confirm('remove this video from the shared queue?'))mutate('/api/watchparty/remove',{clientId,queueId:item.id},'video removed.');},true)
    ],Boolean(st.currentVideoId&&i===st.currentIndex));
    $('chatTreeState').textContent=tree?(tree.active?'a chat tree is currently active.':'no active chat tree.'):'chat tree unavailable.';
    $('chatTreeToggle').textContent=tree?.active?'finish tree':'start tree';
    updateAvailability();
  }
  async function load(id, credential) {
    const result=await Promise.allSettled([
      request('/api/admin/chat/dashboard',undefined,credential),
      request('/api/watchparty',undefined,credential),
      request('/api/chat/tree',undefined,credential)
    ]);
    if(id!==generation||credential!==password)return false;
    if(result[0].status!=='fulfilled')throw result[0].reason;
    snapshot=result[0].value;party=result[1].status==='fulfilled'?result[1].value:null;tree=result[2].status==='fulfilled'?result[2].value:null;
    render();return true;
  }
  async function refresh() {
    if(!password||busy)return;
    const credential=password,id=++generation;busy=true;updateAvailability();status.textContent='loading chat…';
    try{if(await load(id,credential))status.textContent='';}
    catch(e){if(id===generation){snapshot=null;party=null;tree=null;status.textContent=String(e.message||"").toLowerCase();}}
    finally{if(id===generation){busy=false;updateAvailability();}}
  }
  async function mutate(path, data, message, done) {
    if(!password||busy||!snapshot||snapshot.locked)return;
    const credential=password,id=++generation;busy=true;updateAvailability();status.textContent='saving…';
    try{
      await request(path,data,credential);
      if(id!==generation||credential!==password)return;
      if(done)done();
      try{if(await load(id,credential))status.textContent=message;}
      catch(e){if(id===generation){snapshot=null;status.textContent=message+' refresh failed: '+String(e.message||"").toLowerCase();}}
    }catch(e){if(id===generation)status.textContent=String(e.message||"").toLowerCase();}
    finally{if(id===generation){busy=false;updateAvailability();}}
  }
  function videoListUrl(value) {
    try {
      const url=new URL(value);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port)return null;
      const host=url.hostname.toLowerCase();
      let id='';
      if(host==='youtu.be')id=url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1]||'';
      else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)){
        if(url.pathname==='/watch')id=url.searchParams.get('v')||'';
        else id=url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/)?.[1]||'';
      }
      return /^[a-zA-Z0-9_-]{11}$/.test(id)?'https://www.youtube.com/watch?v='+id:null;
    }catch{return null;}
  }
  async function importVideoList() {
    if(!password||busy||!snapshot||snapshot.locked||!party||!current().enabled)return;
    const input=$('chatPartyListInput'), progress=$('chatPartyAddStatus');
    const entries=input.value.split(/\r?\n/).map((value,i)=>({value:value.trim(),line:i+1})).filter(entry=>entry.value);
    if(!entries.length){progress.textContent='paste at least one youtube video link.';return;}
    entries.forEach(entry=>entry.url=videoListUrl(entry.value));
    const invalid=entries.filter(entry=>!entry.url);
    if(invalid.length){
      progress.textContent='invalid video '+(invalid.length===1?'link on line ':'links on lines ')+invalid.map(entry=>entry.line).join(', ')+'. enter one youtube video link per line.';
      return;
    }
    const credential=password,id=++generation;
    busy=true;updateAvailability();status.textContent='';
    let added=0,error=null;
    const active=()=>id===generation&&credential===password;
    try{
      for(const entry of entries){
        if(!active())return;
        progress.textContent='adding video '+(added+1)+' of '+entries.length+'…';
        try{
          await request('/api/watchparty/add',{clientId,name:'dashboard',url:entry.url,addPlaylist:false},credential);
        }catch(e){
          if(!active())return;
          error=String(e.message||'request failed').toLowerCase();
          break;
        }
        if(!active())return;
        added++;
        input.value=entries.slice(added).map(item=>item.value).join('\n');
      }
      if(!active())return;
      const message=error
        ? 'added '+added+' of '+entries.length+' videos. stopped at video '+(added+1)+': '+error+'. remaining links kept; check the queue before retrying.'
        : 'added '+added+' '+(added===1?'video':'videos')+' to the watch party.';
      progress.textContent=message;
      try{await load(id,credential);}
      catch(e){if(active()){snapshot=null;progress.textContent=message+' refresh failed: '+String(e.message||'').toLowerCase();}}
    }finally{if(active()){busy=false;updateAvailability();}}
  }
  $('chatPartyListMode').addEventListener('change',()=>{
    if($('chatPartyListMode').checked)$('chatPartyPlaylist').checked=false;
    $('chatPartyAddStatus').textContent='';
    updateAvailability();
    if($('chatPartyListMode').checked&&!$('chatPartyListInput').disabled)$('chatPartyListInput').focus();
  });
  $('chatPartyPlaylist').addEventListener('change',()=>{
    if($('chatPartyPlaylist').checked)$('chatPartyListMode').checked=false;
    $('chatPartyAddStatus').textContent='';
    updateAvailability();
  });
  $('chatAdminRefresh').addEventListener('click',refresh);
  $('chatMotdInput').addEventListener('input',()=>{motdEdited=true;});
  $('chatMotdForm').addEventListener('submit',e=>{e.preventDefault();mutate('/api/admin/chat/motd',{message:$('chatMotdInput').value},'message of the day saved.',()=>{motdEdited=false;});});
  $('chatPartyToggle').addEventListener('click',()=>{const enabled=current().enabled;if(enabled&&!confirm('end the watch party and permanently clear the queue?'))return;mutate('/api/admin/watchparty/'+(enabled?'disable':'enable'),{},enabled?'watch party ended.':'watch party enabled.');});
  $('chatPartyClear').addEventListener('click',()=>{if(confirm('clear the shared watch party queue? the party stays enabled.'))mutate('/api/admin/watchparty/clear',{},'queue cleared.');});
  $('chatPartyPlay').addEventListener('click',()=>mutate('/api/watchparty/'+(current().paused?'play':'pause'),{clientId},current().paused?'playback resumed.':'playback paused.'));
  $('chatPartyPrev').addEventListener('click',()=>mutate('/api/watchparty/previous',{clientId},'previous video requested.'));
  $('chatPartyNext').addEventListener('click',()=>mutate('/api/watchparty/next',{clientId,expectedVideoId:current().currentVideoId,expectedIndex:current().currentIndex},'next video requested.'));
  $('chatPartySeek').addEventListener('submit',e=>{e.preventDefault();const currentTime=Number($('chatSeekSeconds').value);if(Number.isFinite(currentTime)&&currentTime>=0)mutate('/api/watchparty/seek',{clientId,currentTime},'playback position updated.');});
  $('chatPartyAdd').addEventListener('submit',e=>{
    e.preventDefault();
    if($('chatPartyListMode').checked){importVideoList();return;}
    $('chatPartyAddStatus').textContent='';
    mutate('/api/watchparty/add',{clientId,name:'dashboard',url:$('chatPartyUrl').value,addPlaylist:$('chatPartyPlaylist').checked},'added to watch party.',()=>{$('chatPartyUrl').value='';});
  });
  $('chatTreeToggle').addEventListener('click',()=>{if(tree?.active&&!confirm('finish the active chat tree?'))return;mutate('/api/admin/chat/tree/'+(tree?.active?'finish':'start'),{},'chat tree updated.');});
  $('chatAdminClear').addEventListener('click',()=>{if(!confirm('permanently delete all chat messages, uploaded images, reactions and archives?'))return;if((prompt('type clear chat to confirm this permanent deletion.')||'').trim().toLowerCase()!=='clear chat')return;mutate('/api/admin/chat/clear',{},'chat cleared.');});
  window.dashboardChat={refresh,reset(){generation++;busy=false;snapshot=party=tree=null;motdEdited=false;status.textContent='';for(const id of ['chatAdminMembers','chatAdminBans','chatAdminMessages','chatAdminQueue','chatAdminLock','chatPartyState','chatPartyCurrent','chatTreeState','chatMemberCount','chatBanCount','chatPartyCount'])$(id).replaceChildren(); $('chatMotdForm').reset();$('chatPartyAdd').reset();$('chatPartyAddStatus').textContent='';$('chatPartySeek').reset();updateAvailability();}};
  updateAvailability();
})();