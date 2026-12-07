import assert from "node:assert/strict";
import {chromium} from "playwright";

const origin="http://127.0.0.1:8765";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const errors=[];
const hasKannada=s=>/[\u0c80-\u0cff]/u.test(s||"");
async function open(path,viewport={width:1260,height:850}){
 const page=await browser.newPage({viewport});
 page.on("pageerror",e=>errors.push(path+": "+e.message));
 await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:30000});
 return page;
}
async function ready(page,path){
 await page.waitForFunction(()=>{
  const page=document.querySelector(".reader-page,.vidura-page");
  if(!page||!window.VediniKannadaIAST||!page.querySelector("#vedini-reading-language"))return false;
  if(page.classList.contains("names-reference"))return page.querySelectorAll("#name-rows tr").length>=1000;
  return !!page.querySelector(".verse-script,.full-verse-card,.vidura-script");
 },{timeout:65000});
 assert.equal(await page.locator("#vedini-reading-language").count(),1,path+" should expose one language dropdown");
 assert.deepEqual(await page.locator("#vedini-reading-language option").allTextContents(),["Sanskrit","ಕನ್ನಡ"],path+" must not treat IAST as a separate language");
 assert.equal(await page.locator(".vedini-roman-toggle").count(),1,path+" should have one contextual IAST switch");
 assert.equal(await page.locator(".vedini-roman-toggle").isVisible(),false,path+" IAST must be hidden in Sanskrit mode");
 assert.equal(await page.locator(".vedini-kn-iast-switch").count(),0,path+" repeated per-meaning toggles should be removed");
 assert.equal(await page.locator(".vedini-script-legacy:visible").count(),0,path+" legacy large script tabs should be hidden");
}
async function lang(page,value){
 await page.locator("#vedini-reading-language").selectOption(value);
 assert.equal(await page.locator("#vedini-reading-language").inputValue(),value);
 assert.equal(await page.locator(".vedini-roman-toggle").isVisible(),value==="kn");
 const select=page.locator("#vedini-reading-language");
 assert.equal(await select.getAttribute("lang"),value==="kn"?"kn":"en",
   "Language dropdown should use the correct typeface");
}
async function fontMetrics(page,selector){
 const locator=page.locator(selector).first();
 await locator.waitFor({state:"attached",timeout:15000});
 return locator.evaluate(el=>({
  size:parseFloat(getComputedStyle(el).fontSize),
  lineHeight:parseFloat(getComputedStyle(el).lineHeight),
  weight:parseFloat(getComputedStyle(el).fontWeight)
 }));
}
function assertComparableScript(sanskrit,kannada,label){
 assert(Math.abs(sanskrit.size-kannada.size)<=1.1,
  label+" Sanskrit and Kannada scripture should share font sizes: "+JSON.stringify({sanskrit,kannada}));
 assert(Math.abs(sanskrit.lineHeight-kannada.lineHeight)<=3,
  label+" Sanskrit and Kannada should have consistent line height: "+JSON.stringify({sanskrit,kannada}));
}

async function roman(page,on=true){
 const b=page.locator(".vedini-roman-toggle");
 if((await b.getAttribute("aria-pressed"))!==(on?"true":"false"))await b.click();
 assert.equal(await b.getAttribute("aria-pressed"),String(on));
}
async function hero(page,title,{visibleIntro=false}={}){
 const h=page.locator(".vedini-collection-hero");
 assert.equal(await h.count(),1,title+" should have one shared hero");
 assert.equal((await h.locator("h1").textContent()).trim(),title,"Hero should keep collection title");
 if(visibleIntro){
  assert.equal(await h.locator("details.about-lalita").count(),0,"Lalita introduction should not be collapsed into About");
  assert.equal(await h.locator(".vedini-hero-subtitle").count(),0,"Remove the former Lalita subtitle");
  const intro=h.locator(".vedini-lalita-intro");
  assert.equal(await intro.count(),1,"Lalita introduction must be visible under title");
  const txt=await intro.textContent();
  assert(txt.includes("Lalitā Sahasranāma is a sacred hymn of one thousand names"),"Preserve original opening sentence");
  assert(txt.includes("Brahmāṇḍa Purāṇa"),"Preserve the source reference");
  assert(txt.endsWith("traditionally recited both as devotion and as contemplation."),"Stop at the user-approved final sentence");
  assert(!txt.includes("Vedini presents it śloka by śloka"),"Remove the unrequested additional sentence");
  const format=await intro.evaluate(el=>{
   const css=getComputedStyle(el),r=el.getBoundingClientRect();
   return {fontSize:parseFloat(css.fontSize),lineHeight:parseFloat(css.lineHeight),width:r.width,visible:r.height>0};
  });
  assert(format.visible&&format.fontSize>=15&&format.lineHeight>=24&&format.width<=855,
    "Introduction needs legible editorial typography: "+JSON.stringify(format));
  const heroFormat=await h.evaluate(el=>{
    const heroStyle=getComputedStyle(el);
    const heading=getComputedStyle(el.querySelector("h1"));
    const intro=getComputedStyle(el.querySelector(".vedini-lalita-intro"));
    const rect=el.getBoundingClientRect();
    return {
      cornerRadius:parseFloat(heroStyle.borderTopLeftRadius),
      topBorder:parseFloat(heroStyle.borderTopWidth),
      background:heroStyle.backgroundImage,
      italic:heading.fontStyle,
      titleAlign:heading.textAlign,
      introAlign:intro.textAlign,
      introWidth:el.querySelector(".vedini-lalita-intro").getBoundingClientRect().width,
      heroWidth:rect.width,
      viewport:innerWidth,
      pageScrollWidth:document.documentElement.scrollWidth
    };
  });
  assert(heroFormat.cornerRadius===0&&heroFormat.topBorder===0,
    "InnerDivine-style hero must be a full-width band, not a rounded card: "+JSON.stringify(heroFormat));
  assert(heroFormat.background.includes("gradient")&&heroFormat.italic==="italic",
    "Hero needs its soft gradient and italic editorial title: "+JSON.stringify(heroFormat));
  assert(heroFormat.titleAlign==="center"&&heroFormat.introAlign==="center",
    "Title and introduction should both be centered: "+JSON.stringify(heroFormat));
  assert(heroFormat.introWidth<=805&&heroFormat.heroWidth>=heroFormat.viewport*.78,
    "Hero must be wide, with constrained readable text: "+JSON.stringify(heroFormat));
  assert(heroFormat.pageScrollWidth<=heroFormat.viewport+3,
    "Hero must not create horizontal overflow: "+JSON.stringify(heroFormat));
  return;
 }
 if(title==="Viduranītiḥ"){
  assert.equal(await h.locator(".vedini-hero-subtitle").count(),0,"Viduraniti hero should not have a separate subtitle");
  assert.equal(await h.locator("details.about-lalita").count(),0,"Viduraniti introduction should be visible like Lalita");
  const intro=h.locator(".vedini-vidura-intro");
  assert.equal(await intro.count(),1,"Viduraniti meaning introduction should be visible");
  const text=await intro.textContent();
  assert(text.includes("Vidura's counsel to Dhṛtarāṣṭra")&&text.includes("25 selected verses"),
    "Keep Viduraniti's existing introduction text");
  const visuals=await h.evaluate(el=>{
   const hero=getComputedStyle(el),headline=getComputedStyle(el.querySelector("h1"));
   const description=getComputedStyle(el.querySelector(".vedini-vidura-intro"));
   return {radius:parseFloat(hero.borderTopLeftRadius),titleItalic:headline.fontStyle,
    titleAlign:headline.textAlign,descAlign:description.textAlign,descSize:parseFloat(description.fontSize),
    introHeight:el.querySelector(".vedini-vidura-intro").getBoundingClientRect().height};
  });
  assert(visuals.radius===0&&visuals.titleItalic==="italic"&&visuals.titleAlign==="center"&&
   visuals.descAlign==="center"&&visuals.descSize>=15&&visuals.introHeight>50,
   "Viduraniti should match Lalita's readable editorial hero: "+JSON.stringify(visuals));
  return;
 }
 const details=h.locator("details.about-lalita");
 assert.equal(await details.count(),1,"Other collections retain their own expandable About");
 await details.locator("summary").click();
 assert.equal(await details.evaluate(e=>e.open),true,"About should expand in place");
 await details.locator("summary").click();
 assert.equal(await details.evaluate(e=>e.open),false,"About should collapse in place");
}
try{
 const page=await open("/lalita/");
 await ready(page,"Lalita");
 await hero(page,"Lalitā Sahasranāma",{visibleIntro:true});
 assert.equal(await page.evaluate(()=>VediniKannadaIAST.transliterate("ಕನ್ನಡ ಅರ್ಥ ಮತ್ತು ಮಹತ್ವ, ಶ್ರೀಮಾತಾ.")),"kannaḍa artha mattu mahatva, śrīmātā.");
 const lalitaSanskrit=await fontMetrics(page,".verse-script.devanagari");
 await lang(page,"kn");
 const lalitaKannada=await fontMetrics(page,".verse-script.kannada");
 assertComparableScript(lalitaSanskrit,lalitaKannada,"Lalita");
 await page.locator("details.name-details").first().locator(":scope > summary").click();
 const detail=page.locator(".reader-page .name-significance").first();
 await detail.locator(":scope > summary").click();
 const before=await detail.locator(".deeper-reading").textContent();
 assert(hasKannada(before),"Lalita should display original Kannada meaning");
 await roman(page);
 assert(!hasKannada(await detail.locator(".deeper-reading").textContent()),"IAST romanizes meaning within the same open panel");
 assert(await detail.evaluate(e=>e.open),"Roman mode should not close expanded meanings");
 await roman(page,false);
 assert.equal(await detail.locator(".deeper-reading").textContent(),before,"Kannada must restore exactly");
 await roman(page,true);
 await page.locator("#verse-next").click();
 assert.equal(await page.locator(".vedini-roman-toggle").getAttribute("aria-pressed"),"true","IAST preference should survive navigating verses");
 await page.locator("#verse-selector").selectOption("d-1");
 const phrase=page.locator(".dhyana-phrase-section .phrase-simple-meaning").first();
 await phrase.waitFor({state:"attached"});
 assert(!hasKannada(await phrase.textContent()),"Dhyana explanation should be romanized");
 await roman(page,false);
 assert(hasKannada(await phrase.textContent()),"Dhyana explanation restores Kannada");
 await lang(page,"dev");
 assert.equal(await page.locator("#dev").getAttribute("aria-pressed"),"true","Original Devanagari renderer stays wired");
 console.log("PASS Lalita compact collection hero, Kannada-only IAST, meanings and Dhyana");
 await page.close();

 const full=await open("/lalita/index.html?mode=full");
 await ready(full,"Full Chanting");
 await full.waitForFunction(()=>document.querySelectorAll(".full-verse-card").length===187,{timeout:65000});
 await lang(full,"kn");
 await full.evaluate(()=>{const i=document.querySelector("#reader-show-meaning");i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}));});
 await roman(full);
 const last=full.locator("#verse-cards .full-verse-card .full-simple p").last();
 assert(!hasKannada(await last.textContent()),"IAST romanizes all 183 Kannada verse summaries");
 assert(hasKannada(await full.locator(".full-verse-card .full-script").first().textContent()),"Sanskrit chant script must remain unchanged");
 await roman(full,false);
 assert(hasKannada(await last.textContent()),"Kannada is restored");
 console.log("PASS Full Chanting still has 187 cards, original chanting and contextual IAST");
 await full.close();

 const names=await open("/lalita/names.html");
 await ready(names,"Nāmāvalī");
 await hero(names,"Lalitā Sahasranāma");
 assert.equal(await names.locator("#name-rows tr").count(),1000,"Nāmāvalī must keep 1000 names");
 assert.equal(await names.locator('.lalita-view-switcher a').count(),3,"Keep all three original Lalita views");
 assert.equal(await names.locator("#practice-dock").count(),1,"Keep Nāmāvalī's existing player");
 const namesSanskrit=await fontMetrics(names,".namavali-dev[lang=sa]");
 await lang(names,"kn");
 const namesKannada=await fontMetrics(names,".namavali-dev[lang=kn]");
 assertComparableScript(namesSanskrit,namesKannada,"Namavali");
 const meaning=names.locator("#name-rows tr:first-child td:nth-child(3)");
 const original=await meaning.textContent();
 assert(hasKannada(original),"Nāmāvalī meaning should be Kannada");
 await roman(names);
 assert(!hasKannada(await meaning.textContent()),"Nāmāvalī meaning romanizes");
 assert.equal(await names.locator(".namavali-dev").first().isVisible(),false,"IAST script should be prominent when selected");
 assert.equal(await names.locator(".namavali-iast").first().isVisible(),true,"Use existing original Nāmāvalī IAST text");
 await roman(names,false);
 assert.equal(await meaning.textContent(),original,"Nāmāvalī Kannada meaning restores");
 await names.locator("#name-range").selectOption("1");
 assert.equal(await names.locator("#name-rows tr").count(),200,"Name range filters still work");
 await lang(names,"dev");
 assert.equal(await names.locator(".vedini-roman-toggle").isVisible(),false,"IAST unavailable in Sanskrit");
 console.log("PASS standalone Nāmāvalī hero, 1000-name table, name filters, Kannada with optional IAST");
 await names.close();

 const vidura=await open("/vidura/");
 await ready(vidura,"Viduraniti");
 await hero(vidura,"Viduranītiḥ");
 const viduraSanskrit=await fontMetrics(vidura,'.vidura-script[lang="sa"]');
 await lang(vidura,"kn");
 const viduraKannada=await fontMetrics(vidura,'.vidura-script[lang="kn"]');
 assertComparableScript(viduraSanskrit,viduraKannada,"Viduraniti");
 // Viduranīti now shares Lalitā's compact, rounded title-selector navigation,
 // replacing the old underlined Previous/Next text menu.
 assert.equal(await vidura.locator("#vidura-verse-index.vedini-vidura-verse-nav .verse-step").count(),2,
  "Viduraniti must have Previous and Next arrows beside the titled dropdown");
 const navStyle=await vidura.locator("#vidura-verse-index").evaluate(nav=>{
  const prev=nav.querySelector("#vidura-prev-verse"),select=nav.querySelector("#vidura-verse");
  const p=getComputedStyle(prev),s=getComputedStyle(select);
  return {prevFont:p.fontFamily,prevRadius:parseFloat(p.borderTopLeftRadius),
   selectFont:s.fontFamily,selectRadius:parseFloat(s.borderTopLeftRadius)};
 });
 assert(navStyle.prevFont.includes("Georgia")&&navStyle.selectFont.includes("Georgia")&&
  navStyle.prevRadius>=7&&navStyle.selectRadius>=7,
  "Viduraniti should match Lalita's compact rounded title dropdown: "+JSON.stringify(navStyle));
 const prayer=vidura.locator(".vidura-meaning").first();
 const orig=await prayer.textContent();
 assert(hasKannada(orig),"Viduraniti meaning must exist in Kannada");
 await roman(vidura);
 assert(!hasKannada(await prayer.textContent()),"Prarthana meaning romanizes");
 await vidura.locator("#vidura-verse").selectOption("5");
 assert.equal(await vidura.locator(".vedini-roman-toggle").getAttribute("aria-pressed"),"true","IAST stays selected across Viduraniti verses");
 await roman(vidura,false);
 assert(hasKannada(await vidura.locator(".vidura-meaning").textContent()),"Kannada restores");
 await lang(vidura,"dev");
 console.log("PASS Viduraniti collection hero, original play controls, Prarthana and contextual IAST");
 await vidura.close();

 for(const path of ["/lalita/","/vidura/","/lalita/names.html"]){
  const mobile=await open(path,{width:390,height:844});
  try{
   await ready(mobile,path+" mobile");
   if(path==="/lalita/")await hero(mobile,"Lalitā Sahasranāma",{visibleIntro:true});
   await lang(mobile,"kn");
   await roman(mobile);
   const bounds=await mobile.evaluate(()=>{
    const pick=document.querySelector(".vedini-compact-script-picker").getBoundingClientRect();
    const input=document.querySelector(".lalita-search-field input,.vidura-search input").getBoundingClientRect();
    const toggle=document.querySelector(".vedini-roman-toggle").getBoundingClientRect();
    return {viewport:innerWidth,content:document.documentElement.scrollWidth,search:input.width,pick:pick.width,alignment:Math.abs(input.top-pick.top),toggle:toggle.width};
   });
   assert(bounds.content<=bounds.viewport+3,path+" mobile overflow: "+JSON.stringify(bounds));
   assert(bounds.search>=85,path+" search should remain usable: "+JSON.stringify(bounds));
   assert(bounds.alignment<=10,path+" Search and language should remain on a single row: "+JSON.stringify(bounds));
   console.log("PASS mobile "+path+" compact search, language and contextual IAST");
  }finally{await mobile.close();}
 }
 assert.equal(errors.length,0,"Unexpected browser errors: "+errors.join("; "));
 console.log("All Vedini collection hero and contextual Kannada IAST tests passed");
}catch(e){
 console.error("Vedini hero/IAST test failed:",e);
 if(errors.length)console.error("Browser errors:",errors);
 process.exitCode=1;
}finally{await browser.close()}
