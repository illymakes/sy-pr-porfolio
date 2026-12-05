(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const pages = { home:['Homepage','/'], about:['About','/about.html'], portfolio:['Portfolio','/portfolio/'], skills:['Skills','/skills.html'], contact:['Contact','/contact.html'] };
  const scopes = ['global', ...Object.keys(pages)];
  const fonts = {
    'Playfair Display':'serif','Inter':'sans-serif','DM Sans':'sans-serif','Lora':'serif','Montserrat':'sans-serif','Poppins':'sans-serif','Source Sans 3':'sans-serif','Work Sans':'sans-serif','Roboto':'sans-serif','Open Sans':'sans-serif','Raleway':'sans-serif','Cormorant Garamond':'serif'
  };
  const groups = [
    ['Main palette', [['primary','Primary color'],['accent','Accent color'],['background','Page background'],['surface','Card & input background'],['alternate','Alternate background']]],
    ['Text & buttons', [['text','Body text'],['muted','Secondary text'],['heading','Heading text'],['border','Borders'],['on_primary','Primary button text'],['on_accent','Accent button text']]],
    ['Navigation, header & footer', [['nav_background','Navigation background'],['nav_text','Navigation text'],['header_background','Page header background'],['header_text','Page header text'],['footer_background','Footer background'],['footer_text','Footer text']]],
    ['Homepage hero', [['hero_text','Hero text']]]
  ];
  const colorKeys = groups.flatMap(group => group[1].map(field => field[0]));
  const fontKeys = ['heading_font','body_font'];
  // A scheme is a complete color palette, independent of fonts and image framing.
  const MAX_SCHEMES=24;
  const schemeNamePattern=/^[A-Za-z0-9][A-Za-z0-9 .&'_-]{0,47}$/;
  function makePalette(primary,accent,background,surface,alternate,text,muted,border) {
    return {primary,accent,background,surface,alternate,text,muted,heading:primary,border,
      on_primary:'#FFFFFF',on_accent:'#FFFFFF',nav_background:surface,nav_text:primary,
      header_background:primary,header_text:'#FFFFFF',footer_background:primary,footer_text:'#FFFFFF',hero_text:'#FFFFFF'};
  }
  const presetSchemes = [
    {name:'Graphite & Brass',description:'Warm editorial neutral',palette:makePalette('#28282B','#865D24','#FBFAF7','#FFFFFF','#F1EEE7','#29292C','#5B5956','#DED9D0')},
    {name:'Lavender & Plum',description:'Creative, sophisticated purple',palette:makePalette('#38254F','#75449B','#F8F5FC','#FFFFFF','#EEE7F5','#302739','#60536D','#E0D6EB')},
    {name:'Coastal Slate',description:'Calm, understated blue',palette:makePalette('#233F50','#326C80','#F4F8FA','#FFFFFF','#E6EFF3','#23343D','#4D626D','#D4E0E6')},
    {name:'Sage & Forest',description:'Grounded, organic green',palette:makePalette('#2C453B','#476C50','#F5F7F2','#FFFFFF','#E7EEE4','#2C3930','#516254','#D2DED0')},
    {name:'Rosewood',description:'Soft editorial rose',palette:makePalette('#4B303E','#964865','#FCF6F8','#FFFFFF','#F3E5EB','#382C34','#68515C','#E8D7E0')},
    {name:'Terracotta',description:'Warm, modern earth tones',palette:makePalette('#49352C','#A04E32','#FBF7F1','#FFFFFF','#F3E9DF','#382F2A','#67564B','#E4D6C9')},
    {name:'Midnight Navy',description:'Crisp professional blue',palette:makePalette('#182A49','#315EAD','#F5F7FC','#FFFFFF','#E7EDF8','#202B3D','#4E5D73','#D4DEEE')},
    {name:'Modern Monochrome',description:'Minimal black and white',palette:makePalette('#202124','#555961','#F7F7F8','#FFFFFF','#EBECEE','#252629','#555961','#D9DBDF')}
  ];
  const framingDefaults={desktop_x:50,desktop_y:20,mobile_x:50,mobile_y:20,fit:'cover'};
  const framingKeys=Object.keys(framingDefaults);
  const framingControls=new Map();
  const defaultColors = {primary:'#272727',accent:'#C9A96E',background:'#FFFFFF',surface:'#FFFFFF',alternate:'#F8F7F4',text:'#2A2A2A',muted:'#666666',border:'#E5E5E5',on_primary:'#FFFFFF',on_accent:'#FFFFFF',hero_text:'#FFFFFF',nav_background:'#FFFFFF',nav_text:'#272727',header_text:'#FFFFFF',footer_text:'#FFFFFF'};
  const validColor = value => typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value);
  const validFont = value => typeof value==='string' && Object.hasOwn(fonts,value);
  const object = v => v && typeof v==='object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const node = (tag,text,cls) => {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function normalize(data) {
    if (!object(data) || Object.keys(data).some(k=>!scopes.includes(k)&&k!=='saved_schemes')) throw new Error('Unexpected design settings. Existing data has not been changed.');
    const result={};
    for (const scope of scopes) {
      const value=data[scope] ?? {};
      if (!object(value)||Object.keys(value).some(k=>!['palette','typography',...(scope==='home'?['hero_framing']:[])].includes(k))) throw new Error('Unexpected design scope: '+scope);
      const palette=value.palette??{}, typography=value.typography??{};
      if(!object(palette)||!object(typography)||Object.keys(palette).some(k=>!colorKeys.includes(k))||Object.keys(typography).some(k=>!fontKeys.includes(k))) throw new Error('Unexpected design fields: '+scope);
      result[scope]={palette:{},typography:{}};
      for (const key of colorKeys) {
        const v=palette[key]??'';
        if(v!=='' && !validColor(v)) throw new Error('Invalid saved color: '+scope+' / '+key);
        result[scope].palette[key]=v.toUpperCase();
      }
      for (const key of fontKeys) {
        const v=typography[key]??'inherit';
        if(v!==''&&v!=='inherit'&&!validFont(v)) throw new Error('Invalid saved font: '+scope+' / '+key);
        result[scope].typography[key]=validFont(v)?v:'inherit';
      }
    }
    const framing=data.home?.hero_framing??{};
    if(!object(framing)||Object.keys(framing).some(k=>!framingKeys.includes(k)))throw new Error('Unexpected hero framing fields.');
    const f={...framingDefaults};
    for(const key of framingKeys){
      if(!Object.hasOwn(framing,key))continue;
      const v=framing[key];
      if(key==='fit'? !['cover','contain'].includes(v) : !Number.isInteger(v)||v<0||v>100)throw new Error('Invalid saved hero framing: '+key);
      f[key]=v;
    }
    if(!Object.hasOwn(framing,'mobile_x'))f.mobile_x=f.desktop_x;
    if(!Object.hasOwn(framing,'mobile_y'))f.mobile_y=f.desktop_y;
    result.home.hero_framing=f;
    // Old design files do not have a scheme library yet.
    const library=Object.hasOwn(data,'saved_schemes')?data.saved_schemes:[];
    if(!Array.isArray(library)||library.length>MAX_SCHEMES)throw new Error('Invalid saved color scheme library.');
    const names=new Set();
    result.saved_schemes=library.map(entry=>{
      if(!object(entry)||Object.keys(entry).some(k=>!['name','palette'].includes(k))||typeof entry.name!=='string'||!schemeNamePattern.test(entry.name)||entry.name!==entry.name.trim()||names.has(entry.name.toLowerCase())||!object(entry.palette)||Object.keys(entry.palette).length!==colorKeys.length||Object.keys(entry.palette).some(k=>!colorKeys.includes(k)))throw new Error('Invalid saved color scheme.');
      names.add(entry.name.toLowerCase());
      const palette={};for(const key of colorKeys){if(!validColor(entry.palette[key]))throw new Error('Invalid color in saved scheme: '+entry.name);palette[key]=entry.palette[key].toUpperCase();}
      return {name:entry.name,palette};
    });
    return result;
  }
  let draft=null, saved=null, revision=null, apiReady=false, busy=false, mode='global', selected=new Set(['home']), viewPage='home', fontTarget='heading_font', invalidHex=new Set(), frameReady=false, statusText='';
  const colors = new Map(), typeControls = new Map();
  const targets=()=>mode==='global'?['global']:[...selected];
  const isDirty=()=>draft!==null && JSON.stringify(draft)!==JSON.stringify(saved);
  const endpoint='/api/design-editor.php';
  function setStatus(text){statusText=text;$('status').textContent=text;}
  function contrast(bg){const l=n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};const [r,g,b]=bg.slice(1).match(/../g).map(v=>l(parseInt(v,16)));return .2126*r+.7152*g+.0722*b>.179?'#000000':'#FFFFFF';}
  function effectiveColor(scope,key){
    const palette={...draft.global.palette};
    if(scope!=='global')for(const k of colorKeys)if(validColor(draft[scope].palette[k]))palette[k]=draft[scope].palette[k];
    const p=k=>validColor(palette[k])?palette[k]:'';
    if(p(key))return p(key);
    if(key==='heading'||key==='header_background'||key==='footer_background')return p('primary')||defaultColors.primary;
    if(key==='on_primary'&&p('primary'))return contrast(p('primary'));
    if(key==='on_accent'&&p('accent'))return contrast(p('accent'));
    if(key==='header_text'&&(p('header_background')||p('primary')))return contrast(p('header_background')||p('primary'));
    if(key==='footer_text'&&(p('footer_background')||p('primary')))return contrast(p('footer_background')||p('primary'));
    if(key==='nav_text'&&p('nav_background'))return contrast(p('nav_background'));
    return defaultColors[key]||'#FFFFFF';
  }
  function effectiveFont(scope,key){const local=draft[scope].typography[key], global=draft.global.typography[key];return validFont(local)?local:validFont(global)?global:key==='heading_font'?'Playfair Display':'Inter';}
  const fontFamily=f=>`"${f}", ${fonts[f]==='serif'?'Georgia, serif':'system-ui, sans-serif'}`;
  function updateStatus(){
    const dirty=isDirty(); $('dirty').textContent=dirty?'Unsaved changes':draft?'No unsaved changes':'Loading';$('dirty').classList.toggle('unsaved',dirty);
    $('save').disabled=!apiReady||busy||!dirty||invalidHex.size>0;
    $('discard').disabled=!dirty||busy; $('copy').disabled=!draft||busy||invalidHex.size>0; $('download').disabled=!draft||busy||invalidHex.size>0;
    $('reload-saved').disabled=busy; $('edit-controls').inert=busy||!draft||!targets().length; $('scope-controls').inert=busy;$('hero-controls').inert=busy||!draft;
    $('save-help').textContent=apiReady?'Save design commits these settings to the preview branch. The public website is not changed.':'Direct saving is unavailable. Copy settings into Pages CMS instead; check that you are editing the latest saved version.';
  }
  function showScope(){
    const ts=targets();$('global-mode').setAttribute('aria-pressed',String(mode==='global'));$('page-mode').setAttribute('aria-pressed',String(mode==='pages'));$('page-choices').hidden=mode==='global';
    for(const input of $('pages').querySelectorAll('input'))input.checked=selected.has(input.value);
    $('scope-help').textContent=mode==='global'?'Global defaults apply only where a page has no override. The preview shows actual page settings.':ts.length?`${ts.length} page${ts.length===1?'':'s'} selected. Changing a field applies only that field to those pages.`:'Select at least one page to edit.';
    $('reset-scope').textContent=mode==='global'?'Reset global defaults':'Clear selected page overrides';
    invalidHex.clear(); refreshControls(); updateStatus();
  }
  function refreshControls(skipHex=null){
    if(!draft)return;const ts=targets();const scope=ts.includes(viewPage)?viewPage:ts[0]||'global';
    for(const [key,c] of colors){
      const raw=ts.map(s=>draft[s].palette[key]), unique=new Set(raw), mixed=unique.size>1;
      const eff=effectiveColor(scope,key); c.picker.value=eff; if(c.hex!==skipHex&&!invalidHex.has(key)){c.hex.value=mixed?'':raw[0]||'';c.hex.setAttribute('aria-invalid','false');invalidHex.delete(key);}
      c.hex.placeholder=mixed?'Mixed':eff;c.info.textContent=!ts.length?'No page selected':mixed?`Mixed settings · swatch: ${eff}`:raw[0]?`Custom · ${eff}`:`${mode==='global'?'Original / automatic':'Inherited / automatic'} · ${eff}`;
      c.reset.disabled=!invalidHex.has(key)&&ts.every(s=>!draft[s].palette[key]);
    }
    for(const [key,c] of typeControls){
      const raw=ts.map(s=>draft[s].typography[key]), mixed=new Set(raw).size>1;
      c.select.value=mixed?'mixed':raw[0]||'inherit';c.sample.style.fontFamily=fontFamily(effectiveFont(scope,key));
      c.info.textContent=mixed?`Mixed fonts · sample: ${effectiveFont(scope,key)}`:raw[0]==='inherit'?`Inherited / original: ${effectiveFont(scope,key)}`:effectiveFont(scope,key);
    }
    const f=draft.home.hero_framing; $('hero-fit').value=f.fit;for(const [key,c] of framingControls){c.range.value=f[key];c.output.textContent=f[key]+'%';}
    const source=schemeSource();$('scheme-source').textContent=source?`Save the effective palette from ${source==='global'?'Global defaults':pages[source][0]} (including inherited colors).`:'Select at least one page to save a palette.';
    const label=pages[viewPage][0];$('preview-note').textContent=`Previewing ${label}. ${mode==='global'?'Page overrides take priority.':selected.has(viewPage)?'This page is selected for editing.':'This page is not selected for editing.'}`;
  }
  function sendPreview(){if(draft&&frameReady)$('frame').contentWindow.postMessage({type:'shannon-design-preview',design:draft},location.origin);}
  function edit(kind,key,value,skipHex=null){if(!draft||busy)return;for(const scope of targets())draft[scope][kind][key]=value;refreshControls(skipHex);sendPreview();updateStatus();}
  let frameTimer;
  function changeView(page){if(!Object.hasOwn(pages,page))return;viewPage=page; $('view-page').value=page;frameReady=false;$('frame').src=pages[page][1];refreshControls();clearTimeout(frameTimer);frameTimer=setTimeout(()=>{if(!frameReady)$('preview-note').textContent='The preview frame did not connect. Refresh content, check your Cloudflare session, and verify the preview is allowed in a same-origin frame.';},10000);}
  function toggleMode(next){mode=next;if(mode==='pages'&&selected.size===0)selected.add(viewPage);showScope();if(mode==='pages'&&!selected.has(viewPage)&&selected.size)changeView([...selected][0]);}
  function colorField(key,label){
    const row=node('div',undefined,'color-row'), title=node('label',label,'color-title');title.htmlFor='hex-'+key;
    const inputs=node('div',undefined,'color-inputs'),picker=node('input'),hex=node('input'),reset=node('button','Reset'),info=node('p','','field-status');
    picker.type='color';picker.setAttribute('aria-label',label+' color picker');hex.type='text';hex.id='hex-'+key;hex.className='hex';hex.maxLength=7;hex.setAttribute('autocomplete','off');hex.setAttribute('spellcheck','false');hex.setAttribute('aria-describedby','info-'+key);info.id='info-'+key;reset.title='Clear this override';reset.setAttribute('aria-label','Reset '+label);
    picker.addEventListener('input',()=>{invalidHex.delete(key);edit('palette',key,picker.value.toUpperCase());});
    hex.addEventListener('input',()=>{const v=hex.value.trim();if(!v||validColor(v)){invalidHex.delete(key);hex.setAttribute('aria-invalid','false');edit('palette',key,v.toUpperCase(),hex);}else{invalidHex.add(key);hex.setAttribute('aria-invalid','true');updateStatus();}});
    hex.addEventListener('blur',()=>{if(!invalidHex.has(key))refreshControls();});
    reset.addEventListener('click',()=>{invalidHex.delete(key);edit('palette',key,'');});
    inputs.append(picker,hex,reset);row.append(title,inputs,info);colors.set(key,{picker,hex,reset,info});return row;
  }
  // Presets affect only the selected scope's colors, never typography or hero settings.
  function schemeSource(){const ts=targets();return ts.includes(viewPage)?viewPage:ts[0];}
  function schemeMessage(message){$('scheme-message').textContent=message;}
  function applyScheme(scheme){
    if(!draft||busy||!targets().length)return;
    if(invalidHex.size&&!confirm('Replace the unfinished hex values with this color scheme?'))return;
    for(const scope of targets())for(const key of colorKeys)draft[scope].palette[key]=scheme.palette[key];
    invalidHex.clear();refreshControls();sendPreview();updateStatus();
    schemeMessage(`Applied ${scheme.name} to ${mode==='global'?'global defaults':targets().length+' selected page(s)'}. Save design when ready.`);
  }
  function schemeCard(scheme,custom=false){
    const card=node('div',undefined,'scheme-card');
    const button=node('button',undefined,'scheme-apply');button.type='button';button.setAttribute('aria-label','Apply '+scheme.name);
    const swatches=node('div',undefined,'scheme-swatches');swatches.setAttribute('aria-hidden','true');
    for(const key of ['primary','accent','background','alternate','surface']){const swatch=node('span');swatch.style.backgroundColor=scheme.palette[key];swatches.append(swatch);}
    const name=node('strong',scheme.name);button.append(swatches,name);
    if(scheme.description)button.append(node('span',scheme.description,'scheme-description'));
    button.addEventListener('click',()=>applyScheme(scheme));card.append(button);
    if(custom){const remove=node('button','Delete','scheme-delete');remove.type='button';remove.setAttribute('aria-label','Delete '+scheme.name);remove.addEventListener('click',()=>{
      if(!draft||busy||!confirm('Delete saved scheme “'+scheme.name+'”? This will not change any page colors.'))return;
      draft.saved_schemes=draft.saved_schemes.filter(item=>item.name!==scheme.name);renderSavedSchemes();updateStatus();schemeMessage('Scheme removed. Save design to keep this change.');$('scheme-name').focus();
    });card.append(remove);}
    return card;
  }
  function renderSavedSchemes(){
    const library=draft?.saved_schemes??[];const list=$('saved-schemes');list.replaceChildren();
    if(!library.length)list.append(node('p','No custom schemes yet. Name your current palette below to save it.','help scheme-empty'));
    else for(const scheme of library)list.append(schemeCard(scheme,true));
    $('scheme-count').textContent=`${library.length} / ${MAX_SCHEMES} saved`;
  }
  function saveScheme(){
    if(!draft||busy||!targets().length)return;
    if(invalidHex.size){schemeMessage('Correct the unfinished hex colors before saving a scheme.');return;}
    const name=$('scheme-name').value.trim();
    if(!schemeNamePattern.test(name)){schemeMessage('Enter a name of 1–48 characters, starting with a letter or number. Use letters, numbers, spaces, periods, apostrophes, &, hyphens or underscores.');$('scheme-name').focus();return;}
    const library=draft.saved_schemes;const index=library.findIndex(item=>item.name.toLowerCase()===name.toLowerCase());
    if(index<0&&library.length>=MAX_SCHEMES){schemeMessage('Your scheme library is full. Delete a saved scheme first.');return;}
    if(index>=0&&!confirm('Replace saved scheme “'+library[index].name+'” with the current palette?'))return;
    const source=schemeSource();const palette=Object.fromEntries(colorKeys.map(key=>[key,effectiveColor(source,key)]));
    const entry={name,palette};if(index>=0)library[index]=entry;else library.push(entry);
    $('scheme-name').value='';renderSavedSchemes();updateStatus();schemeMessage(`“${name}” added to your library. Click Save design to keep it for future sessions.`);
  }
  for(const scheme of presetSchemes)$('preset-schemes').append(schemeCard(scheme));
  $('save-scheme').addEventListener('click',saveScheme);
  $('scheme-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveScheme();}});
  renderSavedSchemes();
  for(const [index,[label,fields]] of groups.entries()) {const details=node('details',undefined,'group');details.open=index===0;details.append(node('summary',label));const content=node('div',undefined,'group-content');for(const [key,name] of fields)content.append(colorField(key,name));details.append(content);$('colors-panel').append(details);}
  for(const [key,label] of [['heading_font','Heading font'],['body_font','Body font']]){
    const row=node('div',undefined,'font-row'),title=node('label',label),select=node('select'),sample=node('div',key==='heading_font'?'Shannon Yardley':'The quick brown fox jumps over the lazy dog.','font-sample'),info=node('p','','field-status');
    title.htmlFor='font-'+key;select.id=title.htmlFor;const mixed=node('option','Mixed fonts');mixed.value='mixed';mixed.disabled=true;select.append(mixed);const inherited=node('option','Inherit / original');inherited.value='inherit';select.append(inherited);for(const name of Object.keys(fonts)){const option=node('option',name);option.value=name;select.append(option);}
    select.addEventListener('change',()=>edit('typography',key,select.value));row.append(title,select,sample,info);$('font-controls').append(row);typeControls.set(key,{select,sample,info});
  }
  let catalogLoaded=false;
  function loadCatalog(){if(catalogLoaded)return;catalogLoaded=true;const link=node('link');link.rel='stylesheet';link.href='https://fonts.googleapis.com/css2?'+Object.keys(fonts).map(name=>'family='+encodeURIComponent(name).replace(/%20/g,'+')+':wght@400;600').join('&')+'&display=swap';document.head.append(link);}
  for(const name of Object.keys(fonts)){const card=node('button',undefined,'font-card'),sample=node('strong','Aa Shannon'),label=node('span',name);sample.style.fontFamily=fontFamily(name);card.setAttribute('aria-label','Use '+name+' for selected font role');card.append(sample,label);card.addEventListener('click',()=>edit('typography',fontTarget,name));$('font-cards').append(card);}
  $('font-target').addEventListener('change',e=>{fontTarget=e.target.value;});
  for(const [key,[label]] of Object.entries(pages)){
    const input=node('input');input.type='checkbox';input.value=key;input.checked=selected.has(key);const wrap=node('label');wrap.append(input,document.createTextNode(label));$('pages').append(wrap);
    input.addEventListener('change',()=>{if(input.checked){selected.add(key);changeView(key);}else{selected.delete(key);if(!selected.has(viewPage)&&selected.size)changeView([...selected][0]);}showScope();});
    const opt=node('option',label);opt.value=key;$('view-page').append(opt);
  }
  $('view-page').addEventListener('change',e=>changeView(e.target.value));
  $('global-mode').onclick=()=>toggleMode('global');$('page-mode').onclick=()=>toggleMode('pages');$('all-pages').onclick=()=>{selected=new Set(Object.keys(pages));showScope();};$('clear-pages').onclick=()=>{selected.clear();showScope();};
  $('colors-tab').onclick=()=>{$('colors-tab').setAttribute('aria-pressed','true');$('fonts-tab').setAttribute('aria-pressed','false');$('colors-panel').hidden=false;$('fonts-panel').hidden=true;};
  $('fonts-tab').onclick=()=>{$('colors-tab').setAttribute('aria-pressed','false');$('fonts-tab').setAttribute('aria-pressed','true');$('colors-panel').hidden=true;$('fonts-panel').hidden=false;loadCatalog();};
  $('desktop').onclick=()=>{$('frame').classList.remove('mobile');$('desktop').setAttribute('aria-pressed','true');$('mobile').setAttribute('aria-pressed','false');};$('mobile').onclick=()=>{$('frame').classList.add('mobile');$('desktop').setAttribute('aria-pressed','false');$('mobile').setAttribute('aria-pressed','true');};
  // Framing is independent of the palette/typography editing scope and always targets home.
  function editFraming(key,value,device){
    if(!draft||busy)return;
    draft.home.hero_framing[key]=value;
    if(viewPage!=='home')changeView('home');
    if(device==='mobile')$('mobile').click();else if(device==='desktop')$('desktop').click();
    refreshControls();sendPreview();updateStatus();
  }
  for(const [device,label] of [['desktop','Desktop framing'],['mobile','Mobile framing']]){
    const group=node('div',undefined,'framing-group');group.append(node('h3',label));
    for(const [axis,axisLabel] of [['x','Horizontal (left → right)'],['y','Vertical (top → bottom)']]){
      const key=device+'_'+axis,row=node('div',undefined,'framing-row'),labelEl=node('label'),range=node('input'),output=node('output');
      range.type='range';range.id='hero-'+key;range.min='0';range.max='100';range.step='1';range.value=framingDefaults[key];labelEl.htmlFor=range.id;output.htmlFor=range.id;output.textContent=range.value+'%';
      labelEl.append(document.createTextNode(axisLabel),output);row.append(labelEl,range);group.append(row);framingControls.set(key,{range,output});
      range.addEventListener('input',()=>editFraming(key,Number(range.value),device));
    }
    $('framing-fields').append(group);
  }
  $('hero-fit').addEventListener('change',e=>editFraming('fit',e.target.value));
  $('reset-framing').onclick=()=>{if(!draft||busy)return;draft.home.hero_framing={...framingDefaults};if(viewPage!=='home')changeView('home');refreshControls();sendPreview();updateStatus();};
  $('reload-frame').onclick=()=>changeView(viewPage);
  window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===$('frame').contentWindow&&e.data?.type==='shannon-design-ready'&&e.data.page===viewPage){frameReady=true;clearTimeout(frameTimer);refreshControls();sendPreview();}});
  $('frame').addEventListener('load',()=>{if(frameReady)sendPreview();});
  $('reset-scope').onclick=()=>{if(!draft||!targets().length||!confirm(mode==='global'?'Reset all global colors and fonts to their original defaults? Page overrides will remain.':'Remove all design overrides from the selected pages?'))return;for(const s of targets()){for(const k of colorKeys)draft[s].palette[k]='';for(const k of fontKeys)draft[s].typography[k]='inherit';}invalidHex.clear();refreshControls();sendPreview();updateStatus();};
  $('discard').onclick=()=>{if(confirm('Discard all unsaved design changes?')){draft=clone(saved);invalidHex.clear();renderSavedSchemes();schemeMessage('Unsaved scheme and design changes discarded.');refreshControls();sendPreview();updateStatus();setStatus(apiReady?'Loaded last saved settings.':'Direct save unavailable. Using last loaded settings.');}};
  $('copy').onclick=async()=>{const value=JSON.stringify(draft,null,2)+'\n';$('copy-value').value=value;$('copy-dialog').showModal();try{await navigator.clipboard.writeText(value);setStatus('Copied complete design settings. Paste into Pages CMS and save.');}catch{$('copy-value').select();setStatus('Select and copy the settings from the dialog.');}};
  $('download').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));const a=node('a');a.href=url;a.download='design.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  async function request(method='GET',body){const r=await fetch(endpoint,{method,credentials:'same-origin',cache:'no-store',headers:method==='POST'?{'Content-Type':'application/json','X-Design-Editor':'1'}:{'Accept':'application/json'},...(body?{body:JSON.stringify(body)}:{})});let data;try{data=await r.json();}catch{throw new Error('The design service did not return JSON. Check Cloudflare sign-in and PHP configuration.');}if(!r.ok){const error=new Error(data.message||'Design service error');error.status=r.status;throw error;}return data;}
  async function loadSaved(force=false){
    if(force&&(isDirty()||invalidHex.size)&&!confirm('Reload saved settings and discard unsaved changes? Copy a backup first if needed.'))return;
    busy=true;updateStatus();let newData, newRevision=null, ready=false, message;
    try{const data=await request();newData=normalize(data.design);if(typeof data.revision!=='string'||!data.revision)throw new Error('No file revision returned.');newRevision=data.revision;ready=true;message=`Ready · saving to ${data.branch} only.`;}
    catch(error){try{const r=await fetch('/content/design.json',{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw new Error('Could not load deployed design.');newData=normalize(await r.json());message=`Direct save unavailable: ${error.message} Loaded deployed settings for preview/copy.`;}catch(e){busy=false;apiReady=false;setStatus('Could not load settings: '+e.message);updateStatus();return;}}
    draft=newData;saved=clone(draft);revision=newRevision;apiReady=ready;busy=false;invalidHex.clear();renderSavedSchemes();schemeMessage('');refreshControls();sendPreview();setStatus(message);updateStatus();
  }
  $('reload-saved').onclick=()=>loadSaved(true);
  $('save').onclick=async()=>{if(!apiReady||busy||!isDirty()||invalidHex.size)return;busy=true;updateStatus();setStatus('Saving design to preview branch…');try{const result=await request('POST',{design:draft,revision,idempotency:crypto.randomUUID()});if(typeof result.revision!=='string'||!result.revision)throw new Error('Save result could not be verified.');revision=result.revision;saved=clone(draft);schemeMessage('Design and saved scheme library are up to date.');setStatus(`Saved to ${result.branch}. The preview website will update after deployment.`);}catch(error){apiReady=false;revision=null;setStatus(`Save not confirmed: ${error.message} Copy your settings before reloading saved design. Do not retry blindly.`);}finally{busy=false;updateStatus();}};
  window.addEventListener('beforeunload',e=>{if(isDirty()||invalidHex.size||busy){e.preventDefault();e.returnValue='';}});
  changeView('home');showScope();loadSaved();
})();
