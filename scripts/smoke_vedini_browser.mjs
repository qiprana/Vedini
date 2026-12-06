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
  }else{
   assert.equal(await page.locator("#vidura-mode").inputValue(),"practice");
   assert.equal(await page.locator(".vidura-reader-intro, .vidura-intro.vedini-reader-intro").count(),1);
  }
  assert(errors.length===0,path+" unexpected JavaScript errors: "+errors.join("; "));
  console.log("PASS desktop "+path+" sticky header, two modes, auto-next, stable player");
  results.push(path);
 }finally{await page.close();}
}
async function checkLalitaNamesAndKannada(){
 const {page,errors}=await open("/lalita/",{width:1280,height:800});
 try{
  await page.waitForFunction(()=>document.querySelector("#verse-cards .card")&&document.querySelector("#lalita-player-from")?.options.length>4,{timeout:60000});
  const initial=page.url();
  await page.locator('[data-lalita-panel="names"]').click();
  assert(page.url().includes("#divine-names"),"Divine Names should be a reader view, not a separate HTML page");
  assert.equal(await page.locator("#practice-dock").count(),1,"The same chanting player must remain visible");
  assert.equal(await page.locator("#divine-names-panel").isVisible(),true,"Divine Names must open within the same reader");
  await page.waitForFunction(()=>document.querySelectorAll("#divine-names-rows tr").length>=190,{timeout:30000});
  assert.equal(await page.locator("#divine-names-rows tr").count(),200,"Default directory should show names 1–200");
  await page.locator("#kn").click();
  await page.waitForTimeout(100);
  const kannada=await page.evaluate(()=>{
   const row=document.querySelector("#divine-names-rows tr");
   return {
    meaning:row?.querySelector("td.meaning")?.textContent,
    benefitVisible:row?.querySelector("td.benefit-only")?getComputedStyle(row.querySelector("td.benefit-only")).display!=="none":null,
    number:row?.querySelector("td.number")?.textContent
   };
  });
  assert(/[\u0c80-\u0cff]/u.test(kannada.meaning||""),"Kannada meaning must appear in Divine Names view");
  assert.equal(kannada.benefitVisible,false,"English-only benefits must not be visible in Kannada mode");
  await page.locator('[data-lalita-panel="study"]').click();
  assert.equal(await page.locator("#divine-names-panel").isVisible(),false,"Study returns without navigation to another page");
  assert(await page.locator("#verse-cards .name-essence").count()>0,"Study must retain name-by-name meanings");
  assert.equal(await page.locator("#verse-cards .name-benefit-line").count(),0,"No English-only benefits in Kannada śloka study");
  assert.equal(await page.locator("#practice-dock").count(),1,"Player remains identical after changing views");
  assert(errors.length===0,"Lalita Divine Names / Kannada page errors: "+errors.join("; "));
  console.log("PASS Divine Names stays in reader with one player; Kannada-only meanings and no English-only benefits");
 }finally{await page.close();}
 const legacy=await browser.newPage();
 try{
  await legacy.goto(root+"/lalita/names.html",{waitUntil:"domcontentloaded",timeout:30000});
  await legacy.waitForURL(/index\.html#divine-names/,{timeout:15000});
  assert.equal(await legacy.locator(".vedini-compact-player").count(),1,"Legacy URL must redirect to shared player");
  console.log("PASS legacy Divine Names URL redirects to unified reader");
 }finally{await legacy.close();}
}

try{
 for(const path of ["/","/library.html"]){
  const {page,errors}=await open(path,{width:1280,height:800});
  try{
   await checkSticky(page,path);
   assert(errors.length===0,path+" page errors: "+errors.join("; "));
   console.log("PASS desktop "+path+" sticky navigation");
  }finally{await page.close();}
 }
 await reader("/lalita/","data-chant-mode","lalita-auto-next","lalita-player-to","names");
 await reader("/vidura/","data-vidura-mode","vidura-auto-next","vidura-range-to","practice");
 await checkLalitaNamesAndKannada();
 for(const path of ["/lalita/","/vidura/"]){
  const {page,errors}=await open(path,{width:390,height:844});
  try{
   await page.locator(".vedini-compact-player").waitFor();
   await checkSticky(page,path+" mobile");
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
