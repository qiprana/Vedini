import assert from "node:assert/strict";
import {chromium} from "playwright";

const origin="http://127.0.0.1:8765";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const hasKannada=s=>/[\u0c80-\u0cff]/u.test(s||"");
const violations=[];
async function openPage(path,viewport={width:1260,height:850}){
 const page=await browser.newPage({viewport});
 page.on("pageerror",e=>violations.push(path+": "+e.message));
 await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:30000});
 return page;
}
async function waitForReader(page,path){
 await page.waitForFunction(()=>(
  (document.querySelector(".reader-page .verse-script, .reader-page .full-verse-card")||
   document.querySelector(".vidura-page .vidura-script"))
  &&document.querySelector("#vedini-reading-language")&&window.VediniKannadaIAST
 ),{timeout:65000});
 assert.equal(await page.locator("#vedini-reading-language").count(),1,path+" should have one dropdown");
 assert.equal(await page.locator(".vedini-kn-iast-switch").count(),0,path+" should not repeat toggles inside meanings");
 assert.equal(await page.locator("#vedini-reading-language option").count(),3,path+" must show English, Kannada, IAST");
 const labels=await page.locator("#vedini-reading-language option").allTextContents();
 assert.deepEqual(labels,["English","ಕನ್ನಡ","IAST"]);
 assert.equal(await page.locator(".vedini-script-legacy:visible").count(),0,path+" must hide the old script buttons only after the new picker appears");
}
async function selectScript(page,mode){
 await page.locator("#vedini-reading-language").selectOption(mode);
 assert.equal(await page.locator("#vedini-reading-language").inputValue(),mode,"Language selector must reflect "+mode);
}
try{
 const page=await openPage("/lalita/");
 await waitForReader(page,"Lalita study");
 assert.equal(await page.evaluate(()=>VediniKannadaIAST.transliterate("ಕನ್ನಡ ಅರ್ಥ ಮತ್ತು ಮಹತ್ವ, ಶ್ರೀಮಾತಾ.")),
 "kannaḍa artha mattu mahatva, śrīmātā.","Transliteration should preserve original words and diacritics");
 await selectScript(page,"kn");
 assert.equal(await page.locator("#kn").getAttribute("aria-pressed"),"true","Original Kannada renderer remains connected");
 await page.locator("details.name-details").first().locator(":scope > summary").click();
 const panel=page.locator(".reader-page .name-significance").first();
 await panel.locator(":scope > summary").click();
 const original=await panel.locator(".deeper-reading").textContent();
 assert(hasKannada(original),"Name significance should contain original Kannada");
 await selectScript(page,"iast");
 assert(!hasKannada(await panel.locator(".deeper-reading").textContent()),"Kannada name meanings should romanize");
 assert.equal(await panel.evaluate(node=>node.open),true,"Switch must not collapse an open meaning");
 assert.equal(await page.locator(".vedini-compact-script-picker").count(),1,"One picker only");
 await selectScript(page,"kn");
 assert.equal(await panel.locator(".deeper-reading").textContent(),original,"Returning to Kannada must restore original exactly");
 assert.equal(await panel.evaluate(node=>node.open),true,"Returning must not collapse meaning");
 await selectScript(page,"iast");
 await page.locator("#verse-next").click();
 assert.equal(await page.locator("#vedini-reading-language").inputValue(),"iast","Choice persists when moving to next sloka");
 await page.locator("#verse-selector").selectOption("d-1");
 const phrase=page.locator(".dhyana-phrase-section .phrase-simple-meaning").first();
 await phrase.waitFor({state:"attached"});
 assert(!hasKannada(await phrase.textContent()),"Dhyana phrase meaning should use IAST");
 await selectScript(page,"kn");
 assert(hasKannada(await phrase.textContent()),"Dhyana phrase meaning restores Kannada");
 await selectScript(page,"dev");
 assert.equal(await page.locator("#dev").getAttribute("aria-pressed"),"true","Original English/Devanagari mode remains connected");
 assert.equal(await page.locator(".vedini-kn-iast-switch").count(),0,"Do not reintroduce repeated controls");
 console.log("PASS one compact Lalita language dropdown, meaning preservation, Dhyana and verse navigation");
 await page.close();

 const full=await openPage("/lalita/index.html?mode=full");
 await waitForReader(full,"Full Chanting");
 await full.waitForFunction(()=>document.querySelectorAll(".full-verse-card").length===187,{timeout:65000});
 await selectScript(full,"kn");
 // Full Chanting's meaning visibility is an existing preference, unchanged by this test.
 await full.evaluate(()=>{const i=document.querySelector("#reader-show-meaning");i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}));});
 await selectScript(full,"iast");
 const last=full.locator("#verse-cards .full-verse-card .full-simple p").last();
 assert(!hasKannada(await last.textContent()),"IAST must romanize all 183 Lalita sloka summaries");
 assert(hasKannada(await full.locator(".full-verse-card .full-script").first().textContent()),"Original Kannada scripture must remain unchanged");
 await selectScript(full,"kn");
 assert(hasKannada(await last.textContent()),"Full Chanting Kannada meaning must restore");
 assert.equal(await full.locator(".vedini-compact-script-picker").count(),1,"Full Chanting shares one language selector");
 console.log("PASS Full Chanting keeps all 183 slokas and its original script while compact selector romanizes meanings");
 await full.close();

 const vidura=await openPage("/vidura/");
 await waitForReader(vidura,"Viduraniti");
 await selectScript(vidura,"kn");
 assert.equal(await vidura.locator("#vidura-kn").getAttribute("aria-pressed"),"true","Original Viduraniti Kannada mode remains connected");
 const meaning=vidura.locator(".vidura-meaning").first();
 const prayer=await meaning.textContent();
 assert(hasKannada(prayer),"Prarthana must have Kannada meaning");
 await selectScript(vidura,"iast");
 assert(!hasKannada(await meaning.textContent()),"Prarthana meaning should romanize");
 await vidura.locator(".vidura-part-meaning").first().locator("summary").click();
 const part=vidura.locator(".vidura-part-meaning-body .vidura-part-gloss").first();
 assert(!hasKannada(await part.textContent()),"Prarthana word explanation should romanize");
 await vidura.locator("#vidura-verse").selectOption("5");
 assert.equal(await vidura.locator("#vedini-reading-language").inputValue(),"iast","Viduraniti script choice persists across slokas");
 assert(!hasKannada(await vidura.locator(".vidura-meaning").textContent()),"Viduraniti sloka 5 should romanize");
 await selectScript(vidura,"kn");
 assert(hasKannada(await vidura.locator(".vidura-meaning").textContent()),"Viduraniti Kannada restores");
 await selectScript(vidura,"dev");
 assert.equal(await vidura.locator("#vidura-dev").getAttribute("aria-pressed"),"true","Viduraniti original mode restored");
 console.log("PASS Viduraniti and Prarthana with one compact English / Kannada / IAST selector");
 await vidura.close();

 for(const path of ["/lalita/","/vidura/"]){
  const mobile=await openPage(path,{width:390,height:844});
  try{
   await waitForReader(mobile,path+" mobile");
   await selectScript(mobile,"kn");
   await selectScript(mobile,"iast");
   const dims=await mobile.evaluate(()=>{
    const picker=document.querySelector(".vedini-compact-script-picker").getBoundingClientRect();
    const field=document.querySelector(".reader-page .lalita-search-field input, .vidura-page .vidura-search input").getBoundingClientRect();
    return {
     viewport:innerWidth,content:document.documentElement.scrollWidth,
     pickerWidth:picker.width,searchWidth:field.width,
     rowGap:Math.abs(picker.top-field.top)
    };
   });
   assert(dims.content<=dims.viewport+3,path+" mobile overflow: "+JSON.stringify(dims));
   assert(dims.pickerWidth<=150,path+" dropdown must be compact");
   assert(dims.searchWidth>=100,path+" must retain usable search width");
   assert(dims.rowGap<=7,path+" search and language picker must appear in same row");
   console.log("PASS "+path+" mobile compact search and language dropdown side by side");
  }finally{await mobile.close();}
 }
 assert.equal(violations.length,0,"Browser JavaScript errors: "+violations.join("; "));
 console.log("All Vedini compact language-selector browser checks passed.");
}catch(error){
 console.error("Compact language-selector test failed:",error);
 if(violations.length)console.error("Browser errors:",violations);
 process.exitCode=1;
}finally{await browser.close();}
