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
  }else{
   assert.equal(await page.locator("#vidura-mode").inputValue(),"practice");
   assert.equal(await page.locator(".vidura-reader-intro, .vidura-intro.vedini-reader-intro").count(),1);
  }
  assert(errors.length===0,path+" unexpected JavaScript errors: "+errors.join("; "));
  console.log("PASS desktop "+path+" sticky header, two modes, auto-next, stable player");
  results.push(path);
 }finally{await page.close();}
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
 await reader("/lalita/","data-chant-mode","lalita-auto-next","practice-to","names");
 await reader("/vidura/","data-vidura-mode","vidura-auto-next","vidura-range-to","practice");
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
