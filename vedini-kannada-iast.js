/* Kannada reading aid for Vedini.
 * The existing Kannada translations remain the source of truth. This adds
 * optional simple Roman Kannada transliteration, not an English translation
 * and not a replacement for Sanskrit verse IAST already in the reader.
 * One language dropdown selects Sanskrit/Kannada; the contextual IAST-labelled button offers easy Roman Kannada.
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
  if(page?.classList.contains("names-reference")){
   return window.VediniLanguage?.get()==="kn";
  }
  return page?.classList.contains("kannada-mode")||
   Boolean(page?.classList.contains("vidura-page")&&page.querySelector('.vidura-script[lang="kn"]'));
 }

 // Roman Kannada is a reading aid for KANNADA EXPLANATIONS ONLY.
 // Sanskrit ślokas and their original IAST must never be transliterated here.
 const readingTargets=[
  ".reader-page .name-essence",
  ".reader-page .name-inline-wisdom-theme",
  ".reader-page .name-benefit-text",
  ".reader-page .name-section .word-translation",
  ".reader-page .name-significance .deeper-reading",
  ".reader-page .verse-combined-meaning .verse-meaning-copy",
  ".reader-page .verse-inline-meaning p",
  ".reader-page .dhyana-phrase-section .phrase-simple-meaning",
  ".reader-page .full-simple > p",
  ".reader-page .full-deep > p",
  ".vidura-page .vidura-meaning",
  ".vidura-page .vidura-inline-meaning p",
  ".vidura-page .vidura-details-body > p",
  ".vidura-page .vidura-part-meaning-body .vidura-part-gloss",
  ".vidura-page .vidura-part-word-grid .vidura-part-word > span:last-child",
  ".names-reference .name-ref-table tbody td:nth-child(3)"
 ];
 // Non-scholarly, simple English-letter reading (not formal Sanskrit IAST).
 function simpleRomanKannada(value){
  return transliterate(value).replace(/[āīūṛṝḷḹēōṭḍṇṅñśṣṃṁḥ]/gu,ch=>({
   "ā":"aa","ī":"ee","ū":"oo","ṛ":"ru","ṝ":"roo",
   "ḷ":"l","ḹ":"ll","ē":"e","ō":"o",
   "ṭ":"t","ḍ":"d","ṇ":"n","ṅ":"ng","ñ":"ny",
   "ś":"sh","ṣ":"sh","ṃ":"m","ṁ":"m","ḥ":"h"
  })[ch]||ch);
 }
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
   const shown=displayMode==="iast"?simpleRomanKannada(original):original;
   if(node.nodeValue!==shown)node.nodeValue=shown;
  }
 }

 function originalLanguage(page){
  if(page?.classList.contains("names-reference")){
   return window.VediniLanguage?.get()||"dev";
  }
  const control=page?.classList.contains("reader-page")?
   page.querySelector("#kn"):page?.querySelector("#vidura-kn");
  return control?.classList.contains("chosen")||control?.getAttribute("aria-pressed")==="true"?"kn":"dev";
 }
 function syncSelector(page){
  const select=page.querySelector("#vedini-reading-language");
  if(!select)return;
  const kn=originalLanguage(page)==="kn";
  select.value=kn?"kn":"dev";
  select.lang=kn?"kn":"en";
  const roman=page.querySelector(".vedini-roman-toggle");
  if(roman){
   roman.hidden=!kn;
   roman.setAttribute("aria-pressed",String(kn&&displayMode==="iast"));
  }
 }
 function apply(page){
  const kn=isKannada(page);
  page.classList.toggle("kannada-mode",kn);
  page.classList.toggle("vedini-roman-view",kn&&displayMode==="iast");
  if(kn){
   for(const selector of readingTargets)page.querySelectorAll(selector).forEach(applyToNode);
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
  const english=page.querySelector(lalita?
    '.lalita-language-bar [data-lalita-language="dev"]':"#vidura-dev");
  const kn=page.querySelector(lalita?
    '.lalita-language-bar [data-lalita-language="kn"]':"#vidura-kn");
  if(!target||!legacy||!english||!kn)return;
  const group=document.createElement("div");
  group.className="vedini-reading-controls";
  // IAST is a reading option for Kannada, not a separate language.
  group.innerHTML=`<label class="vedini-compact-script-picker">
    <svg class="vedini-compact-script-globe" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.8 4.5 5.8 4.5 9S15 18.2 12 21M12 3C9 5.8 7.5 8.8 7.5 12S9 18.2 12 21"/></svg>
    <select id="vedini-reading-language" aria-label="Reading script" title="Choose Sanskrit or Kannada">
     <option value="dev">Sanskrit</option>
     <option value="kn">ಕನ್ನಡ</option>
    </select>
   </label>
   <button class="vedini-roman-toggle" type="button" title="Simple Roman Kannada (easy reading)" aria-label="Read Kannada explanations in simple Roman letters" aria-pressed="false" hidden>IAST</button>`;
  target.append(group);
  // Keep the established language buttons as the renderer's inputs.
  // They are visually hidden only after the replacement is installed.
  legacy.classList.add("vedini-script-legacy");
  if(lalita)page.querySelector(".lalita-language-bar")?.classList.add("vedini-script-legacy");
  group.querySelector("select").addEventListener("change",event=>{
   const value=event.target.value;
   if(value==="dev"){
    setMode("kn");
    if(originalLanguage(page)!=="dev")english.click();
   }else{
    setMode("kn");
    if(originalLanguage(page)!=="kn")kn.click();
   }
   syncSelector(page);
  });
  group.querySelector(".vedini-roman-toggle").addEventListener("click",()=>{
   if(originalLanguage(page)==="kn"){
    setMode(displayMode==="iast"?"kn":"iast");
   }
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
