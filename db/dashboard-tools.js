(()=>{
const el=id=>document.getElementById(id);let generation=0;
const status=()=>el('guestbookStatus');
async function refresh(){
 const id=++generation,key=password;if(!key)return;
 status().textContent='loading…';
 try{
  const [pending,approved]=await Promise.all([fetch(API+'/api/pending?key='+encodeURIComponent(key),{cache:'no-store'}),fetch(API+'/api/list',{cache:'no-store'})]);
  if(!pending.ok||!approved.ok)throw Error('could not load guestbook');
  const [p,a]=await Promise.all([pending.json(),approved.json()]);if(id!==generation||password!==key)return;
  if(!Array.isArray(p)||!Array.isArray(a.comments))throw Error('unexpected guestbook response');
  render('guestPending',p,true,a.guestbook_images===true);render('guestApproved',a.comments,false,a.guestbook_images===true);
  el('pendingCount').textContent='('+p.length+')';el('approvedCount').textContent='('+a.comments.length+')';status().textContent='';
 }catch(e){if(id===generation)status().textContent=String(e.message||"").toLowerCase();}
}
function render(id,comments,pending,imagesEnabled){
 const container=el(id);container.replaceChildren();
 if(!comments.length)container.append(make('p',pending?'nothing awaiting approval':'no approved comments yet'));
 for(const comment of comments){
  const entry=make('article',undefined,'guest-entry'), actions=make('div',undefined,'actions');
  entry.append(window.JmeowComments.card(comment,{pendingKey:pending?password:null}));
  const button=(label,action,danger=false)=>{const b=make('button',label,danger?'danger-button':'');b.type='button';b.addEventListener('click',action);actions.append(b);return b;};
  const request=async (path,reply,replyAvatar,attachment)=>{const key=password,id=generation;if(!key)return;entry.querySelectorAll('button').forEach(b=>b.disabled=true);status().textContent='saving…';try{
    const data={reply,reply_avatar:replyAvatar};if(attachment)data.image_action=attachment.action();
    let options=reply===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'};
    const file=attachment?.getFile();if(file){const form=new FormData();Object.entries(data).forEach(([key,value])=>{if(value!==undefined)form.append(key,value)});form.append('image',file);options={method:'POST',body:form,cache:'no-store'};}
    const res=await fetch(API+'/api/'+path+'/'+encodeURIComponent(comment.id)+'?key='+encodeURIComponent(key),options);
    if(!res.ok)throw Error('guestbook action failed');if(id===generation&&key===password)await refresh();
   }catch(e){if(id===generation)status().textContent=String(e.message||"").toLowerCase();}finally{entry.querySelectorAll('button').forEach(b=>b.disabled=false);}};
  if(pending)button('approve',()=>request('approve'));
  else{
   if(comment.reply||comment.reply_image_key){button('delete reply',()=>{if(confirm('delete this reply?'))request('reply','');},true);}
   const form=make('div',undefined,'reply-form'),input=make('textarea');input.value=comment.reply||'';input.placeholder='write a reply…';input.setAttribute('aria-label','reply');form.hidden=true;
   const editor=window.JmeowComments.adminReplyEditor(input,comment.reply_avatar);input.maxLength=500;
   const attachment=imagesEnabled?window.JmeowComments.imageEditor(comment.reply_image_key):null;
   const send=make('button','save reply');send.type='button';send.addEventListener('click',()=>{if(input.value.trim()||attachment?.hasImage()||(comment.reply_image_key&&attachment))request('reply',input.value.trim(),editor.getAvatar(),attachment);});form.append(editor);if(attachment){form.append(attachment.root);const row=make('div',undefined,'site-guestbook-actions');row.append(attachment.controls,send);form.append(row);}else form.append(send);
   button(comment.reply||comment.reply_image_key?'edit reply':'reply',()=>{form.hidden=!form.hidden;if(!form.hidden)input.focus();});entry.append(form);
  }
  button('delete',()=>{if(confirm('delete this guestbook comment?'))request(pending?'deletePending':'delete');},true);entry.append(actions);container.append(entry);
 }
}
window.dashboardGuestbook={refresh,reset(){generation++;for(const id of ['guestPending','guestApproved','pendingCount','approvedCount','guestbookStatus'])el(id).replaceChildren();}};
})();
(()=>{

let playlist = []; let loaded=false, generation=0;

function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function extractYouTubeVideoId(value) {
  const input = String(value ?? "").trim();

  if (!input) return "";

  if (/^[A-Za-z0-9_-]{11}$/.test(input)) {
    return input;
  }

  let candidate = input;

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let url;

  try {
    url = new URL(candidate);
  } catch {
    return input;
  }

  const host = url.hostname
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/^m\./, "")
    .replace(/^music\./, "");

  let videoId = "";

  if (host === "youtu.be") {
    videoId = url.pathname
      .split("/")
      .filter(Boolean)[0] || "";
  } else if (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube-nocookie.com")
  ) {
    videoId =
      url.searchParams.get("v") ||
      url.searchParams.get("vi") ||
      "";

    if (!videoId) {
      const parts = url.pathname
        .split("/")
        .filter(Boolean);

      if (
        ["shorts", "embed", "live", "v"].includes(parts[0]) &&
        parts[1]
      ) {
        videoId = parts[1];
      }
    }

    if (!videoId) {
      const nested =
        url.searchParams.get("u") ||
        url.searchParams.get("q") ||
        url.searchParams.get("url");

      if (nested) {
        const decoded = (() => {
          try {
            return decodeURIComponent(nested);
          } catch {
            return nested;
          }
        })();

        const nestedValue =
          decoded.startsWith("/")
            ? `https://youtube.com${decoded}`
            : decoded;

        const nestedId =
          extractYouTubeVideoId(nestedValue);

        if (/^[A-Za-z0-9_-]{11}$/.test(nestedId)) {
          videoId = nestedId;
        }
      }
    }
  }

  videoId = String(videoId)
    .split(/[?&#/]/)[0]
    .trim();

  return /^[A-Za-z0-9_-]{11}$/.test(videoId)
    ? videoId
    : input;
}

function updateVideoId(i, input) {
  playlist[i].videoId = input.value;
  renderQuickOrder();
}

function updateYouTubeThumbnailSource(i, input) {
  playlist[i].youtubeThumbnailSource =
    input.value;
}

async function fetchMeta(videoId) {
  if (!videoId) return null;

  const res = await fetch(`${API}/api/youtube/meta?id=${videoId}`);

  if (!res.ok) return null;

  return await res.json();
}

async function load() {
  const id=++generation, credential=password; if(!credential)return;
  const res = await fetch(`${API}/api/playlist`);
  if(!res.ok)throw new Error("could not load playlist");
  const result = await res.json();
  if(id!==generation||password!==credential)return;
  loaded=true;

  playlist = Array.isArray(result)
    ? result.map(song => ({
        ...song,
        customThumbnailEnabled:
          song?.customThumbnailEnabled === true,
        customThumbnailUrl:
          typeof song?.customThumbnailUrl === "string"
            ? song.customThumbnailUrl
            : "",
        youtubeThumbnailEnabled:
          song?.youtubeThumbnailEnabled === true,
        youtubeThumbnailSource:
          typeof song?.youtubeThumbnailSource === "string"
            ? song.youtubeThumbnailSource
            : "",
        jamiePick: song?.jamiePick === true
      }))
    : [];

  render();
}

async function autoFill(i) {
  const song=playlist[i]; if(!song)return;
  const videoId=extractYouTubeVideoId(song.videoId);

  const meta = await fetchMeta(videoId);

  if (!meta || !playlist.includes(song)) return;
  song.title = meta.title;
  song.channelAvatar = meta.avatar;
  song.channelUrl = meta.channelUrl;

  render();
}

async function autoFillAll() {
  const button = document.getElementById("autoFillAllButton");
  const status = document.getElementById("autoFillAllStatus");
  if (button.disabled) return;
  const id=generation;
  const eligible = playlist.map((song, index) => ({ song, index, id: extractYouTubeVideoId(song.videoId) }))
    .filter(item => /^[A-Za-z0-9_-]{11}$/.test(item.id));
  if (!eligible.length) {
    status.textContent = "no valid video ids to fill ♡";
    return;
  }
  button.disabled = true;
  let next = 0;
  let done = 0;
  let filled = 0;
  const worker = async () => {
    while (id===generation && next < eligible.length) {
      const item = eligible[next++];
      try {
        const meta = await fetchMeta(item.id);
        if (meta && id===generation) {
          item.song.title = meta.title || item.song.title;
          item.song.channelAvatar = meta.avatar || item.song.channelAvatar;
          item.song.channelUrl = meta.channelUrl || item.song.channelUrl;
          filled++;
        }
      } catch {}
      done++;
      status.textContent = `filling little details… ${done}/${eligible.length} ♡`;
    }
  };
  status.textContent = `filling little details… 0/${eligible.length} ♡`;
  try {
    await Promise.all(Array.from({ length: Math.min(3, eligible.length) }, () => worker()));
    if(id!==generation)return;
    render();
    status.textContent = `done! ${filled}/${eligible.length} songs filled ♡ press save to publish`;
  } finally {
    button.disabled = false;
  }
}

function moveSongToPosition(i, input) {
  const position = Number(input.value);
  if (!Number.isInteger(position) || position < 1 || position > playlist.length) {
    input.value = String(i + 1);
    return;
  }
  if (position === i + 1) return;
  const [song] = playlist.splice(i, 1);
  playlist.splice(position - 1, 0, song);
  render();
}

function moveSongToTop(i) {
  if (i <= 0) return;
  const [song] = playlist.splice(i, 1);
  playlist.unshift(song);
  render();
}

function moveSong(i, direction) {
  const nextIndex = i + direction;

  if (
    nextIndex < 0 ||
    nextIndex >= playlist.length
  ) {
    return;
  }

  const [song] = playlist.splice(i, 1);
  playlist.splice(nextIndex, 0, song);

  render();
}

function setCustomThumbnailEnabled(i, checkbox) {
  playlist[i].customThumbnailEnabled =
    checkbox.checked;

  if (checkbox.checked) {
    playlist[i].youtubeThumbnailEnabled = false;
  }

  render();
}

function setYouTubeThumbnailEnabled(i, checkbox) {
  playlist[i].youtubeThumbnailEnabled =
    checkbox.checked;

  if (checkbox.checked) {
    playlist[i].customThumbnailEnabled = false;
  }

  render();
}

function render() {
  const el = document.getElementById("list");
  el.innerHTML = "";

  playlist.forEach((song, i) => {
    const div = document.createElement("div");
    div.className = "card";
    div.classList.toggle("is-jamie-pick", song.jamiePick === true);

    const customThumbnailEnabled =
      song.customThumbnailEnabled === true;

    const youtubeThumbnailEnabled =
      song.youtubeThumbnailEnabled === true;

    div.innerHTML = `
      <div class="card-head">
        <span class="song-number">#${i + 1}</span>

        <div class="order-controls">
          <button
            class="order-button"
            type="button"
            onclick="dashboardPlaylist.moveSong(${i}, -1)"
            ${i === 0 ? "disabled" : ""}
            aria-label="move song up"
            title="move up"
          >↑</button>

          <button
            class="order-button"
            type="button"
            onclick="dashboardPlaylist.moveSong(${i}, 1)"
            ${i === playlist.length - 1 ? "disabled" : ""}
            aria-label="move song down"
            title="move down"
          >↓</button>
          <button
            class="order-button order-top"
            type="button"
            onclick="dashboardPlaylist.moveSongToTop(${i})"
            ${i === 0 ? "disabled" : ""}
            aria-label="move song to top"
            title="move to top"
          >⇧ top</button>
          <label class="order-jump" title="move to playlist position">
            #<input type="number" min="1" max="${playlist.length}" step="1" value="${i + 1}"
              aria-label="move song to position" onchange="dashboardPlaylist.moveSongToPosition(${i}, this)" onkeydown="if(event.key==='Enter')this.blur()">
          </label>
        </div>
      </div>

      <label class="pick-row" title="shown to everyone, separate from their personal favourites">
        <input type="checkbox" ${song.jamiePick === true ? "checked" : ""} onchange="dashboardPlaylist.setJamiePick(${i}, this.checked)">
        ✧♥ jamie's pick
      </label>

      <input
        value="${escapeAttribute(song.videoId)}"
        oninput="dashboardPlaylist.updateVideoId(${i}, this)"
        placeholder="youtube url or video id"
      >

      <button
        type="button"
        onclick="dashboardPlaylist.autoFill(${i})"
      >auto-fill</button>

      <input
        value="${escapeAttribute(song.title)}"
        oninput="dashboardPlaylist.editSong(${i}, 'title', this.value)"
        placeholder="title"
      >

      <input
        value="${escapeAttribute(song.channelAvatar)}"
        oninput="dashboardPlaylist.editSong(${i}, 'channelAvatar', this.value)"
        placeholder="avatar"
      >

      <input
        value="${escapeAttribute(song.channelUrl)}"
        oninput="dashboardPlaylist.editSong(${i}, 'channelUrl', this.value)"
        placeholder="channel url"
      >

      <div class="thumbnail-row">
        <label class="thumbnail-toggle">
          <input
            type="checkbox"
            ${customThumbnailEnabled ? "checked" : ""}
            onchange="dashboardPlaylist.setCustomThumbnailEnabled(${i}, this)"
          >
          use custom image url
        </label>

        <label class="thumbnail-toggle">
          <input
            type="checkbox"
            ${youtubeThumbnailEnabled ? "checked" : ""}
            onchange="dashboardPlaylist.setYouTubeThumbnailEnabled(${i}, this)"
          >
          use another youtube video's thumbnail
        </label>
      </div>

      <input
        class="custom-thumbnail-input"
        type="url"
        value="${escapeAttribute(song.customThumbnailUrl)}"
        oninput="dashboardPlaylist.editSong(${i}, 'customThumbnailUrl', this.value)"
        placeholder="custom thumbnail image url"
        ${customThumbnailEnabled ? "" : "disabled"}
      >

      <input
        class="youtube-thumbnail-input"
        type="text"
        value="${escapeAttribute(song.youtubeThumbnailSource)}"
        oninput="dashboardPlaylist.updateYouTubeThumbnailSource(${i}, this)"
        placeholder="youtube video url (or video id) to borrow thumbnail from"
        ${youtubeThumbnailEnabled ? "" : "disabled"}
      >
      
      <button
        type="button"
        onclick="dashboardPlaylist.remove(${i})"
      >remove</button>
    `;

    el.appendChild(div);
  });
  renderQuickOrder();
}

let draggedOrderIndex = null;

function orderSongLabel(song) {
  return String(song.title || song.videoId || "untitled tune").trim() || "untitled tune";
}

function clearOrderDropMarkers() {
  document.querySelectorAll("#quickOrderList .quick-order-song").forEach(row => {
    row.classList.remove("drop-before", "drop-after");
  });
}

function renderQuickOrder() {
  const el = document.getElementById("quickOrderList");
  if (!el) return;
  el.replaceChildren();
  if (!playlist.length) {
    const empty = document.createElement("span");
    empty.className = "quick-order-empty";
    empty.textContent = "no little tunes yet ♡";
    el.appendChild(empty);
    return;
  }
  playlist.forEach((song, index) => {
    const row = document.createElement("div");
    row.className = "quick-order-song";
    row.draggable = true;
    row.dataset.index = String(index);
    row.title = orderSongLabel(song);
    row.setAttribute("aria-label", `drag song ${index + 1}: ${orderSongLabel(song)}`);
    const handle = document.createElement("span");
    handle.className = "quick-order-handle";
    handle.textContent = "⠿";
    handle.setAttribute("aria-hidden", "true");
    const number = document.createElement("span");
    number.className = "quick-order-number";
    number.textContent = `${index + 1}.`;
    const title = document.createElement("span");
    title.className = "quick-order-title";
    title.textContent = orderSongLabel(song);
    row.append(handle, number, title);
    if (song.jamiePick === true) {
      const pick = document.createElement("span");
      pick.className = "quick-order-pick";
      pick.textContent = "✧♥";
      pick.title = "jamie's pick";
      row.appendChild(pick);
    }
    row.addEventListener("dragstart", event => {
      draggedOrderIndex = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
      requestAnimationFrame(() => row.classList.add("dragging"));
    });
    row.addEventListener("dragover", event => {
      if (draggedOrderIndex === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      clearOrderDropMarkers();
      row.classList.add(event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2 ? "drop-before" : "drop-after");
    });
    row.addEventListener("drop", event => {
      event.preventDefault();
      if (draggedOrderIndex === null) return;
      const source = draggedOrderIndex;
      const target = index;
      const after = event.clientY >= row.getBoundingClientRect().top + row.offsetHeight / 2;
      draggedOrderIndex = null;
      clearOrderDropMarkers();
      const insertionIndex = target + (after ? 1 : 0) - (source < target + (after ? 1 : 0) ? 1 : 0);
      if (source === insertionIndex) return;
      const [song] = playlist.splice(source, 1);
      playlist.splice(insertionIndex, 0, song);
      render();
      document.getElementById("quickOrderStatus").textContent = "new order ready ♡ press save order to publish";
    });
    row.addEventListener("dragend", () => {
      draggedOrderIndex = null;
      clearOrderDropMarkers();
      row.classList.remove("dragging");
    });
    el.appendChild(row);
  });
}

async function saveQuickOrder() {
  const button = document.getElementById("quickOrderSave");
  const status = document.getElementById("quickOrderStatus");
  const credential=password,id=generation;if(!credential)return;
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = "saving the new order… ♡";
  try {
    const res = await fetch(`${API}/api/playlist`, { cache: "no-store" });
    if (!res.ok) throw new Error(`couldn't load published songs (${res.status})`);
    const published = await res.json();
    if(!password || credential!==password || id!==generation)return;
    if (!Array.isArray(published)) throw new Error("couldn't read the published playlist");
    const identity = song => extractYouTubeVideoId(song.videoId);
    const counts = new Map();
    const localIds = playlist.map(identity);
    for (const id of localIds) counts.set(id, (counts.get(id) || 0) + 1);
    for (const song of published) {
      const id = identity(song);
      if (!counts.get(id)) throw new Error("songs were added, removed or changed. save all changes first, then save order ♡");
      counts.set(id, counts.get(id) - 1);
    }
    if (published.length !== playlist.length || [...counts.values()].some(n => n !== 0)) {
      throw new Error("songs were added, removed or changed. save all changes first, then save order ♡");
    }
    const groups = new Map();
    for (const song of published) {
      const id = identity(song);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(song);
    }
    const orderedPublished = localIds.map(id => groups.get(id).shift());
    const saveRes = await fetch(`${API}/api/playlist/update?key=${encodeURIComponent(password)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderedPublished)
    });
    if (!saveRes.ok) throw new Error(`couldn't save order (${saveRes.status})`);
    status.textContent = "order saved! your other edits weren't published";
  } catch (error) {
    status.textContent = String(error.message||"").toLowerCase() || "couldn't save the order";
  } finally {
    button.disabled = false;
  }
}

function addSong() {
  playlist.push({
    videoId: "",
    title: "",
    channelAvatar: "",
    channelUrl: "",
    customThumbnailEnabled: false,
    customThumbnailUrl: "",
    youtubeThumbnailEnabled: false,
    youtubeThumbnailSource: "",
    jamiePick: false
  });

  render();
}

function remove(i) {
  playlist.splice(i, 1);
  render();
}

function setJamiePick(i, checked) {
  if (!playlist[i]) return;
  playlist[i].jamiePick = checked;
  document.querySelectorAll("#list .card")[i]?.classList.toggle("is-jamie-pick", checked);
  renderQuickOrder();
}

function createImportedSong(value) {
  if (typeof value === "string") value = { videoId: value };
  if (!value || typeof value !== "object") return null;
  const videoId = extractYouTubeVideoId(value.videoId || value.url || "");
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  return {
    videoId,
    title: typeof value.title === "string" ? value.title.slice(0, 250) : "",
    channelAvatar: typeof value.channelAvatar === "string" ? value.channelAvatar : "",
    channelUrl: typeof value.channelUrl === "string" ? value.channelUrl : "",
    customThumbnailEnabled: value.customThumbnailEnabled === true,
    customThumbnailUrl: typeof value.customThumbnailUrl === "string" ? value.customThumbnailUrl : "",
    youtubeThumbnailEnabled: value.youtubeThumbnailEnabled === true,
    youtubeThumbnailSource: typeof value.youtubeThumbnailSource === "string" ? value.youtubeThumbnailSource : "",
    jamiePick: value.jamiePick === true
  };
}

function appendImportedSongs(items) {
  const existing = new Set(playlist.map(song => extractYouTubeVideoId(song.videoId)));
  let added = 0;
  for (const item of items) {
    const song = createImportedSong(item);
    if (!song || existing.has(song.videoId)) continue;
    playlist.push(song);
    existing.add(song.videoId);
    added++;
  }
  render();
  document.getElementById("playlistImportStatus").textContent = `${added} song${added === 1 ? "" : "s"} added. press save to publish.`;
}

async function importFromInput() {
  const input = document.getElementById("playlistImportInput");
  const value = input.value.trim();
  if (!value) return;
  const status = document.getElementById("playlistImportStatus");
  const id=generation;
  let playlistUrl;
  try {
    const url = new URL(value);
    if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/i.test(url.hostname) && url.searchParams.has("list") && !/[\s,]/.test(value)) playlistUrl = value;
  } catch {}
  if (playlistUrl) {
    status.textContent = "fetching little tunes…";
    try {
      const res = await fetch(`${API}/api/playlist/import?key=${encodeURIComponent(password)}&url=${encodeURIComponent(playlistUrl)}`);
      if (!res.ok) throw new Error(res.status === 404 ? "the worker import endpoint is not deployed yet" : `import failed (${res.status})`);
      const data = await res.json();
      if(id!==generation)return;
      appendImportedSongs(Array.isArray(data) ? data : data.videos || []);
    } catch (error) {
      status.textContent = String(error.message||"").toLowerCase();
    }
    return;
  }
  const items = value.split(/[\s,]+/).filter(Boolean);
  appendImportedSongs(items);
}

async function importFromFile(input) {
  const id=generation;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const items = Array.isArray(data) ? data : data.playlist;
    if (!Array.isArray(items)) throw new Error("please choose a playlist json array");
    if(id===generation)appendImportedSongs(items);
  } catch (error) {
    document.getElementById("playlistImportStatus").textContent = String(error.message||"").toLowerCase();
  }
  input.value = "";
}

function exportPlaylist() {
  const blob = new Blob([JSON.stringify(playlist, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "jmeow-playlist-backup.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function deleteAllSongs() {
  if (!playlist.length) return;
  if (!confirm(`remove all ${playlist.length} songs from the editor? this isn't published until you press save.`)) return;
  playlist = [];
  render();
  document.getElementById("playlistImportStatus").textContent = "all songs removed from editor. press save to publish or reload to undo.";
}

async function save() {
  if(!password)return;
  const payload = playlist.map(song => ({
    ...song,
    videoId:
      extractYouTubeVideoId(song.videoId),
    youtubeThumbnailSource:
      extractYouTubeVideoId(
        song.youtubeThumbnailSource
      )
  }));

  const res = await fetch(`${API}/api/playlist/update?key=${encodeURIComponent(password)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (res.status === 403) {
    alert("not authorized to save playlist"); return;
  }

  if (!res.ok) {
    alert(`save failed (${res.status})`);
    return;
  }

  alert("saved!");
}



function editSong(i,field,value){if(playlist[i]){playlist[i][field]=value;if(field==="title")renderQuickOrder();}}
async function refresh(){if(loaded && !confirm("reload the published playlist and discard any unsaved changes?"))return;const status=document.getElementById("playlistStatus");status.textContent="loading…";try{await load();status.textContent="";}catch(e){status.textContent=String(e.message||"").toLowerCase();}}
function reset(){generation++;loaded=false;playlist=[];render();for(const id of ["playlistStatus","playlistImportStatus","autoFillAllStatus","quickOrderStatus"])document.getElementById(id).textContent="";document.getElementById("playlistImportInput").value="";}
window.dashboardPlaylist={moveSong,moveSongToTop,moveSongToPosition,setJamiePick,updateVideoId,autoFill,setCustomThumbnailEnabled,setYouTubeThumbnailEnabled,updateYouTubeThumbnailSource,remove,addSong,save,autoFillAll,exportPlaylist,deleteAllSongs,importFromInput,importFromFile,saveQuickOrder,editSong,refresh,reset,open(){if(!loaded)refresh();}};
})();
(()=>{
const el=id=>document.getElementById(id);
let key='',letters=[],index=-1,generation=0,attempted=false;
const auth=(path,options={},credential=key)=>fetch(API+path,{...options,headers:{...options.headers,Authorization:'Bearer '+credential},cache:'no-store'});
const setStatus=message=>el('mailboxLoginStatus').textContent=message;
function safeContent(html){
 const template=document.createElement('template');template.innerHTML=String(html||'');const root=template.content,fragment=document.createDocumentFragment();
 const allowed=new Set(['BR','DIV','P','SPAN','B','STRONG','I','EM','U','S','STRIKE','SUB','SUP','FONT']);
 function copy(node,target){
  if(node.nodeType===3){target.append(document.createTextNode(node.textContent));return;}
  if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE'].includes(node.tagName))return;
  if(node.tagName==='IMG'){const alt=node.getAttribute('alt');if(alt)target.append(document.createTextNode(alt));return;}
  const dest=allowed.has(node.tagName)?document.createElement(node.tagName.toLowerCase()):target;
  if(dest!==target){
   for(const prop of ['font-weight','font-style','text-decoration','color','text-align']){const value=node.style.getPropertyValue(prop);if(value&& !/url\s*\(|var\s*\(/i.test(value)&&CSS.supports(prop,value))dest.style.setProperty(prop,value);}
   if(node.tagName==='FONT'&&CSS.supports('color',node.getAttribute('color')||''))dest.style.color=node.getAttribute('color');
   target.append(dest);
  }
  for(const child of node.childNodes)copy(child,dest);
 }
 for(const node of root.childNodes)copy(node,fragment);return fragment;
}
const plain=html=>safeContent(html).textContent.replace(/\s+/g,' ').trim();
const date=value=>{const d=new Date(value);return isNaN(d.getTime())?'':new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(d).toLowerCase();};
function render(){
 el('mailboxUnread').textContent=letters.filter(l=>!l.read_at).length+' unread';
 const list=el('mailboxList');list.replaceChildren();
 letters.forEach((letter,i)=>{const b=make('button',undefined,'mailbox-list-item');b.type='button';b.classList.toggle('is-unread',!letter.read_at);b.classList.toggle('is-selected',i===index);b.setAttribute('aria-pressed',String(i===index));b.append(make('strong',plain(letter.signature_html)||'anonymous'),make('span',plain(letter.message_html)||'letter','mailbox-list-preview'),make('small',date(letter.created_at)));b.addEventListener('click',()=>select(i));list.append(b);});
 const letter=letters[index];el('mailboxEmpty').hidden=!!letter;el('mailboxLetter').hidden=!letter;
 if(!letter){el('mailboxPaperImage').removeAttribute('src');el('mailboxMessage').replaceChildren();el('mailboxSignature').replaceChildren();return;}
 const paper=el('mailboxPaper'),template=Math.max(1,Math.min(18,Math.trunc(Number(letter.template_number)||1)));
 paper.dataset.letterFont=letter.font||'nintendoh';paper.dataset.letterSize=letter.size||'medium';
 paper.style.setProperty('--letter-text-colour',CSS.supports('color',letter.colour||'')?letter.colour:'#333238');
 el('mailboxPaperImage').src='/tmplates/Letter'+String(template).padStart(2,'0')+'.png';
 for(const [block,prefix] of [['mailboxMessageBlock','message'],['mailboxSignatureBlock','signature']]){el(block).style.left=(Number(letter[prefix+'_x'])||0)+'%';el(block).style.top=(Number(letter[prefix+'_y'])||0)+'%';}
 el('mailboxMessage').replaceChildren(safeContent(letter.message_html));el('mailboxSignature').replaceChildren(safeContent(letter.signature_html));
 el('mailboxDate').textContent=date(letter.created_at);el('mailboxNumber').textContent=(index+1)+' / '+letters.length;el('mailboxPrevious').disabled=index>=letters.length-1;el('mailboxNext').disabled=index<=0;
}
async function select(i){if(i<0||i>=letters.length)return;index=i;render();const letter=letters[i],id=generation;if(letter.read_at)return;
 try{const r=await auth('/api/admin/letters/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:letter.id})});if(r.ok){const data=await r.json();if(id===generation){letter.read_at=data.readAt||new Date().toISOString();render();}}}catch{}
}
async function load(id=generation){
 const r=await auth('/api/admin/letters?limit=100');if(!r.ok)throw Error('could not load letters');
 const data=await r.json();if(id!==generation)return false;
 const previous=letters[index]?.id;letters=Array.isArray(data.letters)?data.letters:[];index=letters.length?Math.max(0,letters.findIndex(l=>l.id===previous)):-1;render();return true;
}
function reset(){generation++;key='';letters=[];index=-1;attempted=false;el('mailboxInbox').hidden=true;el('mailboxLogin').hidden=false;el('mailboxLoginButton').disabled=false;setStatus('opening mailbox…');el('mailboxActionStatus').textContent='';render();}
async function unlock(credential,automatic=false){
 if(!password||!credential)return;const id=++generation;attempted=true;el('mailboxLoginButton').disabled=true;setStatus('opening…');
 try{const r=await auth('/api/admin/letters/login',{method:'POST'},credential);if(id!==generation)return;
  if(!r.ok)throw Error('the mailbox could not authenticate with the dashboard credential. if the updated worker is not deployed yet, deploy it and retry.');
  key=credential;if(!await load(id))return;setStatus('');el('mailboxLogin').hidden=true;el('mailboxInbox').hidden=false;
 }catch(e){if(id===generation){key='';setStatus(String(e.message||"").toLowerCase()||'could not open mailbox');}}finally{if(id===generation)el('mailboxLoginButton').disabled=false;}
}
el('mailboxLoginButton').addEventListener('click',()=>unlock(password,true));
el('mailboxRefresh').addEventListener('click',async()=>{const status=el('mailboxActionStatus'),id=generation;status.textContent='loading…';try{await load(id);if(id===generation)status.textContent='';}catch(e){if(id===generation)status.textContent=String(e.message||"").toLowerCase();}});
el('mailboxPrevious').addEventListener('click',()=>select(index+1));el('mailboxNext').addEventListener('click',()=>select(index-1));
el('mailboxDelete').addEventListener('click',async()=>{const letter=letters[index],id=generation,status=el('mailboxActionStatus');if(!letter||!confirm('delete this letter?'))return;el('mailboxDelete').disabled=true;try{const r=await auth('/api/admin/letters/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:letter.id})});if(!r.ok)throw Error('could not delete letter');if(id===generation){await load(id);status.textContent='letter deleted';}}catch(e){if(id===generation)status.textContent=String(e.message||"").toLowerCase();}finally{el('mailboxDelete').disabled=false;}});
window.dashboardMailbox={reset,open(){if(!attempted && password)unlock(password,true);}};
})();
