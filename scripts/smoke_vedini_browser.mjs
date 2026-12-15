import assert from "node:assert/strict";
import {chromium} from "playwright";

const root="http://127.0.0.1:8765";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const results=[];
async function open(path,viewport){
 const page=await browser.newPage({viewport});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(root+path,{waitUntil:"domcontentloaded",timeout:30000});
 await page.locator(".vedini-site-header").waitFor();
 return {page,errors};
}
async function checkLibraryMenu(page,path){
 const navigation=page.locator(".vedini-site-header .site-tabs");
 const headings=await navigation.locator("a.site-tab").allTextContents();
 assert.deepEqual(headings,["Home","Library","About"],path+" must have same header navigation");
 const holder=page.locator(".vedini-library-nav");
 await holder.waitFor();
 const links=holder.locator(".vedini-library-menu a");
 assert.equal(await links.count(),3,path+" Library menu should contain exactly two available chants and Library");
 const destinations=await links.evaluateAll(items=>items.map(a=>new URL(a.href).pathname));
 assert(destinations[0].endsWith("/lalita/"),path+" Lalita should open the canonical reader directly");
 assert(destinations[1].endsWith("/vidura/index.html"),path+" Viduraniti quick link");
 assert(destinations[2].endsWith("/library.html"),path+" full Library link");
 const toggle=holder.locator(".vedini-library-toggle");
 await holder.locator("a.site-tab").hover();
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),true,path+" Library should open on hover");
 await toggle.focus();
 await page.keyboard.press("Escape");
 assert.equal(await toggle.getAttribute("aria-expanded"),"false",path+" Escape must close Library");
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),false,path+" closed dropdown must not remain visible");
 await toggle.click();
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),true,path+" dropdown should open on button click");
 await page.keyboard.press("Escape");
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),false,path+" Escape should close clicked dropdown");
 await holder.locator("a.site-tab").hover();
 await toggle.focus();
 await page.mouse.move(1,1);
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),false,
  path+" Library must close when a pointer leaves a focused menu");
 await page.evaluate(()=>document.activeElement?.blur());
 await toggle.evaluate(button=>{
  button.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:"touch"}));
  button.focus();
  button.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerType:"touch"}));
  button.click();
 });
 assert.equal(await toggle.getAttribute("aria-expanded"),"true",
  path+" first mobile tap must open Library, not immediately close it");
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),true,
  path+" mobile tap must show collection menu");
 await toggle.evaluate(button=>button.click());
 assert.equal(await holder.locator(".vedini-library-menu").isVisible(),false,
  path+" second mobile tap must close Library");
 console.log("PASS Library hover, click, keyboard and navigation consistency "+path);
}
async function checkTitledLalitaDropdown(page){
 const picker=page.locator("#verse-selector");
 await page.waitForFunction(()=>document.querySelector("#verse-selector")?.options.length===187,{timeout:65000});
 assert.equal(await picker.isVisible(),true,"Lalita's native title dropdown should be visible");
 const options=await picker.evaluate(el=>Array.from(el.options).map(x=>({value:x.value,text:x.textContent})));
 assert.equal(options.length,187,"Four Dhyana plus all 183 Lalita verses");
 for(const option of options){
  assert(option.text.includes(" · "),"Each Dhyana/sloka needs a meaning-based title: "+option.value);
  assert(option.text.length<=115,"Keep native menu entries compact: "+option.text);
 }
 assert.equal(options[4].value,"s-1");
 assert.equal(options[4].text,"Śloka 1 · The Divine Mother and Her Manifestation");
 assert.equal(options.at(-1).value,"s-183");
 assert.equal(options.at(-1).text,"Śloka 183 · The Union of Śiva and Śakti");
 const hiddenRail=page.locator("#verse-rail");
 assert.equal(await hiddenRail.isVisible(),false,"The old long numbered strip must not compete with native dropdown");
 assert.equal(await hiddenRail.locator("button").count(),0,"Avoid building 183 unused numbered buttons");
 await picker.selectOption("s-183");
 await page.waitForFunction(()=>document.querySelector("#verse-cards .card#verse-183"),{timeout:25000});
 assert((await page.locator("#verse-183 .card-head").textContent()).includes("The Union of Śiva and Śakti"),
  "Verse header must carry its title without changing reading layout");
 assert.equal(await page.locator("#verse-183 .verse-reading-panel").count(),1,"Keep existing verse-left panel");
 assert.equal(await page.locator("#verse-183 .verse-names-panel").count(),1,"Keep existing word-by-word panel");
 await picker.selectOption("d-3");
 await page.waitForFunction(()=>document.querySelector("#dhyana-cards .card#dhyana-3"),{timeout:25000});
 assert((await page.locator("#dhyana-3 .card-head").textContent()).includes("Lotus-Seated Goddess of Wisdom and Peace"));
 await picker.selectOption("s-1");
 await page.waitForFunction(()=>document.querySelector("#verse-cards .card#verse-1"),{timeout:25000});
 await page.locator("#search").fill("Kuṇḍalinī & Cakras");
 await page.waitForFunction(()=>document.querySelector('#search-results:not([hidden]) .search-result[data-number="38"]'),{timeout:15000});
 assert((await page.locator('#search-results .search-result[data-number="38"]').textContent()).includes("Mūlādhāra"),
  "Tags should make the source verse discoverable and the result should show its title");
 await page.locator("#search").fill("");
 console.log("PASS Lalita all 183 titled options, four Dhyana entries, native dropdown, unchanged card layout and searchable tags");
}



async function checkWideReaderToolbar(page,path){
 await page.setViewportSize({width:1800,height:900});
 const layout=await page.evaluate(()=>{
  const vid=!!document.querySelector(".vidura-page");
  const nav=document.querySelector(vid?".vidura-view-switcher":".lalita-view-switcher").getBoundingClientRect();
  const search=document.querySelector(vid?"#vidura-search":"#search").getBoundingClientRect();
  const picker=document.querySelector(".vedini-reading-controls").getBoundingClientRect();
  const toolbar=document.querySelector(vid?".vidura-reader-toolbar":".lalita-reader-toolbar").getBoundingClientRect();
  return {menuRight:nav.right,menuY:nav.y,searchLeft:search.left,searchY:search.y,
   searchRight:search.right,pickerLeft:picker.left,pickerRight:picker.right,
   toolbarRight:toolbar.right,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
 });
 assert(Math.abs(layout.menuY-layout.searchY)<=15&&layout.menuRight<=layout.searchLeft+4&&
  layout.searchRight<=layout.pickerLeft+4&&layout.pickerRight<=layout.toolbarRight+4&&
  layout.scrollWidth<=layout.viewport+4,
  path+" wide desktop must fit tabs, search and language in one non-overlapping row: "+JSON.stringify(layout));
 await page.setViewportSize({width:1280,height:800});
}
async function checkReaderLayoutAndSpeed(page,path){
  // Lalitā shares the same bounded chanting speed but defaults to 1.00×.
  if(path.includes("lalita")){
   const speed=page.locator("#chant-speed");
   assert.equal(await speed.count(),1,"Lalita speed control must exist");
   const meta=await speed.evaluate(el=>({min:el.min,max:el.max,step:el.step,value:el.value}));
   assert.deepEqual({...meta,value:Number(meta.value)},{min:"0.90",max:"1.10",step:"0.05",value:1},
    "Lalita speed range and default should match Viduraniti");
   assert.equal(await page.locator("#chant-speed-value").textContent(),"1.00×");
  }
 await page.waitForFunction(()=>document.querySelector("#vedini-reading-language"),{timeout:15000});
 const metrics=await page.evaluate(()=>{
  const vid=!!document.querySelector(".vidura-page");
  const menu=document.querySelector(vid?".vidura-view-switcher":".lalita-view-switcher");
  const search=document.querySelector(vid?"#vidura-search":"#search");
  const script=document.querySelector("#vedini-reading-language");
  const toolbar=document.querySelector(vid?".vidura-reader-toolbar":".lalita-reader-toolbar");
  const box=el=>el?.getBoundingClientRect();
  return {menu:box(menu),search:box(search),script:box(script),toolbar:box(toolbar),
   screen:innerWidth,scrollWidth:document.documentElement.scrollWidth};
 });
 const {menu,search,script,toolbar}=metrics;
 assert(menu&&search&&script&&toolbar,path+" toolbar controls must exist");
 const rowIsShared=Math.abs(menu.top-search.top)<Math.max(menu.height,search.height);
 assert((rowIsShared?menu.right<=search.left+4:menu.bottom<=search.top+4)&&
        (rowIsShared?menu.right<=script.left+4:menu.bottom<=script.top+4),
  path+" tabs and search must not overlap, whether on one row or two: "+JSON.stringify(metrics));
 assert(search.right<=script.left+4,
  path+" Search must not overlap language selector: "+JSON.stringify(metrics));
 assert(search.left>=toolbar.left-4&&script.right<=toolbar.right+4,
  path+" controls must stay inside toolbar: "+JSON.stringify(metrics));
 assert(metrics.scrollWidth<=metrics.screen+4,
  path+" must not cause horizontal scrolling: "+JSON.stringify(metrics));
 // Recheck with Kannada active, when the IAST button widens the language control.
 const language=page.locator("#vedini-reading-language");
 await language.selectOption("kn");
 const kannada=await page.evaluate(()=>{
  const vid=!!document.querySelector(".vidura-page");
  const search=document.querySelector(vid?"#vidura-search":"#search").getBoundingClientRect();
  const picker=document.querySelector(".vedini-reading-controls").getBoundingClientRect();
  const menu=document.querySelector(vid?".vidura-view-switcher":".lalita-view-switcher").getBoundingClientRect();
  return {searchRight:search.right,pickerLeft:picker.left,menuBottom:menu.bottom,
   searchTop:search.top,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
 });
 assert(kannada.searchRight<=kannada.pickerLeft+4&&
  (rowIsShared?menu.right<=search.left+4:kannada.menuBottom<=kannada.searchTop+4)&&
  kannada.scrollWidth<=kannada.viewport+4,
  path+" Kannada/IAST must not overlap Search or tabs: "+JSON.stringify(kannada));
 const scriptBounds=await page.evaluate(()=>{
   const toolbar=document.querySelector(".lalita-reader-toolbar,.vidura-reader-toolbar");
   const control=toolbar.querySelector(".vedini-reading-controls");
   const outer=toolbar.getBoundingClientRect(),c=control.getBoundingClientRect();
   return {right:outer.right,controlRight:c.right,children:[...control.querySelectorAll("select,button:not([hidden])")].map(x=>x.getBoundingClientRect().right)};
 });
 assert(scriptBounds.controlRight<=scriptBounds.right+3&&
   scriptBounds.children.every(x=>x<=scriptBounds.right+3),
   path+" language and IAST controls must fit inside the menu: "+JSON.stringify(scriptBounds));
 await language.selectOption("dev");
 if(path.includes("lalita")){
  const name=page.locator(".name-section .name-summary-grid").first();
  await name.waitFor({state:"attached",timeout:15000});
  const textMetrics=await name.evaluate(el=>({
   original:parseFloat(getComputedStyle(el.querySelector(".name-written")).fontSize),
   roman:parseFloat(getComputedStyle(el.querySelector(".name-roman")).fontSize),
   meaning:parseFloat(getComputedStyle(el.querySelector(".name-essence")).fontSize)
  }));
  assert(textMetrics.original>=17&&textMetrics.roman>=15&&textMetrics.meaning>=15,
   path+" Lalita name scripts and meanings must be legible: "+JSON.stringify(textMetrics));
  const meta=await name.evaluate(el=>{
   const slot=el.querySelector(".name-inline-wisdom-slot");
   const groups=[...slot.querySelectorAll(".name-inline-wisdom, .name-benefit-line")];
   const rect=slot.getBoundingClientRect(),pane=el.getBoundingClientRect();
   return {width:rect.width,paneWidth:pane.width,
    labels:groups.map(g=>g.getAttribute("aria-label")),
    symbols:groups.map(g=>g.querySelector(".name-symbol")?.textContent),
    visibleLabels:groups.reduce((n,g)=>n+g.querySelectorAll(".name-meta-label").length,0),
    ys:groups.map(g=>g.getBoundingClientRect().y),
    font:groups[0]?parseFloat(getComputedStyle(groups[0]).fontSize):0,
    meaningTop:el.querySelector(".name-essence").getBoundingClientRect().top,
    identityBottom:el.querySelector(".name-identity-inline").getBoundingClientRect().bottom,
    viewport:innerWidth};
  });
  assert(meta.width>=meta.paneWidth*.7&&meta.font>=15&&
   meta.labels[0]==="Significance"&&meta.labels[1]?.startsWith("Suggested benefit")&&
   meta.symbols[0]==="✧"&&meta.symbols[1]==="↗"&&meta.visibleLabels===0&&
   meta.ys[1]>=meta.ys[0]+4,
   path+" insights should be icon-led and stacked, not labelled cards: "+JSON.stringify(meta));
  assert(meta.meaningTop>=meta.identityBottom-4,
   path+" simple meaning should follow Sanskrit and IAST vertically: "+JSON.stringify(meta));
  const details=page.locator(".name-section .name-details.compact-name-row").first();
  if(await details.getAttribute("open")===null)await details.locator(":scope > summary").click();
  const word=details.locator(".word-grid.glossary .glossary-row").first();
  await word.waitFor({state:"attached",timeout:15000});
  const fonts=await word.evaluate(el=>({
   devanagari:parseFloat(getComputedStyle(el.querySelector(".word-dev")).fontSize),
   iast:parseFloat(getComputedStyle(el.querySelector(".word-iast")).fontSize),
   translation:parseFloat(getComputedStyle(el.querySelector(".word-translation")).fontSize)
  }));
  assert(fonts.devanagari>=18&&fonts.iast>=15&&fonts.translation>=15,
   path+" word-by-word text must not be tiny or faded: "+JSON.stringify(fonts));

  if(!path.includes("mobile")){
    await page.locator("#verse-selector").selectOption("s-80");
    await page.locator("#vedini-reading-language").selectOption("kn");
    const verse80=await page.locator(".verse-reading-panel").evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return {width:el.clientWidth,scroll:el.scrollWidth,
        weight:Number(getComputedStyle(el.querySelector(".verse-script.kannada")).fontWeight),
        lineMetrics:[...el.querySelectorAll(".verse-line")].map(x=>({
          client:x.clientWidth,scroll:x.scrollWidth,
          textRight:x.querySelector(".line-content")?.getBoundingClientRect().right,
          maxRight:rect.right
        }))};
    });
    assert(verse80.weight>=600&&verse80.scroll<=verse80.width+2&&
      verse80.lineMetrics.every(x=>x.scroll<=x.client+2&&x.textRight<=x.maxRight+2),
      path+" śloka 80 must be bold and wrap fully inside the panel: "+JSON.stringify(verse80));
    await page.locator("#vedini-reading-language").selectOption("dev");
    await page.locator("#verse-selector").selectOption("s-1");
  }
  const panel=page.locator(".verse-reading-panel").first();
  const lines=await panel.evaluate(el=>{
   const l=[...el.querySelectorAll(".verse-script .verse-line")];
   const i=[...el.querySelectorAll(".verse-iast .verse-line")];
   return {scriptCount:l.length,iastCount:i.length,
    scriptSize:parseFloat(getComputedStyle(el.querySelector(".verse-script")).fontSize),
    scriptWidths:l.map(x=>x.getBoundingClientRect().width),
    panelWidth:el.getBoundingClientRect().width};
  });
  assert(lines.scriptCount>=2&&lines.scriptCount===lines.iastCount&&lines.scriptSize>=22&&lines.scriptSize<=27,
   path+" verse and IAST halves should be paired at readable size: "+JSON.stringify(lines));
 }else{
  assert.equal(await page.locator("#vidura-shruti-enabled, script[src*='shruti.js']").count(),0,
   path+" Sa-Pa-Sa drone must be absent");
  // On phones the compact chanting dock defaults to collapsed. Expand its
  // visible toggle before opening More settings, then restore the dock state.
  const dock=page.locator("#vidura-player");
  const wasCollapsed=await dock.evaluate(el=>el.classList.contains("is-collapsed"));
  if(wasCollapsed)await page.locator("#vidura-dock-toggle").click();
  const details=page.locator("#vidura-player .vedini-player-more");
  const speed=details.locator("#vidura-speed");
  assert.equal(await speed.count(),1,path+" speed only in More settings");
  if(!(await details.getAttribute("open")))await details.locator("summary").first().click();
  assert(Math.abs(Number(await speed.inputValue())-.90)<.001,path+" Viduraniti defaults to 0.90×");
  const initialRate=await page.locator("#vidura-audio").evaluate(a=>a.playbackRate);
  assert(Math.abs(initialRate-.90)<.001,path+" audio element must start at 0.90×");
  await speed.evaluate(el=>{
   el.value="0.95";
   el.dispatchEvent(new Event("input",{bubbles:true}));
  });
  const liveRate=await page.locator("#vidura-audio").evaluate(a=>a.playbackRate);
  assert(Math.abs(liveRate-.95)<.001,path+" moving the slider must immediately adjust audio speed");
  await speed.evaluate(el=>{
   el.value="1.10";
   el.dispatchEvent(new Event("input",{bubbles:true}));
  });
  const rate=await page.locator("#vidura-audio").evaluate(a=>({
   value:a.playbackRate,pitch:a.preservesPitch,webkit:'webkitPreservesPitch' in a?a.webkitPreservesPitch:true
  }));
  assert(Math.abs(rate.value-1.10)<.001&&rate.pitch!==false&&rate.webkit!==false,
   path+" pitch preservation should be enabled: "+JSON.stringify(rate));
  if(wasCollapsed)await page.locator("#vidura-dock-toggle").click();
 }
 console.log("PASS "+path+" aligned search/navigation, verse text and playback settings");
}

async function checkReaderTypographyAndSources(page,path){
 if(path.includes("lalita")){
  const name=page.locator(".name-section .name-summary-grid").first();
  await name.waitFor({state:"attached"});
  const metrics=await name.evaluate(el=>{
   const roman=el.querySelector(".name-roman"),dev=el.querySelector(".name-written");
   const meaning=el.querySelector(".name-essence");
   const style=getComputedStyle(el);
   return {display:style.display,
    devanagariY:dev?.getBoundingClientRect().top,
    iastY:roman?.getBoundingClientRect().top,
    meaningY:meaning?.getBoundingClientRect().top,
    romanSize:roman?parseFloat(getComputedStyle(roman).fontSize):0,
    rowGap:parseFloat(style.rowGap)};
  });
  assert.equal(metrics.display,"flex",
   path+" name summary should have vertical layout: "+JSON.stringify(metrics));
  assert(metrics.iastY>=metrics.devanagariY&&metrics.meaningY>=metrics.iastY&&metrics.romanSize>=13&&metrics.rowGap<=7,
   path+" Sanskrit, IAST and meaning must be stacked and legible: "+JSON.stringify(metrics));
  const details=page.locator(".name-section .name-details.compact-name-row").first();
  await details.locator(":scope > summary").click();
  const word=details.locator(".word-grid.glossary .glossary-row").first();
  await word.waitFor({state:"attached",timeout:10000});
  const row=await word.evaluate(el=>{
   const s=getComputedStyle(el);
   const a=el.querySelector(".word-original").getBoundingClientRect();
   const b=el.querySelector(".word-translation").getBoundingClientRect();
   return {cols:s.gridTemplateColumns.trim().split(/\s+/).length,
    listWidth:el.closest(".word-grid.glossary").getBoundingClientRect().width,
    padding:parseFloat(s.paddingTop),wordRight:a.right,
    meaningLeft:b.left,meaningTop:b.top,wordTop:a.top};
  });
  assert.equal(row.cols,row.listWidth>285?2:1,
   path+" glossary should use adjacent word/meaning columns wherever possible: "+JSON.stringify(row));
  if(row.listWidth>285)assert(row.meaningLeft>=row.wordRight&&Math.abs(row.meaningTop-row.wordTop)<5,
   path+" Sanskrit, IAST and English meaning should be in the same compact row: "+JSON.stringify(row));
  assert(row.padding<=9,path+" word rows should not waste vertical space");
 }else if(path.includes("vidura")){
  await page.waitForFunction(()=>document.querySelector("#vidura-verse")?.options.length===27,{timeout:20000});
  const section=page.locator(".vidura-study-card .vidura-script-panel .vidura-inline-meaning");
  assert.equal(await section.count(),1,path+" meaning should fill the former blank space under the IAST");
  const deeper=section.locator("details.vidura-details");
  await deeper.locator("summary").click();
  const text=await deeper.locator(".vidura-details-body").textContent();
  assert(text.includes("Vyāsa")&&text.includes("humility")&&!text.includes("handout"),
   path+" first prayer needs an independently prepared deeper meaning, not a citation");
  assert.equal(await page.locator("#vidura-progressbar").count(),1,
   path+" the same visible progress row as Lalita must be present");
  await page.locator("#vidura-verse").selectOption("0");
  const second=page.locator(".vidura-study-card .vidura-inline-meaning .vidura-details");
  await second.locator("summary").click();
  assert((await second.locator(".vidura-details-body").textContent()).includes("Nārāyaṇa"),
   path+" second prayer must have a genuine deeper meaning");
  await page.locator("#vidura-verse").selectOption("-1");
 }
 console.log("PASS "+path+" word-by-word, IAST, meaning and player consistency");
}

async function checkViduraReadingModes(page,view){
 await page.waitForFunction(()=>document.querySelector('#vidura-verse')?.options.length===27,{timeout:20000});
 assert.deepEqual(await page.locator('.vidura-view-switcher a').allTextContents(),
  ['Study ślokas','Full Chanting'],view+' same two reading destinations as Lalita');
 assert.equal(await page.locator('.vidura-study-card').count(),1,
  view+' Study shows one selected verse');
 assert.equal(await page.locator('.vidura-study-card .vidura-verse-actions button').count(),3,
  view+' must show Chant here, Play all phrases, and Stop once in the verse header');
 assert.deepEqual(await page.locator('.vidura-study-card .vidura-verse-actions button').allTextContents(),
  ['▶ Chant here','▶ Play all phrases','■ Stop'],
  view+' verse shortcuts should match the Lalita playback controls');
 assert.equal(await page.locator('.vidura-study-card .vidura-chant-stop').isDisabled(),true,
  view+' Stop should be inactive before playback');
 assert.equal(await page.locator('.vidura-part-meaning').count(),4,
  view+' four compact phrase-meaning disclosures');
 assert.equal(await page.locator('.vidura-phrase-audio').count(),4,
  view+' individual listening uses an unobtrusive music icon');
 assert.equal(await page.locator('[data-part="0"]').count(),1,'First phrase must retain audio action');
 await page.locator('.vidura-part-meaning').first().locator('summary').click();
 assert.equal(await page.locator('.vidura-part-meaning[open] .vidura-part-word-grid').count(),1,
  view+' word-by-word remains in the expanded phrase row');
 const sizes=await page.locator('#vidura-part-picker .vidura-part-meaning[open]').first().evaluate(el=>{
  const meaning=el.querySelector('.vidura-phrase-summary-grid>.name-essence');
  const word=el.querySelector('.vidura-part-word>span:last-child');
  return {meaning:parseFloat(getComputedStyle(meaning).fontSize),
   word:word?parseFloat(getComputedStyle(word).fontSize):0};
 });
 assert(sizes.meaning>=17&&sizes.word>=17,
  view+' English phrases and word definitions should be readable: '+JSON.stringify(sizes));
 await page.locator('.vidura-view-switcher [data-vidura-view="full"]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#vidura-verses .vidura-full-card').length===27,{timeout:10000});
 assert.equal(await page.locator('#vidura-verses .vidura-study-phrase').count(),0,
  view+' Full Chanting should not duplicate the study parts');
 assert.equal(await page.locator('#vidura-verses .vidura-full-card .vidura-full-meaning').count(),27,
  view+' keep all 27 readable meanings');
 assert.equal(await page.locator('#vidura-verse').inputValue(),'-1',
  view+' selected verse survives mode switch');
 assert.equal(await page.locator('.vidura-view-switcher [data-vidura-view="full"]').getAttribute('aria-current'),
  'page',view+' Full Chanting tab selected');
 await page.locator('.vidura-view-switcher [data-vidura-view="study"]').click();
 assert.equal(await page.locator('.vidura-study-card').count(),1,
  view+' returning to Study restores one verse');
 console.log('PASS Vidura '+view+' Study ślokas, Full Chanting, compact phrase disclosures, single player');
}

async function checkViduraUnifiedNavigation(page,view){
 await page.waitForFunction(()=>document.querySelector("#vidura-verse")?.options.length===27,{timeout:20000});
 assert.equal(await page.locator(".vidura-study-main > .vidura-reader-toolbar #vidura-search").count(),1,
  view+" Vidura search belongs beside study content, not above player");
 assert.equal(await page.locator(".vidura-study-main > .vidura-reader-toolbar #vedini-reading-language").count(),1,
  view+" the Sanskrit selector must stay with Search");
 assert.equal(await page.locator("#vidura-verse-index.vedini-vidura-verse-nav").count(),1,
  view+" use the same single title-dropdown strip as Lalita");
 const picker=page.locator("#vidura-verse");
 assert.match(await picker.locator("option").first().textContent(),/Prārthanā 1/);
 assert.match(await picker.locator("option").nth(2).textContent(),/Śloka 1/);
 assert.match(await picker.locator("option").last().textContent(),/Śloka 25/);
 const position=await page.evaluate(()=>{
  const box=selector=>document.querySelector(selector).getBoundingClientRect();
  const p=box("#vidura-prev-verse"),s=box("#vidura-verse"),n=box("#vidura-next-verse"),nav=box("#vidura-verse-index");
  return {prev:p,select:s,next:n,nav,viewport:innerWidth};
 });
 const middle=r=>r.top+r.height/2;
 assert(Math.abs(middle(position.prev)-middle(position.select))<4 &&
  Math.abs(middle(position.next)-middle(position.select))<4,
  view+" arrows and dropdown must form a single row: "+JSON.stringify(position));
 assert(position.prev.right<=position.select.left+1 &&
  position.select.right<=position.next.left+1,
  view+" navigation controls cannot overlap");
 assert(position.nav.left>=-3&&position.nav.right<=position.viewport+3,
  view+" navigation must fit the viewport");
 await picker.selectOption("7");
 await page.waitForFunction(()=>document.querySelector("#vidura-player-selection")?.textContent.includes("Śloka 7"),{timeout:12000});
 await picker.selectOption("-1");
 console.log("PASS Vidura "+view+" Lalita-style single-row titled navigation, search/script and verse selection");
}

async function checkIntegratedHeader(page,path){
 const dimensions=await page.evaluate(()=>{
  const header=document.querySelector(".page > .vedini-site-header"),page=document.querySelector(".page");
  const H=header.getBoundingClientRect(),P=page.getBoundingClientRect();
  const bg=getComputedStyle(header).backgroundColor;
  window.scrollTo({top:Math.min(850,document.documentElement.scrollHeight-innerHeight-5),behavior:"instant"});
  const rect=header.getBoundingClientRect();
  return {pageLeft:P.left,pageWidth:P.width,headerLeft:H.left,headerWidth:H.width,background:bg,
   pageScrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,
   scrollY:scrollY,stickyTop:rect.top};
 });
 assert(Math.abs(dimensions.pageLeft-dimensions.headerLeft)<3&&
        Math.abs(dimensions.pageWidth-dimensions.headerWidth)<5,
  path+" header should visually fill the page without floating side gutters: "+JSON.stringify(dimensions));
 assert(!dimensions.background.includes("0.97")&&dimensions.background!=="rgba(0, 0, 0, 0)",
  path+" sticky header must be opaque: "+dimensions.background);
 assert(dimensions.pageScrollWidth<=dimensions.viewport+3,path+" horizontal overflow");
 if(dimensions.scrollY>80)assert(Math.abs(dimensions.stickyTop)<3,path+" header should remain pinned");
 await page.evaluate(()=>window.scrollTo(0,0));
 console.log("PASS "+path+" opaque integrated site header without floating gutters");
}

async function checkDhyanaGuidedRange(page){
 const from=page.locator("#lalita-player-from"),to=page.locator("#lalita-player-to");
 await page.waitForFunction(()=>document.querySelector("#lalita-player-from")?.options.length===187,{timeout:60000});
 const values=await from.evaluate(e=>[...e.options].map(o=>o.value));
 const labels=await from.evaluate(e=>[...e.options].map(o=>o.textContent));
 assert.deepEqual(values.slice(0,4),["d-1","d-2","d-3","d-4"],"Dhyana entries must precede slokas");
 assert.equal(values[4],"s-1","Sloka 1 must follow Dhyana 4");
 assert.equal(values.at(-1),"s-183","All 183 slokas should remain available");
 assert.equal(labels[0],"Dhyāna 1","Dhyana label must be shown in range");
 assert.equal(labels[4],"Śloka 1","Sloka labels must be consistent");
 await page.locator('[data-chant-mode="names"]').click();
 assert.deepEqual(await from.evaluate(e=>[...e.options].map(o=>o.value)),values,"Name by name needs identical full sloka range options");
 await from.selectOption("d-2");
 await to.selectOption("s-3");
 assert.equal(await page.locator("#guided-from").inputValue(),"d-2","Dhyana selection should reach guided audio engine");
 assert.equal(await page.locator("#guided-to").inputValue(),"s-3","Ending sloka should reach guided audio engine");
 await page.locator('[data-chant-mode="repeat"]').click();
 assert.equal(await from.inputValue(),"d-2","Dhyana start should persist when changing modes");
 assert.equal(await to.inputValue(),"s-3","Ending sloka should persist when changing modes");
 await page.locator('[data-chant-mode="names"]').click();
 assert.equal(await from.inputValue(),"d-2","Dhyana start should persist returning to names");
 assert.equal(await to.inputValue(),"s-3","Ending sloka should persist returning to names");
 await page.locator("#lalita-auto-next").uncheck();
 assert.equal(await to.isDisabled(),true,"To should be disabled for single Dhyana");
 // Click the visible transport; the Dhyana phrase playback state should start.
 await page.locator("#dock-play").click();
 await page.waitForFunction(()=>document.querySelector("#dock-track-title")?.textContent.includes("Dhyāna 2"),{timeout:10000});
 assert.equal(await page.locator("#dock-track-title").textContent(),"Dhyāna 2 of 4","Dhyana must be named in player status");
 await page.locator("#dock-stop").click();
 await page.locator("#lalita-auto-next").check();
 console.log("PASS Name-by-name Dhyana 1–4, typed 187-item ranges, mode persistence and Dhyana playback selection");
}

async function checkReadingMenuStyle(page,path){
 const nav=page.locator(".lalita-view-switcher");
 await nav.waitFor();
 const styles=await page.evaluate(()=>{
  const globalLink=document.querySelector(".vedini-site-header .site-tab");
  const localLink=document.querySelector(".lalita-view-switcher a");
  const selected=document.querySelector('.lalita-view-switcher a[aria-current="page"]');
  function style(el){
   const s=getComputedStyle(el),r=el.getBoundingClientRect();
   return {font:s.fontFamily,size:parseFloat(s.fontSize),radius:parseFloat(s.borderTopLeftRadius),bottom:parseFloat(s.borderBottomWidth),height:r.height};
  }
  return {global:style(globalLink),local:style(localLink),selected:selected?style(selected):null};
 });
 assert(styles.local.font.includes("Georgia")&&styles.global.font.includes("Georgia"),path+" both menus should have serif typography");
 assert(styles.local.radius===0,path+" subnavigation should use underlines, not pill buttons: "+JSON.stringify(styles));
 assert(styles.local.size>=13&&styles.local.size<=18,path+" subnav type size should match top nav");
 assert(styles.selected&&styles.selected.bottom>=2,path+" active tab should have an underline");
 assert(styles.local.height>=39,path+" menu links need accessible targets");
 const overlap=await page.evaluate(()=>{
  window.scrollTo({top:850,behavior:"instant"});
  const h=document.querySelector(".vedini-site-header"),
   t=document.querySelector(".study-main-content > .lalita-reader-toolbar"),
   n=document.querySelector(".study-main-content > .sticky-verse-navigation");
  if(!h||!t)return null;
  const H=h.getBoundingClientRect(),T=t.getBoundingClientRect();
  const N=n&&getComputedStyle(n).display!=="none"?n.getBoundingClientRect():null;
  return {headerBottom:H.bottom,toolbarTop:T.top,toolbarBottom:T.bottom,railTop:N?.top,scrollY:scrollY};
 });
 if(overlap&&overlap.scrollY>100){
  assert(overlap.toolbarTop>=overlap.headerBottom-4,path+" tab bar covers site menu: "+JSON.stringify(overlap));
  if(overlap.railTop!==undefined&&overlap.railTop>=0&&overlap.toolbarBottom>=0)
   assert(overlap.railTop>=overlap.toolbarBottom-4,path+" verse rail covers tab bar: "+JSON.stringify(overlap));
 }
 await page.evaluate(()=>window.scrollTo(0,0));
 console.log("PASS matching underline menus and no sticky overlap "+path);
}

async function checkSticky(page,path){
 const result=await page.evaluate(()=>{
  const header=document.querySelector(".vedini-site-header");
  const css=getComputedStyle(header);
  window.scrollTo({top:Math.min(900,document.documentElement.scrollHeight-innerHeight-10),behavior:"instant"});
  return {position:css.position,scrollY:window.scrollY};
 });
 await page.waitForTimeout(250);
 const top=await page.locator(".vedini-site-header").evaluate(h=>h.getBoundingClientRect().top);
 assert.equal(result.position,"sticky",path+" header must be sticky");
 if(result.scrollY>60)assert(Math.abs(top)<3,path+" header should stay at top while scrolling: "+top);
 return top;
}
async function reader(path,modeAttribute,nextId,rangeId,expectedMode){
 const {page,errors}=await open(path,{width:1280,height:800});
 try{
  const player=page.locator(".vedini-compact-player");
  await player.waitFor();
  await page.waitForFunction(id=>document.getElementById(id)?.options.length>1,rangeId,{timeout:60000});
  await page.waitForTimeout(150);
  if(path.includes("lalita"))await checkReadingMenuStyle(page,path);
  if(path.includes("lalita"))await checkTitledLalitaDropdown(page);
  if(path.includes("lalita"))await checkReaderTypographyAndSources(page,path);
  if(path.includes("lalita"))await checkReaderLayoutAndSpeed(page,path);
  if(path.includes("lalita"))await checkWideReaderToolbar(page,path);
  if(path.includes("vidura"))await checkViduraUnifiedNavigation(page,"desktop");
  if(path.includes("vidura"))await checkReaderTypographyAndSources(page,path);
  if(path.includes("vidura"))await checkReaderLayoutAndSpeed(page,path);
  if(path.includes("vidura"))await checkWideReaderToolbar(page,path);
  if(path.includes("vidura"))await checkViduraReadingModes(page,"desktop");
  await checkIntegratedHeader(page,path);
  assert.equal(await page.locator(".vedini-reader-context").count(),0,path+" rejected collection bar");
  await checkSticky(page,path);
  await page.evaluate(()=>window.scrollTo(0,0));
  const from=await player.boundingBox();
  assert(from&&from.height<800,path+" player too tall: "+from?.height);
  const initial=await page.locator("#"+nextId).isChecked();
  assert(initial,path+" auto next should be explicit and enabled initially");
  await page.locator("#"+nextId).uncheck();
  const toDisabled=await page.locator("#"+rangeId).isDisabled();
  assert(toDisabled,path+" end range should disable in single verse mode");
  await page.locator("#"+nextId).check();
  assert(!(await page.locator("#"+rangeId).isDisabled()),path+" end range should reenable");
  await page.locator('['+modeAttribute+'="'+expectedMode+'"]').click();
  assert.equal(await page.locator('['+modeAttribute+'="'+expectedMode+'"]').getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator('['+modeAttribute+']').count(),2,path+" must show exactly two chanting modes");
  const after=await player.boundingBox();
  assert(after&&Math.abs(after.height-from.height)<115,path+" player layout changed too much between modes: "+from.height+" "+after?.height);
  if(path.includes("lalita")){
   assert.equal(await page.locator(".chanting-panels").getAttribute("data-mode"),"guided");
   assert(await page.locator("#verse-cards .card").count()>0,"Lalita verse should still be visible in name mode");
   assert.equal(await page.locator("#reader-print").count(),0,"Print Reading must be removed");
   assert.equal(await page.locator(".vedini-engine-controls:visible").count(),0,"Legacy player engine must stay hidden");
   assert.equal(await page.locator("#guided-play:visible, #practice-play:visible").count(),0,"Do not display duplicate playback buttons");
   assert.equal(await page.locator(".vedini-unified-fields select").count(),4,"Both modes must share one four-field player form");
   await page.locator("#lalita-player-repeat").selectOption("3");
   assert.equal(await page.locator("#guided-name-repeat").inputValue(),"3","Repeat choice must reach the MSS engine");
   await page.locator('[data-chant-mode="repeat"]').click();
   assert.equal(await page.locator(".vedini-unified-fields select").count(),4,"Full śloka must preserve the same four fields");
   await checkDhyanaGuidedRange(page);
  }else{
   assert.equal(await page.locator("#vidura-mode").inputValue(),"practice");
   assert.equal(await page.locator(".vidura-reader-intro, .vidura-intro.vedini-reader-intro").count(),1);
  }
  assert(errors.length===0,path+" unexpected JavaScript errors: "+errors.join("; "));
  console.log("PASS desktop "+path+" sticky header, two modes, auto-next, stable player");
  results.push(path);
 }finally{await page.close();}
}
async function checkSeparateLalitaViews(){
 const {page,errors}=await open("/lalita/",{width:1280,height:800});
 try{
  await page.waitForFunction(()=>document.querySelector("#verse-cards .card")&&document.querySelector("#lalita-player-from")?.options.length>4,{timeout:60000});
  assert.equal(await page.locator("#divine-names-panel").count(),0,"Unrequested in-page Divine Names view must be absent");
  const links=page.locator(".lalita-view-switcher a");
  assert.deepEqual(await links.allTextContents(),["Study ślokas","Full Chanting","Divine Names"],"Original three reading destinations must remain separate");
  assert.equal(await page.locator("#practice-dock").count(),1,"The study player should be unchanged");
  await page.locator('.lalita-view-switcher a[href="./names.html"]').click();
  await page.waitForURL(/\/lalita\/names\.html/,{timeout:15000});
  assert.equal(await page.locator("#name-rows").count(),1,"Divine Names table must be restored at its original URL");
  await page.waitForFunction(()=>document.querySelectorAll("#name-rows tr").length>100,{timeout:35000});
  assert.equal(await page.locator('.lalita-view-switcher a[href="./index.html?mode=full"]').count(),1,"Divine Names must link to Full Chanting");
  assert.equal(await page.locator(".namavali-main-content").count(),1,"Original Divine Names layout should be preserved");
  const nameBar=await page.evaluate(()=>{
   const t=document.querySelector(".namavali-main-content>.lalita-reader-toolbar").getBoundingClientRect();
   const tabs=document.querySelector(".namavali-main-content .lalita-view-switcher").getBoundingClientRect();
   const search=document.querySelector("#name-q").getBoundingClientRect();
   const script=document.querySelector(".namavali-main-content .vedini-reading-controls").getBoundingClientRect();
   return {tabsBottom:tabs.bottom,tabsRight:tabs.right,tabsTop:tabs.top,
    searchTop:search.top,searchLeft:search.left,searchRight:search.right,
    scriptLeft:script.left,barRight:t.right};
  });
  const namesOnSameRow=Math.abs(nameBar.tabsTop-nameBar.searchTop)<35;
  assert((namesOnSameRow?nameBar.tabsRight<=nameBar.searchLeft+4:nameBar.tabsBottom<=nameBar.searchTop+4)&&
   nameBar.searchRight<=nameBar.scriptLeft+4&&nameBar.scriptLeft<=nameBar.barRight,
   "Divine Names tab/Search/script controls must not overlap: "+JSON.stringify(nameBar));

  await page.locator("#vedini-reading-language").selectOption("kn");
  const namavali=await page.evaluate(()=>{
    const script=document.querySelector(".namavali-dev[lang='kn']");
    const meaning=document.querySelector(".name-ref-table td:nth-child(3)[lang='kn']");
    const benefit=document.querySelector(".name-ref-table td.benefit");
    const bar=document.querySelector(".namavali-main-content .lalita-reader-toolbar").getBoundingClientRect();
    const pick=document.querySelector(".namavali-main-content .vedini-reading-controls").getBoundingClientRect();
    return {scriptWeight:Number(getComputedStyle(script).fontWeight),
      meaningWeight:Number(getComputedStyle(meaning).fontWeight),
      benefitSize:parseFloat(getComputedStyle(benefit).fontSize),
      pickerRight:pick.right,barRight:bar.right};
  });
  assert(namavali.scriptWeight>=600&&namavali.meaningWeight>=600&&
    namavali.benefitSize<=17&&namavali.pickerRight<=namavali.barRight+3,
    "Nāmāvalī Kannada boldness and balanced English benefit: "+JSON.stringify(namavali));
  await page.locator("#vedini-reading-language").selectOption("dev");
  await checkReadingMenuStyle(page,"/lalita/names.html");
  assert(errors.length===0,"Lalita separate-page navigation errors: "+errors.join("; "));
  console.log("PASS original standalone Divine Names page, 1000-name content and Full Chanting link");
 }finally{await page.close();}
 const {page:full,errors:fullErrors}=await open("/lalita/chant.html",{width:1280,height:800});
 try{
  await full.waitForURL(/\/lalita\/index\.html\?mode=full/,{timeout:15000});
  await full.waitForFunction(()=>document.querySelectorAll("#verse-cards .full-verse-card").length===183,{timeout:60000});
  assert.equal(await full.locator("#reader-mode").inputValue(),"full","Full Chanting must render its existing full reading mode");
  assert.equal(await full.locator('.lalita-view-switcher a[data-lalita-tab="full"]').getAttribute("aria-current"),"page","Full Chanting navigation must be active");
  assert.equal(await full.locator('.lalita-view-switcher a[href="./names.html"]').count(),1,"Full Chanting must link back to Divine Names");
  await checkReadingMenuStyle(full,"/lalita/chant.html");
  assert(fullErrors.length===0,"Full Chanting errors: "+fullErrors.join("; "));
  console.log("PASS Full Chanting route and all 183 verses in original full reading mode");
 }finally{await full.close();}
}

try{
 for(const path of ["/","/library.html"]){
  const {page,errors}=await open(path,{width:1280,height:800});
  try{
   await checkSticky(page,path);
   await checkLibraryMenu(page,path);
   assert(errors.length===0,path+" page errors: "+errors.join("; "));
   console.log("PASS desktop "+path+" sticky navigation");
  }finally{await page.close();}
 }
 for(const width of [390,768,1280]){
  const {page,errors}=await open("/",{width,height:844});
  try{
   const hero=page.locator(".home-hero");
   const cards=page.locator(".home-launch-card");
   assert.equal(await cards.count(),3,"Home should present Lalitā, Viduranīti and Kagga");
   assert.equal(await cards.locator('a[href="kagga/?mode=study"]').count(),1,"Kagga guide must be reachable from Home");
   const geometry=await page.evaluate(()=>{
    const hero=document.querySelector(".home-hero").getBoundingClientRect();
    const cards=[...document.querySelectorAll(".home-launch-card")].map(e=>e.getBoundingClientRect());
    return {heroHeight:hero.height,heroBottom:hero.bottom,firstCardTop:cards[0].top,
     secondCardTop:cards[1].top,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert(geometry.scrollWidth<=geometry.viewport+3,"Home mobile horizontal overflow: "+JSON.stringify(geometry));
   assert(geometry.heroHeight<(width<=390?250:360),"Home hero should be compact: "+JSON.stringify(geometry));
   assert(geometry.firstCardTop>=geometry.heroBottom-3,"Collection actions should immediately follow the hero");
   assert(geometry.firstCardTop<(width<=390?550:480),"Quick launch cards should appear high on the page: "+JSON.stringify(geometry));
   for(const suffix of ["lalita","vidura"]){
    const card=page.locator(".home-launch-card").filter({has:page.locator('h3', {hasText:suffix==="lalita"?"Lalitā Sahasranāma":"Viduranītiḥ"})});
    assert.equal(await card.locator('a.home-launch-audio').count(),1,"Listen entry is needed for "+suffix);
    assert.equal(await card.locator('a.home-launch-learn').count(),1,"Learn entry is needed for "+suffix);
    assert((await card.locator('a.home-launch-audio').getAttribute('href')).endsWith("?mode=full"),"Listen must open existing full chanting");
    assert((await card.locator('a.home-launch-learn').getAttribute('href')).endsWith("?mode=study"),"Learn must open study mode");
   }
   assert.equal(errors.length,0,"Home console errors: "+errors.join("; "));
   console.log("PASS home quick launch at "+width+"px");
  }finally{await page.close();}
 }
 await reader("/lalita/","data-chant-mode","lalita-auto-next","lalita-player-to","names");
 await reader("/vidura/","data-vidura-mode","vidura-auto-next","vidura-range-to","practice");
 await checkSeparateLalitaViews();
 for(const path of ["/lalita/","/vidura/"]){
  const {page,errors}=await open(path,{width:390,height:844});
  try{
   await page.locator(".vedini-compact-player").waitFor();
   await checkSticky(page,path+" mobile");
   if(path.includes("vidura")){
    await page.evaluate(()=>window.scrollTo(0,0));
    await checkViduraUnifiedNavigation(page,"mobile");
    await checkViduraReadingModes(page,"mobile");
   }
   if(path.includes("lalita")){
    const el=page.locator(".name-section .name-summary-grid").first();
    await el.waitFor({state:"attached"});
    const m=await el.evaluate(n=>{
     const style=getComputedStyle(n);
     return {columns:style.gridTemplateColumns.trim().split(/\s+/).length,gap:parseFloat(style.rowGap)};
    });
    assert(m.columns===1&&m.gap<=4,path+" mobile name rows should stack tightly: "+JSON.stringify(m));
    const details=page.locator(".name-section .name-details.compact-name-row").first();
    await details.locator(":scope > summary").click();
    const w=details.locator(".word-grid.glossary .glossary-row").first();
    await w.waitFor({state:"attached",timeout:10000});
    assert((await w.evaluate(n=>parseFloat(getComputedStyle(n).paddingTop)))<=9,
     path+" mobile word-by-word should be compact");
    const row=await w.evaluate(el=>({
     cols:getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
     width:el.closest(".word-grid.glossary").getBoundingClientRect().width
    }));
    assert.equal(row.cols,row.width>285?2:1,
     path+" compact word meanings should stay side-by-side when there is room: "+JSON.stringify(row));
   }
   await page.evaluate(()=>window.scrollTo(0,0));
   await checkReaderLayoutAndSpeed(page,path+" mobile");
   await checkLibraryMenu(page,path+" mobile");
   const dims=await page.evaluate(()=>({
    viewport:innerWidth,
    content:document.documentElement.scrollWidth,
    player:document.querySelector(".vedini-compact-player").getBoundingClientRect().width,
    siteTop:document.querySelector(".vedini-site-header").getBoundingClientRect().top
   }));
   assert(dims.content<=dims.viewport+3,path+" horizontal overflow: "+JSON.stringify(dims));
   assert(dims.player<=dims.viewport+3,path+" mobile player exceeds viewport");
   assert(errors.length===0,path+" mobile page errors: "+errors.join("; "));
   console.log("PASS mobile "+path+" sticky navigation, player width, no horizontal overflow");
  }finally{await page.close();}
 }
 console.log("All Vedini browser smoke checks passed.");
}catch(error){
 console.error("Vedini UI smoke failed:",error);
 process.exitCode=1;
}finally{
 await browser.close();
}
