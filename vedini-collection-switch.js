/* Vedini collection switcher
 * The same navigation is used on every chanting/study page.
 * Add a collection here when its reader is ready for visitors.
 * On desktop with a small library, navigation is one click;
 * on mobile or as the library grows, it is a compact dropdown.
 */
(function(){
  "use strict";
  const collections=[
    {id:"lalita",label:"Lalitā Sahasranāma",shortLabel:"Lalitā",path:"lalita/index.html"},
    {id:"vidura",label:"Viduranītiḥ",shortLabel:"Viduranīti",path:"vidura/index.html"}
  ];
  function create(tag,className,text){
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function initialize(mount){
    if(mount.dataset.ready==="true")return;
    const current=mount.dataset.collection;
    if(!collections.some(item=>item.id===current))return;
    const root=mount.dataset.siteRoot||"../";
    const href=path=>new URL(root+path,document.baseURI).href;
    const title=create("span","vedini-collection-switch-label","Collections");
    const quick=create("span","vedini-collection-quick");
    for(const item of collections){
      const active=item.id===current;
      const chip=create(active?"span":"a",
        "vedini-collection-chip"+(active?" is-current":""),
        item.shortLabel);
      if(active)chip.setAttribute("aria-current","page");
      else chip.href=href(item.path);
      chip.title=item.label;
      quick.append(chip);
    }
    const mobile=create("label","vedini-collection-picker");
    mobile.append(create("span","vedini-collection-picker-label","Switch collection"));
    const select=create("select","vedini-collection-select");
    select.setAttribute("aria-label","Switch to another Vedini collection");
    for(const item of collections){
      const option=create("option","",item.label);
      option.value=item.id;
      option.selected=item.id===current;
      select.append(option);
    }
    select.addEventListener("change",()=>{
      const target=collections.find(item=>item.id===select.value);
      if(target&&target.id!==current)window.location.assign(href(target.path));
    });
    mobile.append(select);
    mount.dataset.layout=collections.length>3?"select":"quick";
    mount.append(title,quick,mobile);
    mount.dataset.ready="true";
  }
  function init(){
    document.querySelectorAll("[data-vedini-collection-switch]").forEach(initialize);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
