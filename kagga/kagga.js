"use strict";
const $=id=>document.getElementById(id);
const pending="Not yet available — content review pending.";
let index=[],current=null,seq=0,loading=false;
const display=(id,value)=>{$(id).textContent=value||pending};
const select=()=>$("verse-selector");
function buttons(){const i=index.findIndex(x=>x.number===current?.number);$("prev").disabled=loading||i<=0;$("next").disabled=loading||i<0||i>=index.length-1;}
function disclosures(id,items,l){const node=$(id);node.replaceChildren();if(!items?.length){node.textContent=pending;return;}items.forEach((item,i)=>{const d=document.createElement("details"),s=document.createElement("summary"),p=document.createElement("p");s.textContent=item.kn||"Line "+(i+1);p.textContent=(l==="kn"?item.knMeaning:item.en)||pending;d.append(s,p);node.append(d);});}
function render(){if(!current)return;const v=current,l=$("language").value;
display("title","Kagga "+String(v.number).padStart(3,"0")+(v.title[l]?" — "+v.title[l]:""));
$("title-other").textContent=v.title[l==="en"?"kn":"en"]||"";
$("theme").textContent=[v.theme,v.subtheme].filter(Boolean).join(" · ");
display("original",v.text.kn||"Original Kannada verse: read at the linked source.");
$("original").classList.toggle("is-missing",!v.text.kn);
$("roman-control").hidden=!v.text.roman;
$("transliteration").hidden=!v.text.roman||!$("roman").checked;
$("transliteration").textContent=v.text.roman||"";
display("simple",v.simpleMeaning[l]);display("deeper",v.deeperMeaning[l]);
disclosures("words",v.wordByWord,l);disclosures("lines",v.lineByLine,l);
display("takeaway",v.takeaway);display("application",v.application);
$("reflection").replaceChildren();for(const q of v.reflectionQuestions||[]){const li=document.createElement("li");li.textContent=q;$("reflection").append(li);}if(!$("reflection").children.length){const li=document.createElement("li");li.textContent=pending;$("reflection").append(li);}
$("tags").replaceChildren();for(const tag of v.tags||[]){const span=document.createElement("span");span.textContent=tag;$("tags").append(span);}
$("source").href=v.sources[0].url;
$("status").textContent=v.review.status==="source-pending"?"Content in preparation · reference link only":"Editorial study preview · not yet reviewed. Reflections currently in English.";
buttons();}
async function load(n){const token=++seq;loading=true;buttons();try{const entry=index.find(x=>x.number===Number(n));if(!entry)throw Error("Unknown Kagga");const res=await fetch("../data/kagga/verses/"+entry.file);if(!res.ok)throw Error("Record unavailable");const v=await res.json();if(token!==seq)return;current=v;select().value=String(n);render();}catch(e){if(token===seq){$("status").textContent="Unable to load Kagga: "+e.message;if(current)select().value=String(current.number);}}finally{if(token===seq){loading=false;buttons();}}}
function step(n){const i=index.findIndex(x=>x.number===current?.number);if(index[i+n])load(index[i+n].number);}
async function init(){try{const r=await fetch("../data/kagga/index.json");if(!r.ok)throw Error("Index unavailable");index=await r.json();index.forEach(e=>{const o=document.createElement("option");o.value=e.number;o.textContent="Kagga "+String(e.number).padStart(3,"0")+(e.title?" — "+e.title:" — In preparation");select().append(o);});select().onchange=()=>load(select().value);$("prev").onclick=()=>step(-1);$("next").onclick=()=>step(1);$("roman").onchange=render;$("language").onchange=render;await load(index[0].number);}catch(e){$("status").textContent="Unable to load collection: "+e.message;}}init();