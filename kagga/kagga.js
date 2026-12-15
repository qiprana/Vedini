"use strict";
const $=id=>document.getElementById(id);
let records=[],filtered=[],current=null,language="en",seq=0,loading=false;
const pending=()=>language==="kn"?"ವಿಷಯ ಸಿದ್ಧವಾಗುತ್ತಿದೆ.":"Content in preparation.";
const label=(en,kn)=>language==="kn"?kn:en;
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function set(id,value){$(id).textContent=value||"";}
function num(n){return String(n).padStart(3,"0");}
function updateButtons(){const i=filtered.findIndex(x=>x.number===current?.number);for(const k of ["prev","bottom-prev"])$(k).disabled=loading||i<=0;for(const k of ["next","bottom-next"])$(k).disabled=loading||i<0||i>=filtered.length-1;set("position",current?"Kagga "+num(current.number)+" · "+(i+1)+" of "+filtered.length:"");}
function lines(id,value){const node=$(id);node.replaceChildren();const arr=Array.isArray(value)?value:typeof value==="string"?value.split(/\r?\n/):[];for(const line of arr.filter(Boolean)){const row=el("div","verse-line wrapped");row.append(el("span","line-content",line));node.append(row);}}
function asLines(value){return Array.isArray(value)?value:typeof value==="string"?value.split(/\r?\n/).filter(Boolean):[];}
function segmentRows(v){
 const node=$("words");const opened=new Set([...node.querySelectorAll("details[open]")].map(d=>d.dataset.detailId));node.replaceChildren();
 const original=asLines(v.text?.kn),roman=asLines(v.text?.roman);
 if(!original.length){node.append(el("p","kagga-empty",pending()));return;}
 original.forEach((line,i)=>{
  const segment=v.segments?.find(s=>s.line===i+1),legacy=v.lineByLine?.[i];
  const meaning=segment?.meaning?.[language]||(language==="kn"?legacy?.knMeaning:legacy?.en)||pending();
  const words=segment?.words||v.wordByWord?.filter(w=>w.line===i+1)||[];
  const card=el("div","name-audio-card kagga-segment"),d=el("details","name-details compact-name-row"),s=el("summary"),grid=el("span","name-summary-grid"),identity=el("span","name-identity-inline");
  const audio=el("button","name-audio-button","♪");audio.type="button";audio.disabled=true;audio.setAttribute("aria-label",label("Audio for line "+(i+1)+" in preparation","ಸಾಲು "+(i+1)+" ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ"));
  d.dataset.detailId="kagga-"+v.number+"-line-"+(i+1);d.open=opened.has(d.dataset.detailId);
  identity.append(el("span","name-number",String(i+1)+"."));const written=el("span","name-written",line);written.lang="kn";identity.append(written);
  if(roman[i])identity.append(el("span","name-roman",roman[i]));
  grid.append(identity,el("span","name-essence",meaning));s.append(grid);d.append(s);
  const inner=el("div","study-inner kagga-segment-inner");inner.append(el("h4","",label("Word by word","ಪದ ಪದದ ಅರ್ಥ")));
  if(words.length){const glossary=el("div","word-grid kagga-word-grid");for(const w of words){const row=el("div","word-row");const word=el("span","word-original",w.kn);word.lang="kn";const translation=el("span","word-translation",(language==="kn"?w.knMeaning:w.en)||pending());translation.lang=language;row.append(word,translation);glossary.append(row);}inner.append(glossary);}else inner.append(el("p","kagga-empty",pending()));
  d.append(inner);card.append(audio,d);node.append(card);
 });
}
let fitFrame=0;
function fitBlock(id,max,min){
 const box=$(id);if(box.hidden||!box.clientWidth)return;const rows=[...box.querySelectorAll(".verse-line")];if(!rows.length)return;
 box.style.setProperty("--kagga-fit-size",max+"px");box.classList.add("kagga-fitting");rows.forEach(r=>r.classList.remove("wrapped"));
 const available=box.clientWidth-2;const widest=Math.max(...rows.map(r=>r.firstElementChild.getBoundingClientRect().width),1);
 const size=Math.max(min,Math.min(max,Math.floor(max*available/widest*10)/10));
 box.style.setProperty("--kagga-fit-size",size+"px");
 rows.forEach(r=>{if(r.firstElementChild.getBoundingClientRect().width>available+1)r.classList.add("wrapped");});
}
function scheduleFit(){cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(()=>{fitBlock("original",24,17);fitBlock("transliteration",18,15);});}
function render(){if(!current)return;const v=current;
$("kagga-card").hidden=false;set("dock-track-title","Kagga "+v.number+" of "+records.length);
$("title").replaceChildren(document.createTextNode(label("Kagga ","ಕಗ್ಗ ")+num(v.number)));if(v.title?.[language])$("title").append(el("span","vedini-verse-title","· "+v.title[language]));
lines("original",v.text?.kn);$("text-note").hidden=!!v.text?.kn;set("text-note",label("Original verse not yet available.","ಮೂಲ ಕಗ್ಗ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ."));
lines("transliteration",v.text?.roman);$("roman-control").hidden=!v.text?.roman;
$("roman-label").hidden=$("transliteration").hidden=!v.text?.roman||!$("roman").checked;
set("simple-label",label("Overall meaning","ಒಟ್ಟಾರೆ ಅರ್ಥ"));$("simple").lang=language;set("simple",v.simpleMeaning?.[language]);$("simple-section").hidden=!v.simpleMeaning?.[language];
set("words-label",label("Line by line","ಸಾಲುಗಳ ಅರ್ಥ"));set("word-note",asLines(v.text?.kn).length?label(asLines(v.text?.kn).length+" lines",asLines(v.text?.kn).length+" ಸಾಲುಗಳು"):"");
$("lines").hidden=$("lines-label").parentElement.hidden=true;segmentRows(v);scheduleFit();
set("deeper-label",label("Deeper meaning","ಆಳವಾದ ಅರ್ಥ"));set("deeper",v.deeperMeaning?.[language]);
set("takeaway",v.takeaway);set("application",v.application);$("reflection").replaceChildren();for(const q of v.reflectionQuestions||[])$("reflection").append(el("li","",q));
set("theme",[v.theme,v.subtheme].filter(Boolean).join(" · "));$("tags").replaceChildren();for(const t of v.tags||[])$("tags").append(el("span","",t));
$("extra-section").hidden=!v.deeperMeaning?.[language]&&!v.takeaway;
set("reflection-note",language==="kn"? "ಚಿಂತನೆಯ ಪ್ರಶ್ನೆಗಳು ಸದ್ಯಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿವೆ.":"");
set("review-note",v.review?.status==="editorial-draft"?label("Interpretation draft · Kannada editorial review recommended","ವ್ಯಾಖ್ಯಾನ ಕರಡು · ಕನ್ನಡ ಪರಿಶೀಲನೆ ಅಗತ್ಯ"):"");
set("status",v.review?.status==="source-pending"?pending():"");$("status").hidden=!$("status").textContent;
updateButtons();}
async function load(n){const token=++seq;loading=true;updateButtons();try{const e=records.find(x=>x.number===Number(n));if(!e)throw Error("Unknown Kagga");const r=await fetch("../data/kagga/verses/"+e.file);if(!r.ok)throw Error("Record unavailable");const v=await r.json();if(token!==seq)return;current=v;params.set("kagga",String(v.number));history.replaceState(null,"","?"+params);$("verse-selector").value=String(n);render();}catch(e){if(token===seq){$("status").hidden=false;set("status","Unable to load Kagga: "+e.message);if(current)$("verse-selector").value=String(current.number);}}finally{if(token===seq){loading=false;updateButtons();}}}
function filter(){const q=$("search").value.trim().toLowerCase();filtered=records.filter(e=>!q||[e.number,num(e.number),e.title,e.titleKn,e.theme,...(e.tags||[])].join(" ").toLowerCase().includes(q));const select=$("verse-selector");select.replaceChildren();for(const e of filtered){const o=el("option","",label("Kagga ","ಕಗ್ಗ ")+num(e.number)+(e[language==="kn"?"titleKn":"title"]?" — "+e[language==="kn"?"titleKn":"title"]:" — "+pending()));o.value=e.number;select.append(o);}select.disabled=!filtered.length;if(!filtered.length){seq++;loading=false;$("kagga-card").hidden=true;$("status").hidden=false;set("status",label("No matching Kaggas.","ಹೊಂದುವ ಕಗ್ಗಗಳು ಇಲ್ಲ."));updateButtons();return;}if(filtered.some(e=>e.number===current?.number)){if(loading)seq++;loading=false;select.value=String(current.number);render();}else load((!current&&filtered.find(e=>e.number===Number(params.get("kagga")))||filtered[0]).number);}
function step(delta){const i=filtered.findIndex(e=>e.number===current?.number);if(filtered[i+delta])load(filtered[i+delta].number);}
function lang(l){language=l;$("vedini-reading-language").value=l;$("vedini-reading-language").lang=l;filter();}
function setDock(open){const dock=$("practice-dock"),workspace=$("study-workspace"),toggle=$("practice-dock-toggle");dock.classList.toggle("is-collapsed",!open);workspace.classList.toggle("dock-collapsed",!open);toggle.setAttribute("aria-expanded",String(open));toggle.querySelector(".dock-arrow").textContent=open?"◂":"▸";toggle.querySelector(".dock-toggle-label").textContent=open?"Collapse":"Expand";}
function initDock(){setDock(!matchMedia("(max-width: 620px)").matches);$("practice-dock-toggle").onclick=()=>setDock($("practice-dock-toggle").getAttribute("aria-expanded")!=="true");}
async function init(){try{const r=await fetch("../data/kagga/index.json");if(!r.ok)throw Error("Index unavailable");records=(await r.json()).filter(e=>e.section===1);$("verse-selector").onchange=()=>load($("verse-selector").value);$("search").oninput=filter;$("vedini-reading-language").onchange=()=>lang($("vedini-reading-language").value);initDock();let lastWidth=0;if("ResizeObserver" in window)new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(Math.abs(width-lastWidth)>1){lastWidth=width;scheduleFit();}}).observe(document.querySelector(".verse-reading-panel"));window.addEventListener("resize",scheduleFit);document.fonts?.ready.then(scheduleFit);$("prev").onclick=$("bottom-prev").onclick=()=>step(-1);$("next").onclick=$("bottom-next").onclick=()=>step(1);$("roman").onchange=render;filter();}catch(e){$("status").hidden=false;set("status","Unable to load collection: "+e.message);}}
const params=new URLSearchParams(location.search);
if(params.get("section")==="1"){
 $("sections").hidden=true;
 $("section-nav").hidden=$("study-workspace").hidden=false;
 init();
}
