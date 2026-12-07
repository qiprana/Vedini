/* Shared Vedini shell: keep navigation visible and align reading anchors.
   No collection-specific controls or audio state are modified here. */
(function(){
 "use strict";
 function initLibraryMenu(header){
  const nav=header.querySelector(".site-tabs");
  const library=Array.from(nav?.querySelectorAll("a.site-tab")||[]).find(link=>{
   try{return new URL(link.href).pathname.endsWith("/library.html");}catch(_){return false;}
  });
  if(!library||library.parentElement.classList.contains("vedini-library-nav"))return;
  const holder=document.createElement("div");
  holder.className="vedini-library-nav";
  const parent=library.parentNode;
  parent.insertBefore(holder,library);
  holder.append(library);
  const button=document.createElement("button");
  button.type="button";
  button.className="vedini-library-toggle";
  button.textContent="⌄";
  button.setAttribute("aria-label","Show available Vedini chantings");
  button.setAttribute("aria-expanded","false");
  button.setAttribute("aria-controls","vedini-library-options");
  const panel=document.createElement("div");
  panel.id="vedini-library-options";
  panel.className="vedini-library-menu";
  panel.setAttribute("aria-label","Available Vedini collections");
  const heading=document.createElement("span");
  heading.className="vedini-library-menu-heading";
  heading.textContent="Available chantings";
  panel.append(heading);
  // Only published collections belong in this quick-access menu.
  const collections=[
   ["Lalitā Sahasranāma","lalita/?mode=study"],
   ["Viduranītiḥ","vidura/index.html"]
  ];
  for(const [label,path] of collections){
   const link=document.createElement("a");
   link.href=new URL(path,library.href).href;
   link.textContent=label;
   link.className="vedini-library-menu-link";
   if(location.pathname.includes(path.slice(0,path.indexOf("/"))+"/")){
    link.setAttribute("aria-current","page");
   }
   panel.append(link);
  }
  const all=document.createElement("a");
  all.href=library.href;
  all.className="vedini-library-menu-all";
  all.textContent="Browse all collections";
  panel.append(all);
  holder.append(button,panel);
  // Ignore the incidental focus event caused by a touch/mouse press.
  // Otherwise focusin opens the panel before click, and click closes it.
  let pointerFocusing=false;
  holder.addEventListener("pointerdown",()=>{pointerFocusing=true;});
  holder.addEventListener("pointerup",()=>{pointerFocusing=false;});
  holder.addEventListener("pointercancel",()=>{pointerFocusing=false;});
  function setOpen(open){
   holder.classList.toggle("is-open",open);
   button.setAttribute("aria-expanded",String(open));
  }
  holder.addEventListener("pointerenter",event=>{
   if(event.pointerType==="mouse")setOpen(true);
  });
  holder.addEventListener("pointerleave",event=>{
   // A mouse-click leaves focus on the menu button. Close on pointer exit
   // regardless, otherwise the dropdown can get stuck open over page controls.
   if(event.pointerType==="mouse")setOpen(false);
  });
  holder.addEventListener("focusin",()=>{if(!pointerFocusing)setOpen(true);});
  holder.addEventListener("focusout",event=>{
   if(!holder.contains(event.relatedTarget))setOpen(false);
  });
  button.addEventListener("click",()=>setOpen(!holder.classList.contains("is-open")));
  holder.addEventListener("keydown",event=>{
   if(event.key==="Escape"){button.focus();setOpen(false);event.preventDefault();}
  });
  document.addEventListener("pointerdown",event=>{
   if(!holder.contains(event.target))setOpen(false);
  });
 }
 function init(){
  const header=document.querySelector(".page > .vedini-site-header");
  if(!header)return;
  initLibraryMenu(header);
  const root=document.documentElement;
  let ticking=false;
  function measure(){
   const height=Math.ceil(header.getBoundingClientRect().height);
   root.style.setProperty("--vedini-site-header-height",height+"px");
  }
  function syncScrolled(){
   ticking=false;
   header.classList.toggle("vedini-scrolled",window.scrollY>10);
  }
  function onScroll(){
   if(!ticking){ticking=true;window.requestAnimationFrame(syncScrolled);}
  }
  measure();
  syncScrolled();
  if("ResizeObserver" in window)new ResizeObserver(measure).observe(header);
  window.addEventListener("resize",measure,{passive:true});
  window.addEventListener("scroll",onScroll,{passive:true});
  if(document.fonts?.ready)document.fonts.ready.then(measure);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
 else init();
})();