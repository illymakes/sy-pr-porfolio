(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const catalogUrl='https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/bootstrap-icons.json';
  const legacy={'✍️':'pencil-square','📢':'megaphone','📱':'phone','🎯':'bullseye','🖥️':'microsoft','🤝':'people','🎨':'palette','📸':'camera','🎓':'mortarboard','✉️':'envelope','💼':'linkedin'};
  const defaults={skills:'star',education:'mortarboard',links:'link-45deg'};
  const groups={skills:'Skill',education:'Education',links:'Contact'};
  const key=t=>`${t.group}:${t.index}`;
  const name=(t)=>legacy[t.icon]||legacy[t.icon+'\uFE0F']||(/^(?:bi-)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.icon)?t.icon.replace(/^bi-/,''):t.icon?defaults[t.group]:'');
  let catalog=[], targets=[], pending=new Map(), revision='', entry='skills', design={}, page=0, busy=false, apiReady=false;
  const perPage=96;
  function status(msg){$('status').textContent=msg;}
  function current(){return targets.find(t=>key(t)===$('target').value);}
  function active(t=current()){return t&&(pending.get(key(t))||{group:t.group,index:t.index,icon:name(t),tone:t.tone});}
  function primary(){const local=design[entry]?.palette?.primary, global=design.global?.palette?.primary;return [local,global].find(v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))||'#272727';}
  const linear=n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  function contrast(bg,tone){const c=bg.slice(1).match(/../g).map(v=>linear(parseInt(v,16)));const l=.2126*c[0]+.7152*c[1]+.0722*c[2];const black=(l+.05)/.05, white=1.05/(l+.05);const light=tone==='light'&&white>=4.5?true:tone==='dark'&&black>=4.5?false:white>black;return {color:light?'#FFFFFF':'#000000',ratio:light?white:black,fallback:(tone==='light'&&!light)||(tone==='dark'&&light)};}
  function updateSample(){
    const t=active(), bg=primary(), tone=t?.tone||'auto', result=contrast(bg,tone);
    $('sample').style.backgroundColor=bg;$('sample').style.color=result.color;
    const icon=t?.icon||'';$('sample-icon').className='bi'+(icon?' bi-'+icon:'');
    $('sample-icon').hidden=!icon;$('chosen').textContent=icon||'No icon selected';$('tone').value=tone;
    $('contrast').textContent=`${result.ratio.toFixed(2)}:1 contrast on ${bg}${result.fallback?' · safer alternative used':''}.`;
    $('tone').disabled=busy||!current();$('remove').disabled=busy||!icon||!current();$('copy').disabled=!icon;
    $('save').disabled=busy||!apiReady||!pending.size;$('target').disabled=busy||!targets.length;$('entry').disabled=busy;$('reload').disabled=busy;
    document.querySelectorAll('.icon-option').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.icon===icon));b.disabled=busy||!current();});
  }
  function renderCatalog(){
    const words=$('search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=catalog.filter(n=>(!$('filled').checked||n.endsWith('-fill'))&&words.every(w=>n.includes(w)));
    const count=Math.max(1,Math.ceil(matches.length/perPage));page=Math.max(0,Math.min(page,count-1));
    $('count').textContent=`${matches.length.toLocaleString()} of ${catalog.length.toLocaleString()} icons`;
    $('results').replaceChildren();const frag=document.createDocumentFragment();
    for(const n of matches.slice(page*perPage,(page+1)*perPage)){const b=document.createElement('button');b.type='button';b.className='icon-option';b.dataset.icon=n;const i=document.createElement('i');i.className='bi bi-'+n;i.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=n;b.append(i,label);b.addEventListener('click',()=>change({icon:n}));frag.append(b);}
    $('results').append(frag);$('page-count').textContent=`Page ${page+1} of ${count}`;$('prev').disabled=page===0;$('next').disabled=page>=count-1;updateSample();
  }
  function change(values){const t=current();if(!t||busy)return;const updated={...active(t),...values};if(updated.icon===name(t)&&updated.tone===t.tone)pending.delete(key(t));else pending.set(key(t),updated);updateSample();status(`${pending.size} unsaved icon ${pending.size===1?'change':'changes'}${apiReady?'':' · Direct saving unavailable; use copy icon name in Pages CMS.'}`);}
  async function api(method='GET',body){const r=await fetch('/api/icon-editor.php?entry='+encodeURIComponent(entry),{method,credentials:'same-origin',cache:'no-store',headers:{'Accept':'application/json',...(body?{'Content-Type':'application/json','X-Design-Editor':'1'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.message||`HTTP ${r.status}`);return data;}
  async function load(){
    busy=true;updateSample();status('Loading current content…');pending.clear();apiReady=false;revision='';targets=[];$('target').replaceChildren();
    try{const r=await api();if(!Array.isArray(r.targets)||!r.revision)throw new Error('Missing file revision');targets=r.targets;revision=r.revision;apiReady=true;status(`Ready · saving to ${r.branch} only.`);}
    catch(e){try{const r=await fetch('/content/'+entry+'.json',{cache:'no-store'});if(!r.ok)throw new Error('Content unavailable');const data=await r.json();const lists=entry==='skills'?{skills:'title',education:'school'}:{links:'label'};targets=Object.entries(lists).flatMap(([group,label])=>Array.isArray(data[group])?data[group].map((v,index)=>({group,index,label:String(v[label]||'Untitled'),icon:typeof v.icon==='string'?v.icon:'',tone:['auto','light','dark'].includes(v.icon_tone)?v.icon_tone:'auto'})):[]);status(`Direct saving unavailable: ${e.message} You can still copy icon names into Pages CMS.`);}catch{status(`Could not load entries: ${e.message}`);}}
    for(const t of targets){const opt=document.createElement('option');opt.value=key(t);opt.textContent=`${groups[t.group]} · ${t.label}`;$('target').append(opt);}
    $('open-preview').href=entry==='skills'?'/skills.html':'/contact.html';busy=false;updateSample();
  }
  $('entry').addEventListener('change',()=>{if(pending.size&&!confirm('Discard unsaved icon changes on this page?')){$('entry').value=entry;return;}entry=$('entry').value;load();});
  $('target').addEventListener('change',updateSample);$('tone').addEventListener('change',()=>change({tone:$('tone').value}));$('remove').addEventListener('click',()=>change({icon:''}));
  $('search').addEventListener('input',()=>{page=0;renderCatalog();});$('filled').addEventListener('change',()=>{page=0;renderCatalog();});$('prev').addEventListener('click',()=>{page--;renderCatalog();});$('next').addEventListener('click',()=>{page++;renderCatalog();});
  $('copy').addEventListener('click',async()=>{const icon=active()?.icon;if(!icon)return;try{await navigator.clipboard.writeText(icon);status(`Copied ${icon}. Paste it into the Bootstrap Icon field in Pages CMS.`);}catch{status(`Copy this icon name manually: ${icon}`);}});
  $('reload').addEventListener('click',()=>{if(!pending.size||confirm('Discard unsaved icon changes and reload?'))load();});
  $('save').addEventListener('click',async()=>{if(busy||!apiReady||!pending.size)return;busy=true;updateSample();status('Saving icon changes…');try{const r=await api('POST',{changes:[...pending.values()],revision,idempotency:crypto.randomUUID()});if(!Array.isArray(r.targets)||!r.revision)throw new Error('Save result not confirmed');targets=r.targets;revision=r.revision;pending.clear();status(`Saved to ${r.branch}. Refresh the preview after Hostinger deploys.`);}catch(e){apiReady=false;status(`Save not confirmed: ${e.message} Check Pages CMS and reload before retrying.`);}finally{busy=false;updateSample();}});
  window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue='';}});
  fetch('/content/design.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(d=>{design=d||{};updateSample();}).catch(()=>{});
  fetch(catalogUrl).then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json();}).then(d=>{catalog=Object.keys(d).filter(n=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(n)&&n.length<=80).sort();if(!catalog.length)throw new Error('Empty catalog');renderCatalog();}).catch(()=>{$('count').textContent='Could not load icon catalog. Refresh or visit icons.getbootstrap.com.';});
  load();
})();
