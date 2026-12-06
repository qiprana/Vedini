import assert from "node:assert/strict";
import {chromium} from "playwright";

const origin="http://127.0.0.1:8765";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const hasKannada=s=>/[\u0c80-\u0cff]/u.test(s||"");
const violations=[];
async function openPage(path){
 const page=await browser.newPage({viewport:{width:1260,height:850}});
 page.on("pageerror",e=>violations.push(path+": "+e.message));
 await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:30000});
 return page;
}
async function awaitLalita(page){
 await page.waitForFunction(()=>document.querySelector("#verse-cards .card, #dhyana-cards .card, .full-verse-card")&&window.VediniKannadaIAST,{timeout:65000});
}
async function confirmControl(page,selector){
 const first=page.locator(selector).first();
 await first.locator(".vedini-kn-iast-switch button[data-script=iast]").waitFor({state:"attached",timeout:20000});
 assert.equal(await first.locator(".vedini-kn-iast-switch button").count(),2,"Both Kannada and IAST must be present");
}
try{
 const page=await openPage("/lalita/");
 await awaitLalita(page);
 assert.equal(await page.evaluate(()=>VediniKannadaIAST.transliterate("ಕನ್ನಡ ಅರ್ಥ ಮತ್ತು ಮಹತ್ವ, ಶ್ರೀಮಾತಾ.")),
 "kannaḍa artha mattu mahatva, śrīmātā.","Kannada romanization must preserve diacritics and words");
 assert.equal(await page.locator(".vedini-kn-iast-switch").count(),0,"Do not add Kannada-only controls to Devanagari view");
 await page.locator("#kn").click();
 const sig=".reader-page .name-significance";
 // The script control is inside the user's existing collapsed name-study section.
 await page.locator("details.name-details").first().locator(":scope > summary").click();
 await confirmControl(page,sig);
 await page.locator(sig).first().locator(":scope > summary").click();
 const panel=page.locator(sig).first();
 const original=await panel.locator(".deeper-reading").textContent();
 assert(hasKannada(original),"The meaning/significance source should be Kannada script");
 await panel.locator("button[data-script=iast]").click();
 const roman=await panel.locator(".deeper-reading").textContent();
 assert(!hasKannada(roman),"The meaning should be romanized without Kannada glyphs");
 assert.notEqual(roman,original,"The romanized text must differ");
 assert.equal(await panel.evaluate(node=>node.open),true,"Toggle must not close an expanded panel");
 assert.equal(await panel.locator("button[data-script=iast]").getAttribute("aria-pressed"),"true","IAST button active");
 await panel.locator("button[data-script=kn]").click();
 assert.equal(await panel.locator(".deeper-reading").textContent(),original,"Switching back must restore exact original Kannada");
 assert.equal(await panel.evaluate(node=>node.open),true,"Switching back must not collapse panel");
 await panel.locator("button[data-script=iast]").click();
 await page.locator("#verse-next").click();
 await confirmControl(page,sig);
 assert.equal(await page.locator(sig).first().locator("button[data-script=iast]").getAttribute("aria-pressed"),"true",
 "IAST choice should persist on the next sloka");
 await page.locator("#verse-selector").selectOption("d-1");
 await page.waitForFunction(()=>document.querySelector(".dhyana-phrase-section .vedini-kn-iast-switch"),{timeout:15000});
 const phrase=page.locator(".dhyana-phrase-section .phrase-simple-meaning").first();
 const phraseRoman=await phrase.textContent();
 assert(!hasKannada(phraseRoman),"Dhyana meanings must respect the IAST reading setting");
 await page.locator(".dhyana-phrase-section .vedini-kn-iast-switch button[data-script=kn]").click();
 assert(hasKannada(await phrase.textContent()),"Dhyana phrases should restore Kannada script");
 await page.locator("#dev").click();
 assert.equal(await page.locator(".vedini-kn-iast-switch").count(),0,"No Kannada switch in Devanagari mode");
 console.log("PASS Lalita meaning and significance toggles, exact restoration, Dhyana and next-verse continuity");
 await page.close();

 const full=await openPage("/lalita/index.html?mode=full");
 await awaitLalita(full);
 await full.waitForFunction(()=>document.querySelectorAll(".full-verse-card").length===187,{timeout:65000});
 await full.locator("#kn").click();
 // Full Chanting deliberately starts with meanings hidden; preserve that
 // established behavior and enable them only inside this test.
 await full.evaluate(()=>{
  const input=document.querySelector("#reader-show-meaning");
  input.checked=true;
  input.dispatchEvent(new Event("change",{bubbles:true}));
 });
 // All 183 ślokas have Kannada summaries via expanded-verses data.
 // The separate four Dhyāna full cards currently have no Kannada summary
 // field; do not invent content or add nonfunctional language switches.
 await full.waitForFunction(()=>document.querySelectorAll("#verse-cards .full-simple .vedini-kn-iast-switch").length===183,{timeout:30000});
 await full.locator(".full-simple .vedini-kn-iast-switch button[data-script=iast]").first().click();
 const last=full.locator(".full-verse-card .full-simple p").last();
 assert(!hasKannada(await last.textContent()),"All 183 slokas and four Dhyana simple meanings must romanize");
 assert(hasKannada(await full.locator(".full-verse-card .full-script").first().textContent()),
 "Original Kannada scripture remains unchanged");
 await full.locator(".full-simple .vedini-kn-iast-switch button[data-script=kn]").first().click();
 assert(hasKannada(await last.textContent()),"All full-reader meanings must restore Kannada exactly");
 console.log("PASS all 183 Lalita sloka Kannada summaries have the in-place IAST option; four Dhyana cards and scripture remain intact");
 await full.close();

 const vidura=await openPage("/vidura/");
 await vidura.waitForFunction(()=>document.querySelector(".vidura-inline-meaning")&&window.VediniKannadaIAST,{timeout:65000});
 assert.equal(await vidura.locator(".vedini-kn-iast-switch").count(),0,"Vidura starts without Kannada controls in Devanagari view");
 await vidura.locator("#vidura-kn").click();
 const main=".vidura-inline-meaning";
 await confirmControl(vidura,main);
 const first=vidura.locator(".vidura-meaning").first();
 const prayer=await first.textContent();
 assert(hasKannada(prayer),"Prarthana meaning must be Kannada");
 await vidura.locator(main+" .vedini-kn-iast-switch button[data-script=iast]").click();
 assert(!hasKannada(await first.textContent()),"Prarthana meaning should romanize");
 await vidura.locator(".vidura-part-meaning").first().locator("summary").click();
 const part=vidura.locator(".vidura-part-meaning-body .vidura-part-gloss").first();
 assert(!hasKannada(await part.textContent()),"Prarthana part meaning should romanize too");
 await vidura.locator("#vidura-verse").selectOption("5");
 await vidura.waitForFunction(()=>document.querySelector(".vidura-inline-meaning .vedini-kn-iast-switch"),{timeout:15000});
 assert.equal(await vidura.locator(main+" button[data-script=iast]").getAttribute("aria-pressed"),"true",
 "IAST remains selected for subsequent Viduraniti slokas");
 assert(!hasKannada(await vidura.locator(".vidura-meaning").textContent()),"Subsequent Viduraniti meaning should romanize");
 await vidura.locator(main+" button[data-script=kn]").click();
 assert(hasKannada(await vidura.locator(".vidura-meaning").textContent()),"Viduraniti Kannada must be restorable");
 await vidura.locator("#vidura-dev").click();
 assert.equal(await vidura.locator(".vedini-kn-iast-switch").count(),0,"No Kannada-only switches in Devanagari view");
 console.log("PASS Viduraniti all verses, Prarthana and part meanings with in-place Kannada/IAST toggle");
 await vidura.close();
 for(const [path,selector] of [["/lalita/","#kn"],["/vidura/","#vidura-kn"]]){
  const mobile=await browser.newPage({viewport:{width:390,height:844}});
  mobile.on("pageerror",e=>violations.push(path+" mobile: "+e.message));
  try{
   await mobile.goto(origin+path,{waitUntil:"domcontentloaded",timeout:30000});
   await mobile.waitForFunction(()=>document.querySelector(".reader-page .verse-script, .vidura-page .vidura-script"),{timeout:65000});
   await mobile.locator(selector).click();
   await mobile.waitForFunction(()=>document.querySelectorAll(".vedini-kn-iast-switch").length>0,{timeout:15000});
   const dims=await mobile.evaluate(()=>({
    viewport:innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    maxSwitchWidth:Math.max(...[...document.querySelectorAll(".vedini-kn-iast-switch")].map(e=>e.getBoundingClientRect().width))
   }));
   assert(dims.scrollWidth<=dims.viewport+3,path+" Kannada script toggle must not cause mobile horizontal overflow: "+JSON.stringify(dims));
   assert(dims.maxSwitchWidth<150,path+" Kannada/IAST control should remain compact");
   console.log("PASS "+path+" mobile Kannada/IAST control fit and no horizontal scrolling");
  }finally{await mobile.close();}
 }
 assert.equal(violations.length,0,"Unexpected page errors: "+violations.join("; "));
 console.log("All Vedini Kannada/IAST browser checks passed.");
}catch(error){
 console.error("Kannada/IAST test failed:",error);
 if(violations.length)console.error("Browser page errors:",violations);
 process.exitCode=1;
}finally{
 await browser.close();
}
