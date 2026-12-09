(()=>{'use strict';
const root=document.getElementById('vidura-verses'),audio=document.getElementById('vidura-audio');
const verseSelect=document.getElementById('vidura-verse'),modeSelect=document.getElementById('vidura-mode');
const rangeFrom=document.getElementById('vidura-range-from'),rangeTo=document.getElementById('vidura-range-to');
const autoNext=document.getElementById('vidura-auto-next');
let rangePlaying=false;
const repeats=document.getElementById('vidura-repeats'),partPicker=document.getElementById('vidura-part-picker');
const speed=document.getElementById('vidura-speed'),speedLabel=document.getElementById('vidura-speed-value');
const play=document.getElementById('vidura-play'),pause=document.getElementById('vidura-pause'),stop=document.getElementById('vidura-stop'),next=document.getElementById('vidura-next');
const dock=document.getElementById('vidura-player'),workspace=document.getElementById('vidura-workspace'),dockToggle=document.getElementById('vidura-dock-toggle');
const stateLabel=document.getElementById('vidura-audio-state'),search=document.getElementById('vidura-search');
const verseIndex=document.getElementById('vidura-verse-index');
const readerToolbar=document.querySelector(".vidura-reader-toolbar");
let readerView=new URLSearchParams(location.search).get("mode")==="full"?"full":"study";
const state={partSequenceActive:false,scrollTarget:null,lastHighlightedPart:-1,verses:[],script:'dev',audioReady:false,fullReady:false,raf:0,objectId:0,token:0,part:0,playParts:[],sequence:[],queueIndex:0,fullRepeatsLeft:0};
function escapeHtml(t){return String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function highlight(text,term){const s=String(text??'');if(!term)return escapeHtml(s);const i=s.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());if(i<0)return escapeHtml(s);return escapeHtml(s.slice(0,i))+'<mark>'+escapeHtml(s.slice(i,i+term.length))+'</mark>'+escapeHtml(s.slice(i+term.length));}

function invocation(v){
 if(v.isPrayer&&v.prayerNumber===1)return '<div class="vidura-section-invocation"><div lang="sa">॥ प्रार्थना ॥</div><div class="vidura-invocation-iast">|| prārthanā ||</div></div>';
 if(v.verse_number===1)return '<div class="vidura-section-invocation"><div lang="sa">॥ अथ विदुरनीतिः ॥</div><div class="vidura-invocation-iast">|| atha viduranītiḥ ||</div></div>';
 return '';
}
function fullCard(v,term){
 const language=state.script==='kn'?'kn':'en';
 const script=v.reading[state.script].map(line=>highlight(line,term)).join('\n');
 const iast=v.reading.iast.map(line=>highlight(line,term)).join('\n');
 const label=verseLabel(v);
 return '<article class="vidura-card vidura-full-card" id="vidura-verse-'+v.verse_number+'">'+invocation(v)+
 '<div class="vidura-card-head"><h2>'+escapeHtml(label)+' · '+escapeHtml(v.theme)+'</h2><button type="button" class="vidura-start-here" data-vidura-start="'+v.verse_number+'" aria-label="Start chanting at '+escapeHtml(label)+'">Start here</button></div>'+
 '<div class="vidura-full-reading"><div class="vidura-script" lang="'+(state.script==='kn'?'kn':'sa')+'">'+script+'</div><div class="vidura-iast">'+iast+'</div></div>'+
 '<section class="vidura-full-meaning"><h3>'+(language==='kn'?'ಸರಳ ಅರ್ಥ':'Simple meaning')+'</h3><p class="vidura-meaning">'+highlight(v.meaning[language],term)+'</p></section>'+
 '<details class="vidura-details vidura-full-deeper" data-detail-id="vidura-deep-'+v.verse_number+'"><summary>'+(language==='kn'?'ಆಳವಾದ ಅರ್ಥ':'Deeper meaning')+'</summary><div class="vidura-details-body"><p>'+highlight(v.deeper_meaning[language],term)+'</p></div></details></article>';
}
function render(){
 const term=search.value.trim();
 const opened=new Set(Array.from(root.querySelectorAll('details[data-detail-id][open]')).map(d=>d.dataset.detailId));
 root.innerHTML='';
 updateIndexSelection();
 const full=readerView==='full';
 root.classList.toggle('vidura-full-list',full);
 root.setAttribute('aria-live',full?'off':'polite');
 workspace.classList.toggle('vidura-reading-full',full);
 const note=document.getElementById('vidura-full-note');
 if(note)note.hidden=!full;
 document.querySelectorAll('[data-vidura-view]').forEach(link=>{
  if(link.dataset.viduraView===readerView)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 });
 if(full){
  root.innerHTML=state.verses.map(v=>fullCard(v,term)).join('');
  root.querySelectorAll('[data-vidura-start]').forEach(button=>button.addEventListener('click',()=>{
   const chosen=button.dataset.viduraStart;
   rangeFrom.value=chosen;
   if(Number(rangeTo.value)<Number(chosen))rangeTo.value=chosen;
   beginRange();
  }));
 }else{
  const v=verse();
  if(v){
   const language=state.script==='kn'?'kn':'en';
   const script=v.reading[state.script].map(line=>highlight(line,term)).join('\n');
   const iast=v.reading.iast.map(line=>highlight(line,term)).join('\n');
   const label=verseLabel(v);
   const card=document.createElement('article');
   card.className='vidura-card vidura-study-card';
   card.id='vidura-verse-'+v.verse_number;
   card.innerHTML=invocation(v)+
    '<div class="vidura-card-head"><h2>'+escapeHtml(label)+' · '+escapeHtml(v.theme)+'</h2>'+'<span class="vidura-verse-actions verse-chant-actions" role="group" aria-label="Verse chanting actions">'+'<button type="button" class="vidura-chant-here" data-vidura-action="full">▶ Chant here</button>'+'<button type="button" class="vidura-chant-parts" data-vidura-action="parts">▶ Play all phrases</button>'+'<button type="button" class="vidura-chant-stop" data-vidura-action="stop" disabled>■ Stop</button></span></div>'+
    '<div class="vidura-verse-top"><div class="vidura-script-panel"><h3>Śloka · '+(state.script==='kn'?'ಕನ್ನಡ':'देवनागरी')+' + IAST</h3><p class="vidura-script" lang="'+(state.script==='kn'?'kn':'sa')+'">'+script+'</p><p class="vidura-iast">'+iast+'</p>'+
    '<section class="vidura-inline-meaning"><h3>'+(language==='kn'?'ಸರಳ ಅರ್ಥ':'Overall meaning')+'</h3><p class="vidura-meaning">'+highlight(v.meaning[language],term)+'</p>'+
    '<details class="vidura-details" data-detail-id="vidura-meaning-'+v.verse_number+'"><summary>'+(language==='kn'?'ಆಳವಾದ ಅರ್ಥ ಮತ್ತು ಸಂದೇಶ':'Meaning & deeper significance')+'</summary><div class="vidura-details-body"><p>'+highlight(v.deeper_meaning[language],term)+'</p></div></details></section></div>'+
    '<section class="vidura-inline-chant" data-chant-slot="'+v.verse_number+'"><div class="vidura-inline-chant-head"><strong>'+(language==='kn'?'ಪದಗುಚ್ಛದ ಅರ್ಥ':'Phrase-by-phrase')+'</strong><span>'+v.practice.length+' '+(language==='kn'?'ಭಾಗಗಳು':'phrases')+'</span></div></section></div>';
   root.appendChild(card);
   mountPartPicker();
  }
 }
 root.querySelectorAll('details[data-detail-id]').forEach(d=>{if(opened.has(d.dataset.detailId))d.open=true;});
 if(!root.children.length)root.innerHTML='<p class="vidura-foot">No matching ślokas.</p>';
 syncVerseTransport();
 window.VediniKannadaIAST?.enhance();
}
function verseLabel(v){return v.isPrayer?'Prārthanā '+v.prayerNumber:'Śloka '+v.verse_number;}
function updateIndexSelection(){const v=verse();const n=state.verses.findIndex(x=>String(x.verse_number)===verseSelect.value);const prev=document.getElementById('vidura-prev-verse'),forward=document.getElementById('vidura-next-verse'),count=document.getElementById('vidura-verse-position');if(prev)prev.disabled=n<=0;if(forward)forward.disabled=n>=state.verses.length-1;if(count)count.textContent=(v?verseLabel(v):'')+' · '+(n+1)+' of '+state.verses.length;const title=document.getElementById('vidura-player-selection');if(title&&v)title.textContent=verseLabel(v)+' · '+v.theme;}
function highlightCurrentVerse(active){document.querySelectorAll('.vidura-card.chanting-active').forEach(el=>{el.classList.remove('chanting-active');el.removeAttribute('data-chanting');});if(!active)return;const card=document.getElementById('vidura-verse-'+verseSelect.value);if(card){card.classList.add('chanting-active');card.setAttribute('data-chanting','true');}}
function scrollToNewVerse(){const el=readerView==="full"?document.getElementById("vidura-verse-"+verseSelect.value):verseIndex;if(el)el.scrollIntoView({block:"start",behavior:"auto"});}
function verse(){return state.verses.find(v=>String(v.verse_number)===verseSelect.value);}
function publishedAudioRoot(){return Number(verseSelect.value)<=2?'../audio/vidura/':'../audio/vidura/candidates/';}
function fullPath(){const v=verse();if(v?.isPrayer)return '../audio/vidura/candidates/prarthana-'+v.prayerNumber+'-full.mp3';return publishedAudioRoot()+'sloka-'+String(verseSelect.value).padStart(3,'0')+'-full.mp3';}
function clipPath(i){const v=verse();if(v?.isPrayer)return '../audio/vidura/candidates/prarthana-'+v.prayerNumber+'-part-'+String(i+1).padStart(2,'0')+'.mp3';const path=publishedAudioRoot()+'sloka-'+String(verseSelect.value).padStart(3,'0')+'-part-'+String(i+1).padStart(2,'0')+'.mp3';return i===2&&Number(verseSelect.value)<=2?path+'?revision=part3-onset-repair-20261030':path;}
function repeatCount(){return Math.max(1,Number(repeats.value)||1);}
function applyChantSpeed(){
 const value=Number(speed.value);
 const rate=Number.isFinite(value)?Math.max(.50,Math.min(1.25,value)):.75;
 if('preservesPitch' in audio)audio.preservesPitch=true;
 if('webkitPreservesPitch' in audio)audio.webkitPreservesPitch=true;
 audio.defaultPlaybackRate=rate;
 audio.playbackRate=rate;
 speedLabel.textContent=rate.toFixed(2)+'×';
 return rate;
}
function clearFocus(){document.querySelectorAll('.vidura-phrase.active,.vidura-part.active').forEach(el=>el.classList.remove('active'));}
function focusPart(i){const moved=i!==state.lastHighlightedPart;clearFocus();state.lastHighlightedPart=i;highlightCurrentVerse(true);document.querySelectorAll('[data-phrase="'+i+'"][data-verse="'+verseSelect.value+'"]').forEach(el=>el.classList.add('active'));const btn=partPicker.querySelector('[data-part="'+i+'"]');if(btn){const card=btn.closest('.vidura-part');card.classList.add('active');if(moved&&state.queueIndex===1&&state.sequence.length>0)card.scrollIntoView({block:'nearest',behavior:'auto'});}}
function mountPartPicker(){const slot=root.querySelector('[data-chant-slot="'+verseSelect.value+'"]');if(slot){slot.querySelector('.vidura-inline-chant-placeholder')?.remove();slot.appendChild(partPicker);}}
// Allocate existing source-word glosses to chanting portions in text order.
// Use relative character position so sandhi and spellings in parentheses do
// not silently discard words. Editorial phrase boundaries merit later review.
// Each component is mapped to an explicit chanting phrase in the verse data.
// Never estimate boundaries from text lengths: sandhi and repeated words make
// that guess drop or misplace words (e.g. vidyā in śloka 1).
function wordGroupsForParts(v){
 const words=v.word_by_word||[];
 const used=new Set();
 return (v.practice||[]).map((part,index)=>{
  const indices=part.component_indices;
  if(!Array.isArray(indices)){
   console.error('Missing word mapping',v.verse_number,index);
   return [];
  }
  return indices.map(i=>{
   if(!Number.isInteger(i)||i<0||i>=words.length||used.has(i)){
    console.error('Invalid or repeated word mapping',v.verse_number,index,i);
    return null;
   }
   used.add(i);
   return words[i];
  }).filter(Boolean);
 });
}
function partGloss(words,language){
 return words.map(w=>String(w[language]||"").replace(/\s*\([^)]*\)/g,"").trim()).filter(Boolean).join(" · ");
}
function partWordGrid(words,language){
 if(!words.length)return '<p class="vidura-part-gloss">Word analysis is being reviewed.</p>';
 return '<div class="vidura-part-word-grid" role="list">'+words.map(w=>'<div class="vidura-part-word" role="listitem"><span><b>'+escapeHtml(w[state.script]||w.dev)+'</b><small>'+escapeHtml(w.iast)+'</small></span><span>'+escapeHtml(w[language])+'</span></div>').join('')+'</div>';
}

function renderParts(){
 const v=verse();if(!v)return;
 mountPartPicker();
 const opened=new Set(Array.from(partPicker.querySelectorAll('details[data-detail-id][open]')).map(d=>d.dataset.detailId));
 const language=state.script==='kn'?'kn':'en',groups=wordGroupsForParts(v);
 const term=search.value.trim();
 partPicker.innerHTML=v.practice.map((p,i)=>{
  const meaning=p.meaning?.[language]||partGloss(groups[i],language);
  const detailId='vidura-phrase-'+v.verse_number+'-'+i;
  return '<div class="vidura-part vidura-study-phrase" data-verse="'+v.verse_number+'">'+
   '<button type="button" class="vidura-phrase-audio" data-part="'+i+'" '+(state.playParts[i]?'':'disabled')+' aria-label="Listen to '+verseLabel(v)+', phrase '+(i+1)+'" title="Listen to phrase">♪</button>'+
   '<details class="name-details compact-name-row vidura-part-meaning" data-detail-id="'+detailId+'"><summary>'+
    '<span class="vidura-phrase-summary-grid name-summary-grid"><span class="vidura-phrase-identity name-identity-inline">'+
    '<span class="name-number">'+(i+1)+'.</span><span class="name-written" lang="'+(state.script==='kn'?'kn':'sa')+'">'+highlight(p[state.script],term)+'</span>'+
    '<span class="name-roman">'+highlight(p.iast,term)+'</span></span>'+
    '<span class="name-essence">'+highlight(meaning,term)+'</span></span></summary>'+
   '<div class="study-inner vidura-part-meaning-body"><h4>'+(language==='kn'?'ಪದ ಪದದ ಅರ್ಥ':'Word by word')+'</h4>'+partWordGrid(groups[i],language)+'</div></details></div>';
 }).join('');
 partPicker.querySelectorAll('details[data-detail-id]').forEach(d=>{if(opened.has(d.dataset.detailId))d.open=true;});
 partPicker.querySelectorAll('[data-part]').forEach(b=>b.addEventListener('click',()=>startAudio(Number(b.dataset.part))));
 window.VediniKannadaIAST?.enhance();
}
async function selectRecording(){const id=++state.objectId;state.token++;audio.pause();audio.removeAttribute('src');audio.load();clearFocus();state.lastHighlightedPart=-1;state.audioReady=false;state.fullReady=false;state.playParts=[];state.sequence=[];state.queueIndex=0;play.disabled=true;pause.disabled=true;stop.disabled=true;next.disabled=true;stateLabel.textContent='Checking recordings…';const v=verse();if(!v)return;
if(v.verse_number!==19&&!v.isPrayer){state.fullReady=true;state.playParts=Array(v.practice.length).fill(true);state.audioReady=true;play.disabled=false;next.disabled=false;stateLabel.textContent='Full śloka ready · Practice '+v.practice.length+'/'+v.practice.length+' clips ready';renderParts();syncVerseTransport();return;}
await Promise.all([fetch(fullPath(),{method:'HEAD',cache:'no-store'}).then(response=>{if(id===state.objectId)state.fullReady=response.ok;}).catch(()=>{}),...v.practice.map(async(p,i)=>{try{const response=await fetch(clipPath(i),{method:'HEAD',cache:'no-store'});if(response.ok&&id===state.objectId)state.playParts[i]=true;}catch(_){}})]);
if(id!==state.objectId)return;state.audioReady=state.playParts.length>0&&state.playParts.every(Boolean);play.disabled=modeSelect.value==='full'?!state.fullReady:!state.audioReady;next.disabled=false;syncVerseTransport();stateLabel.textContent='Full śloka '+(state.fullReady?'ready':'pending')+' · Practice '+state.playParts.filter(Boolean).length+'/'+state.playParts.length+' clips ready';renderParts();}
function playbackQueue(single){const indices=single===undefined?Array.from({length:verse()?.practice.length||0},(_,i)=>i):[single];return indices.flatMap(i=>Array.from({length:repeatCount()},()=>i));}
function syncPlayerProgress(){
 const bar=document.getElementById('vidura-progressbar'),fill=document.getElementById('vidura-progress-fill');
 const detail=document.getElementById('vidura-live-detail');
 if(!bar||!fill||!detail)return;
 const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0;
 const fraction=duration?Math.min(1,Math.max(0,audio.currentTime/duration)):0;
 let amount=0,caption='Ready to chant';
 if(state.sequence.length){
  const total=state.sequence.length;
  amount=Math.max(0,Math.min(1,(Math.max(0,state.queueIndex-1)+fraction)/total));
  caption='Part '+(state.part+1)+' · '+Math.min(state.queueIndex,total)+' of '+total;
 }else if(state.fullRepeatsLeft>0){
  const total=repeatCount();
  amount=Math.max(0,Math.min(1,(total-state.fullRepeatsLeft+fraction)/total));
  caption='Full śloka · '+(total-state.fullRepeatsLeft+1)+' of '+total;
 }
 if(!state.sequence.length&&state.fullRepeatsLeft===0&&/(Chanting complete|Full śloka complete|Chanting range complete)/.test(stateLabel.textContent)){amount=1;caption='Complete';}
 const percentage=Math.round(amount*100);
 bar.setAttribute('aria-valuenow',String(percentage));
 fill.style.width=percentage+'%';
 detail.textContent=caption;
}
function syncVerseTransport(){
 const active=!audio.paused&&!audio.ended&&!!audio.currentSrc;
 const hasRecording=!!audio.getAttribute("src")&&!audio.ended;
 const parts=state.partSequenceActive||state.sequence.length>0;
 root.querySelectorAll(".vidura-study-card").forEach(card=>card.classList.toggle("chanting-reading-active",active));
 root.querySelectorAll('[data-vidura-start]').forEach(button=>button.classList.toggle('is-playing',active&&button.dataset.viduraStart===verseSelect.value));
 root.querySelectorAll('.vidura-study-card .vidura-verse-actions').forEach(actions=>{
  const full=actions.querySelector('.vidura-chant-here'),all=actions.querySelector('.vidura-chant-parts'),stopButton=actions.querySelector('.vidura-chant-stop');
  if(full){full.disabled=!state.fullReady;full.classList.toggle('chanting',active&&!parts);full.setAttribute('aria-pressed',String(active&&!parts));}
  if(all){all.disabled=!state.audioReady;all.classList.toggle('chanting',active&&parts);all.setAttribute('aria-pressed',String(active&&parts));}
  if(stopButton)stopButton.disabled=!hasRecording;
 });
 syncPlayerProgress();
}
// Use the established player rather than creating another audio element.
root.addEventListener('click',event=>{
 const button=event.target.closest('[data-vidura-action]');
 if(!button)return;
 event.preventDefault();
 const action=button.dataset.viduraAction;
 if(action==='stop'){stopAudio();return;}
 if(action==='full'){
  if(!state.fullReady){stateLabel.textContent='Full śloka recording unavailable';return;}
  startAudio(undefined,false,false);return;
 }
 if(action==='parts'){
  if(!state.audioReady){stateLabel.textContent='Phrase recordings unavailable';return;}
  startAudio(undefined,false,true);
 }
});
function stopAudio(){state.partSequenceActive=false;rangePlaying=false;highlightCurrentVerse(false);state.token++;audio.pause();audio.removeAttribute('src');audio.load();state.sequence=[];state.queueIndex=0;state.fullRepeatsLeft=0;clearFocus();state.lastHighlightedPart=-1;pause.disabled=true;stop.disabled=true;next.disabled=!(state.fullReady||state.playParts.some(Boolean));pause.querySelector('.dock-button-label').textContent='Pause';stateLabel.textContent=(state.fullReady||state.audioReady)?'Stopped · Ready to chant':'Recording pending · Generate with Vāgdhenu';syncVerseTransport();}
async function nextClip(token){if(token!==state.token)return;if(state.queueIndex>=state.sequence.length){pause.disabled=true;stop.disabled=true;clearFocus();stateLabel.textContent='Chanting complete';highlightCurrentVerse(false);state.partSequenceActive=false;audio.pause();syncVerseTransport();if(rangePlaying)await advanceRange();return;}const i=state.sequence[state.queueIndex++];state.part=i;audio.src=clipPath(i);focusPart(i);stateLabel.textContent='Playing part '+(i+1)+' · '+state.queueIndex+'/'+state.sequence.length;applyChantSpeed();highlightCurrentVerse(true);try{await audio.play();syncVerseTransport();}catch(_){if(token===state.token){stopAudio();stateLabel.textContent='Audio unavailable or playback blocked';}}}
async function startAudio(single,continuing=false,forceParts=false){if(single!==undefined&&!state.playParts[single])return;if(single===undefined&&(!forceParts&&modeSelect.value==='full')&&!state.fullReady)return;if((forceParts||modeSelect.value==='practice')&&!state.audioReady)return;stopAudio();rangePlaying=continuing;state.partSequenceActive=forceParts;if(single===undefined&&!forceParts&&modeSelect.value==='full'){state.fullRepeatsLeft=repeatCount();audio.src=fullPath();applyChantSpeed();pause.disabled=false;stop.disabled=false;next.disabled=false;stateLabel.textContent='Playing full śloka · 1/'+repeatCount();highlightCurrentVerse(true);try{await audio.play();syncVerseTransport();}catch(_){stopAudio();stateLabel.textContent='Full śloka recording unavailable';}return;}state.sequence=playbackQueue(single);state.queueIndex=0;const token=state.token;pause.disabled=false;stop.disabled=false;next.disabled=false;await nextClip(token);}
document.querySelectorAll('[data-script]').forEach(b=>b.addEventListener('click',()=>{state.script=b.dataset.script;document.querySelectorAll('[data-script]').forEach(x=>{x.classList.toggle('chosen',x===b);x.setAttribute('aria-pressed',String(x===b));});render();renderParts();}));
async function beginRange(){const start=Number(rangeFrom.value),end=autoNext?.checked===false?start:Number(rangeTo.value);if(start>end){stateLabel.textContent='Choose an ending śloka after the starting śloka';return;}if(Number(verseSelect.value)!==start){stopAudio();verseSelect.value=String(start);render();await selectRecording();scrollToNewVerse();}if(modeSelect.value==='full'?!state.fullReady:!state.audioReady){stateLabel.textContent='Recording pending for '+verseLabel(verse());return;}await startAudio(undefined,Boolean(autoNext?.checked!==false&&end>start));}
async function advanceRange(){
 if(!rangePlaying)return;
 const end=Number(rangeTo.value),skipped=[];
 let cursor=Number(verseSelect.value);
 while(cursor<end){
  const target=state.verses.find(v=>v.verse_number>cursor&&v.verse_number<=end);
  if(!target)break;
  cursor=target.verse_number;
  verseSelect.value=String(cursor);
  render();
  await selectRecording();
  scrollToNewVerse();
  if(modeSelect.value==='full'?state.fullReady:state.audioReady){
   await startAudio(undefined,true);
   if(skipped.length)stateLabel.textContent+=' · Skipped unavailable: '+skipped.join(', ');
   return;
  }
  skipped.push(verseLabel(target));
 }
 rangePlaying=false;
 stateLabel.textContent='Chanting range complete'+(skipped.length?' · Unavailable: '+skipped.join(', '):'');
}
play.addEventListener('click',beginRange);
rangeFrom.addEventListener('change',()=>{if(Number(rangeFrom.value)>Number(rangeTo.value))rangeTo.value=rangeFrom.value;stopAudio();});
rangeTo.addEventListener('change',()=>{if(Number(rangeTo.value)<Number(rangeFrom.value))rangeFrom.value=rangeTo.value;stopAudio();});
pause.addEventListener('click',()=>{if(audio.paused){audio.play().then(()=>{pause.querySelector('.dock-button-label').textContent='Pause';syncVerseTransport();}).catch(()=>{stateLabel.textContent='Playback unavailable';});}else{audio.pause();pause.querySelector('.dock-button-label').textContent='Resume';syncVerseTransport();}});
stop.addEventListener('click',stopAudio);
async function navigateVerse(delta,autoplay=false){const index=state.verses.findIndex(v=>String(v.verse_number)===verseSelect.value);const target=state.verses[index+delta];if(!target)return;stopAudio();verseSelect.value=String(target.verse_number);render();await selectRecording();updateIndexSelection();scrollToNewVerse();if(autoplay&&(modeSelect.value==='full'?state.fullReady:state.audioReady))await startAudio();}
next.addEventListener('click',()=>navigateVerse(1,false));
document.getElementById('vidura-prev-verse').addEventListener('click',()=>navigateVerse(-1,false));
document.getElementById('vidura-next-verse').addEventListener('click',()=>navigateVerse(1,false));

function setReaderView(mode,updateUrl=true){
 const nextView=mode==='full'?'full':'study';
 const changed=readerView!==nextView;
 if(changed)stopAudio();
 readerView=nextView;
 if(nextView==='full'&&modeSelect.value!=='full'){
  modeSelect.value='full';
  syncModeButtons();
  play.disabled=!state.fullReady;
 }
 if(updateUrl){
  const url=new URL(location.href);
  url.searchParams.set('mode',nextView);
  history.pushState({mode:nextView},'',url.pathname+url.search+url.hash);
 }
 render();
 renderParts();
}
document.querySelectorAll('[data-vidura-view]').forEach(link=>link.addEventListener('click',event=>{
 if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 setReaderView(link.dataset.viduraView);
}));
window.addEventListener('popstate',()=>setReaderView(new URLSearchParams(location.search).get('mode'),false));
function measureReaderToolbar(){
 if(readerToolbar)workspace.style.setProperty('--vidura-toolbar-height',Math.ceil(readerToolbar.getBoundingClientRect().height)+'px');
}
if(readerToolbar){
 measureReaderToolbar();
 if('ResizeObserver' in window)new ResizeObserver(measureReaderToolbar).observe(readerToolbar);
 window.addEventListener('resize',measureReaderToolbar,{passive:true});
}

function setDockCollapsed(collapsed){dock.classList.toggle('is-collapsed',collapsed);workspace.classList.toggle('dock-collapsed',collapsed);dockToggle.setAttribute('aria-expanded',String(!collapsed));dockToggle.querySelector('.dock-arrow').textContent=collapsed?'▸':'◂';dockToggle.querySelector('.dock-toggle-label').textContent=collapsed?'Settings':window.matchMedia('(max-width:620px)').matches?'Close settings':'Collapse';}
dockToggle.addEventListener('click',()=>setDockCollapsed(!dock.classList.contains('is-collapsed')));
if(window.matchMedia('(max-width:620px)').matches)setDockCollapsed(true);
audio.addEventListener('timeupdate',syncPlayerProgress);
audio.addEventListener('loadedmetadata',syncPlayerProgress);
audio.addEventListener('ended',()=>{if(modeSelect.value==='full'&&state.sequence.length===0){if(state.fullRepeatsLeft>1){state.fullRepeatsLeft--;audio.currentTime=0;applyChantSpeed();stateLabel.textContent='Repeating full śloka · '+(repeatCount()-state.fullRepeatsLeft+1)+'/'+repeatCount();audio.play().catch(()=>{stopAudio();stateLabel.textContent='Full śloka recording unavailable';});}else{state.fullRepeatsLeft=0;pause.disabled=true;stop.disabled=true;stateLabel.textContent='Full śloka complete';highlightCurrentVerse(false);syncVerseTransport();if(rangePlaying)advanceRange();}}else nextClip(state.token);});
verseSelect.addEventListener('change',()=>{stopAudio();render();selectRecording();scrollToNewVerse();});
function syncModeButtons(){
 dock.querySelectorAll('[data-vidura-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.viduraMode===modeSelect.value)));
}
dock.querySelectorAll('[data-vidura-mode]').forEach(button=>button.addEventListener('click',()=>{
 if(modeSelect.value===button.dataset.viduraMode)return;
 modeSelect.value=button.dataset.viduraMode;
 modeSelect.dispatchEvent(new Event('change',{bubbles:true}));
}));
modeSelect.addEventListener('change',()=>{stopAudio();repeats.disabled=false;play.disabled=modeSelect.value==='full'?!state.fullReady:!state.audioReady;syncModeButtons();});
if(autoNext)autoNext.addEventListener('change',()=>{rangeTo.disabled=!autoNext.checked;stopAudio();});
syncModeButtons();
repeats.addEventListener('change',()=>{stateLabel.textContent='Repeat '+repeatCount()+'× · '+(modeSelect.value==='full'?'whole śloka':'each part');});
// No synthesized accompaniment; recitation recordings only.
// Apply the selected speed immediately while audio is playing, not only on release.
speed.addEventListener('input',applyChantSpeed);
speed.addEventListener('change',applyChantSpeed);
applyChantSpeed();
search.addEventListener('input',()=>{const q=search.value.trim().toLocaleLowerCase();if(q){const hit=state.verses.find(v=>[v.theme,...Object.values(v.reading).flat(),...Object.values(v.meaning),...Object.values(v.deeper_meaning),...v.word_by_word.flatMap(w=>Object.values(w)),...v.practice.flatMap(p=>Object.values(p))].join(' ').toLocaleLowerCase().includes(q));if(hit&&String(hit.verse_number)!==verseSelect.value){stopAudio();verseSelect.value=String(hit.verse_number);render();selectRecording();return;}}render();});
repeats.disabled=false;
Promise.all([fetch('../data/vidura/prarthana.json').then(r=>{if(!r.ok)throw Error('Prārthanā data');return r.json();}),...['bundle-001-013.json','bundle-014-025.json'].map(file=>fetch('../data/vidura/verses/'+file+'?v=20261123-vidura-005-meaning').then(r=>{if(!r.ok)throw Error('Verse bundle '+file);return r.json();}))]).then(([prarthana,...bundles])=>{
const parts=[
[['व्यासाय विष्णुरूपाय','vyāsāya viṣṇurūpāya'],['व्यासरूपाय विष्णवे','vyāsarūpāya viṣṇave'],['नमो वै ब्रह्मनिधये','namo vai brahmanidhaye'],['वासिष्ठाय नमो नमः','vāsiṣṭhāya namo namaḥ']],
[['नारायणं नमस्कृत्य','nārāyaṇaṃ namaskṛtya'],['नरं चैव नरोत्तमम्','naraṃ caiva narottamam'],['देवीं सरस्वतीं व्यासं','devīṃ sarasvatīṃ vyāsaṃ'],['ततो जयमुदीरयेत्','tato jayamudīrayet']]
];
const prayerKannada=[
{lines:['ವ್ಯಾಸಾಯ ವಿಷ್ಣುರೂಪಾಯ ವ್ಯಾಸರೂಪಾಯ ವಿಷ್ಣವೇ ।','ನಮೋ ವೈ ಬ್ರಹ್ಮನಿಧಯೇ ವಾಸಿಷ್ಠಾಯ ನಮೋ ನಮಃ ॥'],parts:['ವ್ಯಾಸಾಯ ವಿಷ್ಣುರೂಪಾಯ','ವ್ಯಾಸರೂಪಾಯ ವಿಷ್ಣವೇ','ನಮೋ ವೈ ಬ್ರಹ್ಮನಿಧಯೇ','ವಾಸಿಷ್ಠಾಯ ನಮೋ ನಮಃ']},
{lines:['ನಾರಾಯಣಂ ನಮಸ್ಕೃತ್ಯ ನರಂ ಚೈವ ನರೋತ್ತಮಮ್ ।','ದೇವೀಂ ಸರಸ್ವತೀಂ ವ್ಯಾಸಂ ತತೋ ಜಯಮುದೀರಯೇತ್ ॥'],parts:['ನಾರಾಯಣಂ ನಮಸ್ಕೃತ್ಯ','ನರಂ ಚೈವ ನರೋತ್ತಮಮ್','ದೇವೀಂ ಸರಸ್ವತೀಂ ವ್ಯಾಸಂ','ತತೋ ಜಯಮುದೀರಯೇತ್']}
];
const prayerWordComponents=[
 [
  {dev:'व्यासाय',iast:'vyāsāya',en:'To Vyāsa',kn:'ವ್ಯಾಸರಿಗೆ'},
  {dev:'विष्णुरूपाय',iast:'viṣṇurūpāya',en:'Who has the form of Viṣṇu',kn:'ವಿಷ್ಣುವಿನ ರೂಪವುಳ್ಳವರಿಗೆ'},
  {dev:'व्यासरूपाय',iast:'vyāsarūpāya',en:'Who has the form of Vyāsa',kn:'ವ್ಯಾಸನ ರೂಪವುಳ್ಳವರಿಗೆ'},
  {dev:'विष्णवे',iast:'viṣṇave',en:'To Viṣṇu',kn:'ವಿಷ್ಣುವಿಗೆ'},
  {dev:'नमः (नमो)',iast:'namaḥ (namo)',en:'Salutations',kn:'ನಮಸ್ಕಾರ'},
  {dev:'वै',iast:'vai',en:'Indeed',kn:'ನಿಶ್ಚಯವಾಗಿಯೂ'},
  {dev:'ब्रह्मनिधये',iast:'brahmanidhaye',en:'To the treasury of sacred wisdom',kn:'ಪವಿತ್ರ ಜ್ಞಾನದ ನಿಧಿಗೆ'},
  {dev:'वासिष्ठाय',iast:'vāsiṣṭhāya',en:'To the descendant of Vasiṣṭha',kn:'ವಸಿಷ್ಠ ವಂಶಸ್ಥರಿಗೆ'},
  {dev:'नमः',iast:'namaḥ',en:'Salutations',kn:'ನಮಸ್ಕಾರ'},
  {dev:'नमः',iast:'namaḥ',en:'Salutations',kn:'ನಮಸ್ಕಾರ'}
 ],
 [
  {dev:'नारायणम्',iast:'nārāyaṇam',en:'To Nārāyaṇa',kn:'ನಾರಾಯಣನಿಗೆ'},
  {dev:'नमस्कृत्य',iast:'namaskṛtya',en:'Having offered reverence',kn:'ನಮಸ್ಕರಿಸಿ'},
  {dev:'नरम्',iast:'naram',en:'To Nara',kn:'ನರನಿಗೆ'},
  {dev:'च एव (चैव)',iast:'ca eva (caiva)',en:'And indeed',kn:'ಮತ್ತು ನಿಜವಾಗಿಯೂ'},
  {dev:'नरोत्तमम्',iast:'narottamam',en:'The foremost among people',kn:'ನರೋತ್ತಮನಿಗೆ'},
  {dev:'देवीम्',iast:'devīm',en:'To the Goddess',kn:'ದೇವಿಗೆ'},
  {dev:'सरस्वतीम्',iast:'sarasvatīm',en:'To Sarasvatī',kn:'ಸರಸ್ವತಿಗೆ'},
  {dev:'व्यासम्',iast:'vyāsam',en:'To Vyāsa',kn:'ವ್ಯಾಸರಿಗೆ'},
  {dev:'ततः',iast:'tataḥ',en:'Thereafter',kn:'ಅನಂತರ'},
  {dev:'जयम्',iast:'jayam',en:'The Jaya (Mahābhārata)',kn:'ಜಯ ಎಂಬ ಮಹಾಭಾರತವನ್ನು'},
  {dev:'उदीरयेत्',iast:'udīrayet',en:'One should recite',kn:'ಪಠಿಸಬೇಕು'}
 ]
];
const prayerWordGroups=[[[0,1],[2,3],[4,5,6],[7,8,9]],[[0,1],[2,3,4],[5,6,7],[8,9,10]]];
const prayerMeanings=[
 [{en:'To Vyāsa, who has the form of Viṣṇu.',kn:'ವಿಷ್ಣುಸ್ವರೂಪಿಯಾದ ವ್ಯಾಸರಿಗೆ.'},
  {en:'To Viṣṇu, who has the form of Vyāsa.',kn:'ವ್ಯಾಸಸ್ವರೂಪಿಯಾದ ವಿಷ್ಣುವಿಗೆ.'},
  {en:'Salutations to the treasury of sacred wisdom.',kn:'ಪವಿತ್ರ ಜ್ಞಾನದ ನಿಧಿಗೆ ನಮಸ್ಕಾರ.'},
  {en:'Repeated salutations to the descendant of Vasiṣṭha.',kn:'ವಸಿಷ್ಠ ವಂಶಸ್ಥರಿಗೆ ಮತ್ತೆ ಮತ್ತೆ ನಮಸ್ಕಾರ.'}],
 [{en:'Having bowed to Nārāyaṇa.',kn:'ನಾರಾಯಣನಿಗೆ ನಮಸ್ಕರಿಸಿ.'},
  {en:'And to Nara, the best among people.',kn:'ಮತ್ತು ನರೋತ್ತಮನಾದ ನರನಿಗೆ.'},
  {en:'To the Goddess Sarasvatī and to Vyāsa.',kn:'ಸರಸ್ವತೀ ದೇವಿಗೆ ಮತ್ತು ವ್ಯಾಸರಿಗೆ.'},
  {en:'Then one should recite the Jaya (Mahābhārata).',kn:'ಅನಂತರ ಜಯ ಎಂಬ ಮಹಾಭಾರತವನ್ನು ಪಠಿಸಬೇಕು.'}]
];
const prayers=prarthana.verses.map((p,i)=>({
id:p.id,verse_number:i-1,prayerNumber:i+1,isPrayer:true,theme:p.title,
reading:{dev:p.dev,iast:p.iast,kn:prayerKannada[i].lines},
meaning:{en:i===0?'Salutations to Vyāsa, who bears the form of Viṣṇu, and to Viṣṇu, who bears the form of Vyāsa. Repeated salutations to the descendant of Vasiṣṭha, a treasury of sacred wisdom.':'Having bowed to Nārāyaṇa, to Nara, the noblest of people, to Goddess Sarasvatī and to Vyāsa, one should then recite Jaya, the Mahābhārata.',kn:i===0?'ವಿಷ್ಣುವಿನ ರೂಪವಾದ ವ್ಯಾಸರಿಗೆ, ವ್ಯಾಸರ ರೂಪವಾದ ವಿಷ್ಣುವಿಗೆ ನಮಸ್ಕಾರ. ಪವಿತ್ರ ಜ್ಞಾನದ ನಿಧಿಯಾದ ವಸಿಷ್ಠ ವಂಶಸ್ಥರಿಗೆ ಪುನಃ ಪುನಃ ನಮಸ್ಕಾರ.':'ನಾರಾಯಣನಿಗೂ, ನರೋತ್ತಮನಾದ ನರನಿಗೂ, ದೇವಿ ಸರಸ್ವತಿಗೂ, ವ್ಯಾಸರಿಗೂ ನಮಸ್ಕರಿಸಿ, ಅನಂತರ ಜಯವೆಂಬ ಮಹಾಭಾರತವನ್ನು ಪಠಿಸಬೇಕು.'},
deeper_meaning:{en:i===0?'The prayer honors Vyāsa as an embodiment of Viṣṇu and a keeper of sacred knowledge. It reminds the student that wisdom comes through a lineage of teachers and calls for humility, attentive listening, and the willingness to bring what is learned into daily conduct.':'Before beginning a sacred narrative, the reciter bows to Nārāyaṇa, Nara, Sarasvatī, and Vyāsa. This is an invitation to approach learning with reverence: seek clarity in speech and thought, listen with discrimination, and reflect on the teachings before putting them into action.',kn:i===0?'ಈ ಪ್ರಾರ್ಥನೆಯಲ್ಲಿ ವ್ಯಾಸರನ್ನು ವಿಷ್ಣುವಿನ ಸ್ವರೂಪವೆಂದು, ಪವಿತ್ರ ಜ್ಞಾನದ ನಿಧಿಯೆಂದು ಗೌರವಿಸಲಾಗಿದೆ. ಜ್ಞಾನವು ಗುರುಪರಂಪರೆಯ ಮೂಲಕ ಬರುತ್ತದೆ ಎಂಬುದನ್ನು ಇದು ನೆನಪಿಸುತ್ತದೆ. ಅಧ್ಯಯನವನ್ನು ವಿನಯದಿಂದ, ಗಮನವಿಟ್ಟು ಕೇಳುವ ಮನಸ್ಸಿನಿಂದ ಆರಂಭಿಸಿ, ಕಲಿತದ್ದನ್ನು ನಿತ್ಯಜೀವನದಲ್ಲಿ ಆಚರಿಸಲು ಪ್ರೇರೇಪಿಸುತ್ತದೆ.':'ಪವಿತ್ರ ಗ್ರಂಥದ ಪಠಣಕ್ಕೆ ಮುನ್ನ ನಾರಾಯಣ, ನರ, ಸರಸ್ವತಿ ಮತ್ತು ವ್ಯಾಸರಿಗೆ ನಮಸ್ಕರಿಸುವುದು ವಿನಯ ಮತ್ತು ಶ್ರದ್ಧೆಯ ಮನೋಭಾವವನ್ನು ಬೆಳೆಸುತ್ತದೆ. ಆಲೋಚನೆ ಮತ್ತು ಮಾತಿನಲ್ಲಿ ಸ್ಪಷ್ಟತೆಯನ್ನು ಬೆಳೆಸಿ, ಬೋಧನೆಯನ್ನು ವಿವೇಕದಿಂದ ಕೇಳಿ, ಆಲೋಚಿಸಿ, ಜೀವನದಲ್ಲಿ ಅಳವಡಿಸಿಕೊಳ್ಳಲು ಈ ಪ್ರಾರ್ಥನೆ ಆಹ್ವಾನಿಸುತ್ತದೆ.'},
word_by_word:prayerWordComponents[i],
practice:parts[i].map(([dev,iast],j)=>({id:String(j+1),order:j+1,dev,iast,kn:prayerKannada[i].parts[j],component_indices:prayerWordGroups[i][j],meaning:prayerMeanings[i][j]}))
}));
state.verses=[...prayers,...bundles.flat()];verseSelect.innerHTML=state.verses.map(v=>'<option value="'+v.verse_number+'">'+escapeHtml(verseLabel(v))+' · '+escapeHtml(v.theme)+'</option>').join('');
rangeFrom.innerHTML=verseSelect.innerHTML;rangeTo.innerHTML=verseSelect.innerHTML;verseSelect.value='-1';rangeFrom.value='-1';rangeTo.value='25';setReaderView(readerView,false);selectRecording();}).catch(e=>{root.textContent='Unable to load Viduranīti content: '+e.message;stateLabel.textContent='Content unavailable';});
})();
