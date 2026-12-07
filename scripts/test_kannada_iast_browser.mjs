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
 assert.equal(await page.locator(".vedini-roman-toggle").isVisible(),value==="kn","Simple Roman Kannada option appears only in Kannada mode");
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
 const lalitaSanskrit=await fontMetrics(page,".verse-script.devanagari");
 await lang(page,"kn");
 const lalitaKannada=await fontMetrics(page,".verse-script.kannada");
 assertComparableScript(lalitaSanskrit,lalitaKannada,"Lalita");
 assert(hasKannada(await page.locator(".verse-script.kannada").first().textContent()),"Lalita śloka must use Kannada");
 assert(!hasKannada(await page.locator(".verse-iast").first().textContent()),"Lalita IAST remains a separate Sanskrit transliteration");
 const name=page.locator(".name-section .name-details").first();
 assert(hasKannada(await name.locator(".name-essence").textContent()),"Name meaning must be Kannada");
 await name.locator(":scope > summary").click();
 const word=page.locator(".name-section .word-translation").first();
 assert(hasKannada(await word.textContent()),"Word-by-word meaning stays Kannada, not romanized Kannada");
 const detail=page.locator(".reader-page .name-significance").first();
 await detail.locator(":scope > summary").click();
 assert(hasKannada(await detail.locator(".deeper-reading").textContent()),"Significance explanation stays Kannada");
 const romanButton=page.locator(".vedini-roman-toggle");
 await romanButton.click();
 const romanMeaning=await name.locator(".name-essence").textContent();
 assert(!hasKannada(romanMeaning),"Roman toggle renders meaning in English letters");
 assert(!/[āīūṛṝḷēōṭḍṇṅñśṣṃḥ]/u.test(romanMeaning),"Roman mode must not show scholarly diacritics");
 assert(!hasKannada(await word.textContent()),"Roman mode covers word-by-word explanations");
 assert(!hasKannada(await detail.locator(".deeper-reading").textContent()),"Roman mode covers deeper explanations");
 assert(hasKannada(await page.locator(".verse-script.kannada").textContent()),"Roman mode must preserve Kannada śloka");
 assert(!hasKannada(await page.locator(".verse-iast").textContent()),"Sanskrit IAST remains independent");
 await romanButton.click();
 assert(hasKannada(await name.locator(".name-essence").textContent()),"Second tap restores original Kannada");

 const benefits=page.locator(".name-benefit-line[lang=en]");
 assert.equal(await benefits.count(),0,"English-only benefits must not appear within Kannada name cards");
 await page.locator("#verse-next").click();
 assert(hasKannada(await page.locator(".name-section .name-essence").first().textContent()),"Kannada stays selected across verses");
 await lang(page,"dev");
 assert(!hasKannada(await page.locator(".name-section .name-essence").first().textContent()),"Sanskrit/English mode restores English explanations");
 console.log("PASS Lalita Kannada source, IAST, meanings, word study, and English switch");
 await page.close();

 const full=await open("/lalita/index.html?mode=full");
 await ready(full,"Full Chanting");
 await full.waitForFunction(()=>document.querySelectorAll(".full-verse-card").length===187,{timeout:65000});
 await lang(full,"kn");
 await full.evaluate(()=>{const i=document.querySelector("#reader-show-meaning");i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}));});
 assert(hasKannada(await full.locator(".full-verse-card .full-script").first().textContent()),"Full chanting script must be Kannada");
 assert(hasKannada(await full.locator("#verse-cards .full-verse-card .full-simple p").last().textContent()),"Full chanting explanations must stay in Kannada");
 console.log("PASS Full Chanting 187 cards and Kannada meanings");
 await full.close();

 const names=await open("/lalita/names.html");
 await ready(names,"Nāmāvalī");
 await hero(names,"Lalitā Sahasranāma");
 assert.equal(await names.locator("#name-rows tr").count(),1000,"Nāmāvalī must keep 1000 names");
 await lang(names,"kn");
 assert(hasKannada(await names.locator("#name-rows tr:first-child td:nth-child(3)").textContent()),"Nāmāvalī explanations must remain Kannada");
 await lang(names,"dev");
 assert(!hasKannada(await names.locator("#name-rows tr:first-child td:nth-child(3)").textContent()),"English names meanings return");
 console.log("PASS Nāmāvalī 1000 names and stable language selection");
 await names.close();

 const vidura=await open("/vidura/");
 await ready(vidura,"Viduranīti");
 await hero(vidura,"Viduranītiḥ");
 const viduraSanskrit=await fontMetrics(vidura,'.vidura-script[lang="sa"]');
 await lang(vidura,"kn");
 const viduraKannada=await fontMetrics(vidura,'.vidura-script[lang="kn"]');
 assertComparableScript(viduraSanskrit,viduraKannada,"Viduraniti");
 assert(hasKannada(await vidura.locator(".vidura-meaning").first().textContent()),"Viduraniti meaning must be Kannada");
 assert(!hasKannada(await vidura.locator(".vidura-iast").first().textContent()),"Viduraniti Sanskrit IAST remains separate");
 await vidura.locator("#vidura-verse").selectOption("5");
 assert(hasKannada(await vidura.locator(".vidura-meaning").first().textContent()),"Viduraniti Kannada should survive navigation");
 console.log("PASS Viduraniti Kannada reading and Sanskrit IAST");
 await vidura.close();

 for(const path of ["/lalita/","/vidura/","/lalita/names.html"]){
  const mobile=await open(path,{width:390,height:844});
  try{
   await ready(mobile,path+" mobile");
   await lang(mobile,"kn");
   const metrics=await mobile.evaluate(()=>({viewport:innerWidth,content:document.documentElement.scrollWidth}));
   assert(metrics.content<=metrics.viewport+3,path+" mobile overflow: "+JSON.stringify(metrics));
   assert.equal(await mobile.locator(".vedini-roman-toggle").isVisible(),true,"One contextual Roman Kannada button on mobile");
   console.log("PASS mobile "+path+" no mixed-language controls or overflow");
  }finally{await mobile.close();}
 }
 assert.equal(errors.length,0,"Unexpected browser errors: "+errors.join("; "));
 console.log("All Vedini Kannada and Sanskrit IAST display checks passed");
}catch(e){
 console.error("Vedini Kannada/IAST test failed:",e);
 if(errors.length)console.error("Browser errors:",errors);
 process.exitCode=1;
}finally{await browser.close()}
