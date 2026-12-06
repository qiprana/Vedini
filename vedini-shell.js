/* Shared Vedini shell: keep navigation visible and align reading anchors.
   No collection-specific controls or audio state are modified here. */
(function(){
 "use strict";
 function init(){
  const header=document.querySelector(".page > .vedini-site-header");
  if(!header)return;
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