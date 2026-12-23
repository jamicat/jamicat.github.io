(() => {
  'use strict';
  const API='https://api.jmeow.co.uk';
  const fonts={fredoka:'fredoka',retro:'nintendoh (retro)',serif:'storybook',fink:'fink',dynapuff:'dynapuff',nunito:'nunito',sans:'sans'};
  const fontFaces={fredoka:'Fredoka',retro:'nintendoh',serif:'spirits',fink:'Fink',dynapuff:'DynaPuff',nunito:'nunito',sans:'Arial'};
  const fontKey=value=>Object.keys(fontFaces).find(k=>fontFaces[k].toLowerCase()===String(value||'').split(',')[0].replace(/["']/g,'').trim().toLowerCase());
  const validWidth=n=>Number.isInteger(n)&&n>=1&&n<=100;
  const alignment=value=>{const a=String(value||'').toLowerCase().replace(/^-webkit-/,'');return ['left','center','right'].includes(a)?a:a==='start'?'left':a==='end'?'right':null;};
  function imageWidth(node,width){if(validWidth(width)){node.dataset.blogWidth=String(width);node.style.setProperty('--blog-image-width',width+'%');}else{delete node.dataset.blogWidth;node.style.removeProperty('--blog-image-width');}}
  function imageAlign(node,value){const a=alignment(value);if(a)node.dataset.blogAlign=a;else delete node.dataset.blogAlign;}
  const videoSizes=[360,480,640,800];
  const videoId=/^[A-Za-z0-9_-]{11}$/;
  function youtubeId(value){
    const raw=String(value||'').trim();if(videoId.test(raw))return raw;
    try{
      const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;
      const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);let id=null;
      if(host==='youtu.be')id=parts[0];
      else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)){
        if(parts[0]==='watch')id=u.searchParams.get('v');
        else if(['shorts','embed','live','v'].includes(parts[0]))id=parts[1];
      }
      return videoId.test(id||'')?id:null;
    }catch{return null;}
  }
  function videoSize(node,size){const n=videoSizes.includes(size)?size:480;node.dataset.blogVideoSize=String(n);node.style.setProperty('--blog-video-width',n+'px');}
  function createVideo(data,editor=false){
    if(!videoId.test(data.id||''))return document.createTextNode('');
    const figure=el('figure',undefined,'blog-video');figure.dataset.blogVideo=data.id;videoSize(figure,data.size);imageAlign(figure,data.align||'center');
    const frame=el('div',undefined,'blog-video-frame');figure.append(frame);
    if(editor){
      figure.contentEditable='false';figure.setAttribute('tabindex','0');figure.setAttribute('aria-label','YouTube video; select to resize');
      const img=el('img');img.alt='YouTube video thumbnail';img.src='https://i.ytimg.com/vi/'+data.id+'/hqdefault.jpg';img.referrerPolicy='no-referrer';img.loading='lazy';frame.append(img,el('span','▶ youtube','blog-video-badge'));
    }else{
      const iframe=el('iframe');iframe.title='YouTube video';iframe.loading='lazy';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.src='https://www.youtube-nocookie.com/embed/'+data.id;iframe.allow='encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;frame.append(iframe);
      const a=el('a','watch on youtube','blog-video-link');a.href='https://www.youtube.com/watch?v='+data.id;a.target='_blank';a.rel='noopener noreferrer';figure.append(a);
    }
    return figure;
  }
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const allowed=new Set(['p','div','br','strong','b','em','i','u','a','img','span']);
  function safeLink(value){try{const u=new URL(value);return ['https:','http:','mailto:'].includes(u.protocol)?u.href:null;}catch{return null;}}
  function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function imageUrl(post,id,admin=false){return uuid.test(post)&&uuid.test(id)?API+'/api/'+(admin?'admin/':'')+'blog/image/'+post+'/'+id:'';}
  function date(value){const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23',timeZone:'Europe/London'}).format(d):'';}
  function style(node,font,size){node.dataset.blogFont=Object.hasOwn(fonts,font)?font:'fredoka';node.style.setProperty('--blog-size',Math.max(12,Math.min(28,Number(size)||16))+'px');}
  function render(container,nodes,resolve,editor=false){
    function make(x,depth){
      if(typeof x==='string'){if(window.JmeowComments){const f=document.createDocumentFragment();return window.JmeowComments.richText(f,x);}return document.createTextNode(x);}
      if(x?.tag==='youtube')return createVideo(x,editor);
      if(!x||depth>20||!allowed.has(x.tag))return document.createTextNode('');
      const n=el(x.tag);
      if(x.tag==='img'){
        if(!uuid.test(x.id||''))return document.createTextNode('');
        n.dataset.blogImage=x.id;imageWidth(n,x.width);imageAlign(n,x.align);n.alt=typeof x.alt==='string'?x.alt:'';n.loading=editor?'eager':'lazy';n.decoding='async';
        if(editor)n.contentEditable='false';
        Promise.resolve(resolve(x.id)).then(url=>{if(url)n.src=url;}).catch(()=>{n.alt+=' (image unavailable)';});
      }else{
        if(['p','div'].includes(x.tag)&&alignment(x.align))n.style.textAlign=alignment(x.align);
        if(x.tag==='span'&&Object.hasOwn(fonts,x.font))n.dataset.blogFont=x.font;
        if(x.tag==='a'){const href=safeLink(x.href);if(href)n.href=href;n.rel='noopener noreferrer';n.target='_blank';}
        if(Array.isArray(x.children))for(const child of x.children)n.append(make(child,depth+1));
      }
      return n;
    }
    container.replaceChildren(...(Array.isArray(nodes)?nodes:[]).map(x=>make(x,0)));
  }
  function serialize(editor){
    function convert(n){
      if(n.nodeType===Node.TEXT_NODE)return [n.textContent];
      if(n.nodeType!==Node.ELEMENT_NODE)return [];
      const tag=n.tagName.toLowerCase();
      if(n.dataset.blogVideo){const id=n.dataset.blogVideo,size=Number(n.dataset.blogVideoSize),align=alignment(n.dataset.blogAlign)||'center';return videoId.test(id)?[{tag:'youtube',id,size:videoSizes.includes(size)?size:480,align}]:[];}
      if(tag==='img'&&n.dataset.commentEmoji)return [n.dataset.commentEmoji];
      if(tag==='img'){const width=Number(n.dataset.blogWidth),align=alignment(n.dataset.blogAlign);return uuid.test(n.dataset.blogImage||'')?[{tag,id:n.dataset.blogImage,alt:n.alt||'',...(validWidth(width)?{width}:{}),...(align?{align}:{})}]:[];}
      if(tag==='br')return [{tag}];
      const children=Array.from(n.childNodes).flatMap(convert);
      if(tag==='a'){const href=safeLink(n.getAttribute('href'));return href?[{tag,href,children}]:children;}
      if(tag==='font'||tag==='span'){const font=Object.hasOwn(fonts,n.dataset.blogFont)?n.dataset.blogFont:fontKey(n.getAttribute('face')||n.style.fontFamily);return font?[{tag:'span',font,children}]:children;}
      if(tag==='center')return [{tag:'div',align:'center',children}];
      if(['p','div'].includes(tag)){const align=alignment(n.style.textAlign||n.getAttribute('align'));return [{tag,children,...(align?{align}:{})}];}
      if(allowed.has(tag))return [{tag,children}];
      return children;
    }
    const nodes=Array.from(editor.childNodes).flatMap(convert),align=alignment(editor.style.textAlign);
    return align?[{tag:'div',align,children:nodes}]:nodes;
  }
  async function request(path,options={}){const res=await fetch(API+path,{cache:'no-store',...options});const data=await res.json().catch(()=>null);if(!res.ok||!data)throw Error(data?.error||'blog is unavailable');return data;}
  window.JmeowBlog={API,fonts,fontFaces,imageWidth,imageAlign,videoSizes,youtubeId,videoSize,createVideo,uuid,el,date,style,render,serialize,imageUrl,safeLink,request};
})();




