/* Kannada reading aid for Vedini.
 * The existing Kannada translations remain the source of truth. This adds
 * optional IAST-style script transliteration, not an English translation
 * and not a replacement for Sanskrit verse IAST already in the reader.
 * One compact language dropdown is shared by every śloka and reading mode.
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

 // Display-only transliteration targets. The stored Kannada translations,
 // Sanskrit text, existing IAST verses and audio handlers remain untouched.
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
 function originalLanguage(page){
  const root=page?.classList.contains("reader-page")?
   page.querySelector("#kn"):page?.querySelector("#vidura-kn");
  return root?.classList.contains("chosen")||root?.getAttribute("aria-pressed")==="true"?"kn":"dev";
 }
 function syncSelector(page){
  const select=page.querySelector("#vedini-reading-language");
  if(!select)return;
  const value=originalLanguage(page)==="dev"?"dev":displayMode;
  if(select.value!==value)select.value=value;
 }
 function apply(page){
  const kn=isKannada(page);
  page.classList.toggle("vedini-roman-view",kn&&displayMode==="iast");
  if(kn){
   for(const selector of readingTargets){
    page.querySelectorAll(selector).forEach(applyToNode);
   }
  }
  syncSelector(page);
 }
 function setMode(mode){
  if(mode!=="kn"&&mode!=="iast")return;
  displayMode=mode;
  const page=readPage();
  if(page)apply(page);
 }
 function mountSelector(page){
  if(page.querySelector("#vedini-reading-language"))return;
  const lalita=page.classList.contains("reader-page");
  const target=page.querySelector(lalita?".lalita-search-actions":".vidura-toolbar");
  const legacy=page.querySelector(lalita?".lalita-language-bar .language-toggle":".vidura-toggle");
  const english=page.querySelector(lalita?"#dev":"#vidura-dev");
  const kn=page.querySelector(lalita?"#kn":"#vidura-kn");
  if(!target||!legacy||!english||!kn)return;
  const control=document.createElement("label");
  control.className="vedini-compact-script-picker";
  control.innerHTML=`<svg class="vedini-compact-script-globe" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.8 4.5 5.8 4.5 9S15 18.2 12 21M12 3C9 5.8 7.5 8.8 7.5 12S9 18.2 12 21"/></svg>
   <select id="vedini-reading-language" aria-label="Reading language and script" title="Choose English, Kannada or Kannada in Roman letters">
    <option value="dev">English</option>
    <option value="kn">ಕನ್ನಡ</option>
    <option value="iast">IAST</option>
   </select>`;
  target.append(control);
  // Keep the original language controls and event handlers as the engine;
  // hide them only after the compact replacement is present.
  legacy.classList.add("vedini-script-legacy");
  if(lalita)page.querySelector(".lalita-language-bar")?.classList.add("vedini-script-legacy");
  control.querySelector("select").addEventListener("change",event=>{
   const value=event.target.value;
   if(value==="dev"){
    setMode("kn");
    if(originalLanguage(page)!=="dev")english.click();
   }else{
    setMode(value==="iast"?"iast":"kn");
    if(originalLanguage(page)!=="kn")kn.click();
   }
   syncSelector(page);
  });
  syncSelector(page);
 }
 function enhance(){
  const page=readPage();
  if(!page)return;
  mountSelector(page);
  apply(page);
 }
 window.VediniKannadaIAST=Object.freeze({
  enhance,transliterate,getMode:()=>displayMode,setMode
 });
})();
