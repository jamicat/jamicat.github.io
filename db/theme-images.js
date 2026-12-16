(() => {
  const definitions = {
    Pastel: ['pastel','chibi1.png','chibi2.png'],
    Halloween: ['halloween','halloween1.png','halloween2.png'],
    Default: ['animal crossing','acl.png','aclolly.png'],
    Stars: ['pixel cat','g1.gif','pbcat.gif'],
    Cat: ['starcat','haato1.png','haatowing.png'],
    Aero: ['sky','acl.png','aclolly.png'],
    Doodle: ['doodle','doodle-terminal.png?v=2','doodle-guestbook.png?v=2']
  };
  const slots = ['terminal','guestbook'];
  const container = document.getElementById('themeImageSettings');
  const selector = document.getElementById('themeImageTheme');
  const cards = document.getElementById('themeImageCards');
  const status = document.getElementById('themeImageStatus');
  let settings = null, generation = 0, busy = false;
  let previews = [];
  const root = `${API}/api/admin/site/theme-images`;
  const defaultMode = theme => theme === 'Stars' ? 'crisp-edges' : 'auto';
  const displayMode = mode => mode === 'crisp-edges' && !CSS.supports('image-rendering','crisp-edges') ? 'pixelated' : mode;
  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function label(text, input) {
    const node = element('label', text);
    node.append(input);
    return node;
  }
  function release() { previews.forEach(url => URL.revokeObjectURL(url)); previews = []; }
  function boxSize(theme, slot) {
    if (theme === 'Doodle') return slot === 'terminal' ? [130,176] : [110,176];
    if (slot === 'terminal') return theme === 'Halloween' ? [138,151] : [130,151];
    return theme === 'Halloween' ? [124,150] : [110,150];
  }
  function dimensions(image, theme, slot, rendering, resized) {
    const w = image.naturalWidth, h = image.naturalHeight;
    const [bw,bh] = boxSize(theme,slot);
    const recommended = Math.min(1, (bw*2)/w, bh*2/h, 2048/w, 2048/h);
    const scale = resized ? recommended : Math.min(1,2048/w,2048/h);
    return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),recommended];
  }
  function setBusy(value) {
    busy = value;
    selector.disabled = value || !settings;
    cards.querySelectorAll('fieldset').forEach(node => node.disabled = value);
  }
  async function action(theme,slot,verb,body,rendering) {
    if (busy || !password) return;
    const current = generation, credential = password;
    setBusy(true); status.textContent = verb === 'upload' ? 'uploading...' : verb === 'delete' ? 'deleting...' : 'saving...';
    try {
      const url = `${root}/${theme}/${slot}/${verb}${verb === 'upload' ? '?rendering='+encodeURIComponent(rendering) : ''}`;
      const res = await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${credential}`,...(verb==='upload'?{'Content-Type':'image/png'}:verb==='save'?{'Content-Type':'application/json'}:{})},body,cache:'no-store'});
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'request failed');
      if (current !== generation || password !== credential) return;
      settings[theme][slot] = data;
      render(slot);
      status.textContent = data.cleanupFailed ? 'saved; old image cleanup failed' : verb === 'delete' ? 'deleted' : 'saved';
    } catch (error) {
      if (current === generation && password === credential) status.textContent = error.message || 'request failed';
    } finally { if (current === generation && password === credential) setBusy(false); }
  }
  function render(onlySlot) {
    if (!onlySlot) { release(); cards.replaceChildren(); }
    if (!settings) return;
    const theme = selector.value;
    for (const [index,slot] of slots.entries()) {
      if (onlySlot && onlySlot !== slot) continue;
      const value = settings[theme][slot];
      const fieldset = element('fieldset',undefined,'theme-image-card');
      fieldset.dataset.slot=slot;
      fieldset.append(element('legend',slot));
      const pictures = element('div',undefined,'theme-image-previews');
      const fallback = element('img'); fallback.alt='default'; fallback.src='../'+definitions[theme][index+1];
      const preview = element('img'); preview.alt='preview';
      const defaultPreview = element('div'); defaultPreview.append(fallback,element('small','default'));
      const customPreview = element('div'); customPreview.append(preview,element('small','preview'));
      pictures.append(defaultPreview,customPreview); fieldset.append(pictures);
      const useDefault = element('input'); useDefault.type='checkbox'; useDefault.checked=value.useDefault; useDefault.disabled=!value.url;
      const rendering = element('div',undefined,'theme-image-rendering');
      for(const [mode,text] of [['auto','smooth'],['pixelated','pixelated'],['crisp-edges','crisp edges']]) {
        const radio=element('input');radio.type='radio';radio.name=`theme-rendering-${slot}`;radio.value=mode;radio.checked=mode===(value.rendering||defaultMode(theme));
        rendering.append(label(text,radio));
      }
      const getRendering=()=>rendering.querySelector('input:checked')?.value||defaultMode(theme);
      fieldset.append(label('use default image',useDefault),element('span','image rendering'),rendering);
      const file = element('input'); file.type='file'; file.accept='image/png,image/jpeg,image/webp'; file.hidden=true;
      const choose = element('button','choose file'); choose.type='button'; choose.addEventListener('click',()=>file.click());
      const filename=element('small','no file chosen');
      const fileRow=element('div',undefined,'theme-image-actions'); fileRow.append(choose,filename,file); fieldset.append(fileRow);
      const info=element('small',''); info.setAttribute('role','status'); fieldset.append(info);
      const resize=element('input'); resize.type='checkbox'; resize.checked=true; resize.disabled=true; fieldset.append(label('resize to recommended dimensions',resize));
      const canvas=document.createElement('canvas');
      let selected=null, fileGeneration=0, selectedSize=0;
      const upload=element('button','upload'); upload.type='button'; upload.disabled=true;
      const save=element('button','save'); save.type='button';
      const remove=element('button','delete'); remove.type='button'; remove.disabled=!value.url;
      const buttons=element('div',undefined,'theme-image-actions'); buttons.append(upload,save,remove); fieldset.append(buttons);
      const storedUrl=value.url ? `${API}${value.url}` : fallback.src;
      function displayStored(){preview.src=useDefault.checked?fallback.src:storedUrl;preview.style.imageRendering=displayMode(getRendering());fallback.style.imageRendering=displayMode(defaultMode(theme));}
      function updatePreview(){
        preview.style.imageRendering=displayMode(getRendering());
        if(!selected){displayStored();return;}
        const [width,height,recommended]=dimensions(selected,theme,slot,getRendering(),resize.checked);
        const [rw,rh]=dimensions(selected,theme,slot,getRendering(),true);
        canvas.width=width; canvas.height=height;
        const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=getRendering()==='auto';ctx.imageSmoothingQuality='high';ctx.drawImage(selected,0,0,width,height);
        const png=canvas.toDataURL('image/png');preview.src=png;
        const payload=png.slice(png.indexOf(',')+1), bytes=Math.floor(payload.length*3/4)-(payload.endsWith('==')?2:payload.endsWith('=')?1:0);
        info.textContent=`${selected.naturalWidth} × ${selected.naturalHeight} px · recommended ${rw} × ${rh} px · upload ${width} × ${height} px`+(recommended===1?' · no upscaling':'')+` · ${Math.ceil(selectedSize/1024)} kb → ${Math.ceil(bytes/1024)} kb`; 
      }
      file.addEventListener('change',async()=>{
        const chosen=file.files[0]; if(!chosen)return;
        const id=++fileGeneration;selected=null;upload.disabled=true;resize.disabled=true;filename.textContent=chosen.name;info.textContent='loading...';
        try {
          if(!['image/png','image/jpeg','image/webp'].includes(chosen.type)||chosen.size>20*1024*1024)throw new Error('choose a png, jpeg or webp under 20 mb');
          if(fieldset.dataset.objectUrl) URL.revokeObjectURL(fieldset.dataset.objectUrl);
          const objectUrl=URL.createObjectURL(chosen);previews.push(objectUrl);fieldset.dataset.objectUrl=objectUrl;
          const image=new Image();image.src=objectUrl;await image.decode();
          if(id!==fileGeneration || !fieldset.isConnected)return;
          if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw new Error('image dimensions too large');
          selected=image;selectedSize=chosen.size;resize.disabled=false;resize.checked=true;upload.disabled=false;updatePreview();
        }catch(error){if(id===fileGeneration&&fieldset.isConnected){info.textContent=error.message||'could not read image';displayStored();}}
      });
      rendering.addEventListener('change',updatePreview);resize.addEventListener('change',updatePreview);useDefault.addEventListener('change',()=>{if(!selected)displayStored();});
      upload.addEventListener('click',async()=>{
        if(!selected||busy)return;
        upload.disabled=true;
        try {
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
          if(!blob||blob.size>5*1024*1024)throw new Error('image exceeds 5 mb; enable resizing');
          if(!fieldset.isConnected)return;
          await action(theme,slot,'upload',blob,getRendering());
        }catch(error){status.textContent=error.message||'could not prepare image';}
        finally{if(fieldset.isConnected)upload.disabled=false;}
      });
      save.addEventListener('click',()=>action(theme,slot,'save',JSON.stringify({useDefault:useDefault.checked,rendering:getRendering()})));
      remove.addEventListener('click',()=>{if(confirm('delete custom image?'))action(theme,slot,'delete');});
      displayStored();
      const old = cards.querySelector(`[data-slot="${slot}"]`);
      if(old) { if(old.dataset.objectUrl) URL.revokeObjectURL(old.dataset.objectUrl); old.replaceWith(fieldset); } else cards.append(fieldset);
    }
  }
  selector.replaceChildren(...Object.entries(definitions).map(([key,value])=>new Option(value[0],key)));
  selector.addEventListener('change',()=>{status.textContent='';render();});
  window.refreshThemeImages=async()=>{
    if(!password)return;
    const id=++generation,credential=password;
    settings=null;release();cards.replaceChildren();setBusy(true);status.textContent='loading...';
    try{
      const res=await fetch(root,{headers:{Authorization:`Bearer ${credential}`},cache:'no-store'});
      if(!res.ok)throw new Error('could not load theme images');
      const data=await res.json();if(id!==generation||credential!==password)return;
      settings=data;
      // Do not expose unsupported image slots until the Worker has been updated.
      const previous=selector.value;
      selector.replaceChildren(...Object.entries(definitions).filter(([key])=>settings[key]).map(([key,value])=>new Option(value[0],key)));
      if(settings[previous])selector.value=previous;
      render();status.textContent='';
    }catch(error){if(id===generation&&credential===password)status.textContent=error.message||'could not load theme images';}
    finally{if(id===generation&&credential===password)setBusy(false);}
  };
  logout.addEventListener('click',()=>{generation++;settings=null;release();cards.replaceChildren();setBusy(false);status.textContent='';});
  if (!container.closest('[hidden]') && password) window.refreshThemeImages();
})();
