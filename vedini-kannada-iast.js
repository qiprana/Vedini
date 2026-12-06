/* Kannada reading aid for Vedini.
 * The existing Kannada translations remain the source of truth. This adds
 * optional IAST-style script transliteration, not an English translation
 * and not a replacement for Sanskrit verse IAST already in the reader.
 * Use the same compact control in the same meaning area for every śloka.
 */
(function(){
 "use strict";
 const vowels={
  "ಅ":"a","ಆ":"ā","ಇ":"i","ಈ":"ī","ಉ":"u","ಊ":"ū","ಋ":"ṛ",
  "ೠ":"ṝ","ಌ":"ḷ","ೡ":"ḹ","ಎ":"e","ಏ":"ē","ಐ":"ai",
  "ಒ":"o","ಓ":"ō","ಔ":"au"
 };
 const signs={
  "ಾ":"ā","ಿ":"i","ೀ":"ī","ು":"u","ೂ":"ū","ೃ":"ṛ",
  "ೄ":"ṝ","ೢ":"ḷ","ೣ":"ḹ","ೆ":"e","ೇ":"ē","ೈ":"ai",
  "ೊ":"o","ೋ":"ō","ೌ":"au"
 };
 const consonants={
  "ಕ":"k","ಖ":"kh","ಗ":"g","ಘ":"gh","ಙ":"ṅ",
  "ಚ":"c","ಛ":"ch","ಜ":"j","ಝ":"jh","ಞ":"ñ",
  "ಟ":"ṭ","ಠ":"ṭh","ಡ":"ḍ","ಢ":"ḍh","ಣ":"ṇ",
  "ತ":"t","ಥ":"th","ದ":"d","ಧ":"dh","ನ":"n",
  "ಪ":"p","ಫ":"ph","ಬ":"b","ಭ":"bh","ಮ":"m",
  "ಯ":"y","ರ":"r","ಱ":"ṟ","ಲ":"l","ವ":"v",
  "ಶ":"ś","ಷ":"ṣ","ಸ":"s","ಹ":"h","ಳ":"ḷ","ೞ":"ḻ"
 };
 const suffix={"ಂ":"ṃ","ಃ":"ḥ","ಁ":"m̐","ಽ":"’","ೱ":"॰"};
 const digits="0123456789";
 const vowelVirama="್";
 const kannada=/[\u0C80-\u0CFF]/u;
 const textOriginal=new WeakMap();
 let displayMode="kn";

 function transliterate(text){
  const chars=Array.from(String(text??""));
  let result="";
  for(let i=0;i<chars.length;i++){
   const char=chars[i],next=chars[i+1];
   if(Object.prototype.hasOwnProperty.call(consonants,char)){
    result+=consonants[char];
    if(next===vowelVirama){i++;continue;}
    if(Object.prototype.hasOwnProperty.call(signs,next)){result+=signs[next];i++;continue;}
    result+="a";
   }else if(Object.prototype.hasOwnProperty.call(vowels,char)){
    result+=vowels[char];
   }else if(Object.prototype.hasOwnProperty.call(suffix,char)){
    result+=suffix[char];
   }else if(char>="೦"&&char<="೯"){
    result+=digits[char.codePointAt(0)-0x0CE6];
   }else if(Object.prototype.hasOwnProperty.call(signs,char)){
    result+=signs[char];
   }else if(char===vowelVirama||char==="\u200c"||char==="\u200d"){
    // A vowel-killing sign is already handled after its consonant.
   }else result+=char;
  }
  return result.normalize("NFC");
 }
 function readPage(){
  return document.querySelector(".reader-page, .vidura-page");
 }
 function isKannada(page){
  return page?.classList.contains("kannada-mode")||
   Boolean(page?.classList.contains("vidura-page")&&page.querySelector('.vidura-script[lang="kn"]'));
 }
 const switchSpecs=[
  {selector:".reader-page .name-significance",anchor:":scope > summary",body:":scope > .deeper-reading"},
  {selector:".reader-page .verse-combined-meaning",anchor:":scope > summary",body:":scope > .verse-meaning-copy"},
  {selector:".reader-page .name-section",anchor:":scope > .section-title",body:":scope > .name-study-list"},
  {selector:".reader-page .full-simple",anchor:":scope > strong",body:":scope > p"},
  {selector:".reader-page .full-deep",anchor:":scope > summary",body:":scope > p"},
  {selector:".vidura-page .vidura-inline-meaning",anchor:":scope > h3",body:":scope > .vidura-meaning, :scope > .vidura-details .vidura-details-body"},
  {selector:".vidura-page .vidura-part-meaning",anchor:":scope > summary",body:":scope > .vidura-part-meaning-body"}
 ];
 // Text whose content is a Kannada explanation, rather than the original
 // Sanskrit śloka / IAST transcription. Include names, Dhyāna and prayers.
 const readingTargets=[
  ".reader-page .name-essence",
  ".reader-page .name-section .word-translation",
  ".reader-page .name-significance > .deeper-reading",
  ".reader-page .verse-combined-meaning > .verse-meaning-copy",
  ".reader-page .dhyana-phrase-section .phrase-simple-meaning",
  ".reader-page .full-simple > p",
  ".reader-page .full-deep > p",
  ".vidura-page .vidura-meaning",
  ".vidura-page .vidura-details-body > p",
  ".vidura-page .vidura-part-meaning-body .vidura-part-gloss",
  ".vidura-page .vidura-part-word-grid .vidura-part-word > span:last-child"
 ];
 function applyToNode(element){
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
   let original=textOriginal.get(node);
   if(original===undefined){
    if(!kannada.test(node.nodeValue))continue;
    original=node.nodeValue;
    textOriginal.set(node,original);
   }
   const wanted=displayMode==="iast"?transliterate(original):original;
   if(node.nodeValue!==wanted)node.nodeValue=wanted;
  }
 }
 function updateControls(page){
  page.querySelectorAll(".vedini-kn-iast-switch button[data-script]").forEach(button=>{
   const selected=button.dataset.script===displayMode;
   button.setAttribute("aria-pressed",String(selected));
  });
 }
 function apply(page){
  page.classList.toggle("vedini-roman-view",displayMode==="iast");
  for(const selector of readingTargets){
   page.querySelectorAll(selector).forEach(applyToNode);
  }
  updateControls(page);
 }
 function setMode(mode){
  if(mode!=="kn"&&mode!=="iast")return;
  displayMode=mode;
  const page=readPage();
  if(page&&isKannada(page))apply(page);
 }
 function createControl(){
  const group=document.createElement("span");
  group.className="vedini-kn-iast-switch";
  group.setAttribute("role","group");
  group.setAttribute("aria-label","Read Kannada in Kannada or romanized script");
  for(const [mode,label,title] of [
   ["kn","ಕನ್ನಡ","Read in Kannada script"],
   ["iast","IAST","Read Kannada in Roman letters with diacritics"]
  ]){
   const button=document.createElement("button");
   button.type="button";
   button.dataset.script=mode;
   button.textContent=label;
   button.title=title;
   button.setAttribute("aria-pressed",String(displayMode===mode));
   button.addEventListener("click",event=>{
    // A button inside a <summary> must not open/close its disclosure.
    event.preventDefault();
    event.stopPropagation();
    setMode(mode);
   });
   button.addEventListener("keydown",event=>event.stopPropagation());
   group.append(button);
  }
  group.addEventListener("click",event=>event.stopPropagation());
  return group;
 }
 function enhance(root){
  const page=readPage();
  if(!page||!isKannada(page))return;
  for(const spec of switchSpecs){
   page.querySelectorAll(spec.selector).forEach(section=>{
    if(section.dataset.vediniRomanReady==="1")return;
    const anchor=section.querySelector(spec.anchor);
    const bodies=section.querySelectorAll(spec.body);
    if(!anchor||![...bodies].some(el=>kannada.test(el.textContent)))return;
    const control=createControl();
    if(anchor.tagName==="SUMMARY"||anchor.classList.contains("section-title")){
     anchor.append(control);
    }else{
     anchor.insertAdjacentElement("afterend",control);
    }
    section.classList.add("vedini-roman-ready");
    section.dataset.vediniRomanReady="1";
   });
  }
  apply(page);
 }
 window.VediniKannadaIAST=Object.freeze({enhance,transliterate,getMode:()=>displayMode,setMode});
})();
