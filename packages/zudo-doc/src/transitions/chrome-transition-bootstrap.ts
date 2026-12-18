import { AFTER_NAVIGATE_EVENT, BEFORE_SWAP_EVENT } from "./page-events.js";

/**
 * Visual snapshot policy plus post-swap media recovery; persistence and
 * sidebar state keep their owners.
 *
 * zfb's client router parses the next page with `DOMParser`, so a `<video>` /
 * `<audio>` runs its resource selection in that inert document, fails with
 * NETWORK_NO_SOURCE and never retries after adoption (#4933). Re-running
 * `load()` on those elements after the swap makes them fetch their source.
 */
export function buildChromeTransitionBootstrap(): string {
  return `(function(){
if(document.__zdChromeTransitionPolicy)return;
document.__zdChromeTransitionPolicy=true;
function identity(doc){
var sidebar=doc.getElementById("desktop-sidebar");
var context=sidebar&&sidebar.querySelector("[data-sidebar-context]");
var band=doc.querySelector("[data-zd-nav-section]");
return {section:band&&band.getAttribute("data-zd-nav-section"),context:band&&!band.hasAttribute("data-zd-nosidebar")&&context&&context.getAttribute("data-sidebar-context")};
}
document.addEventListener(${JSON.stringify(BEFORE_SWAP_EVENT)},function(ev){
var incoming=ev.newDocument;
if(!incoming||incoming.nodeType!==9)return;
var from=identity(document),to=identity(incoming);
var stationary=!!from.section&&!!from.context&&from.section===to.section&&from.context===to.context;
incoming.documentElement.setAttribute("data-zd-sidebar-transition",stationary?"stationary":"changing");
});
document.addEventListener(${JSON.stringify(AFTER_NAVIGATE_EVENT)},function(){
var media=document.querySelectorAll("video,audio");
for(var i=0;i<media.length;i++){
var el=media[i];
if(el.networkState===3&&typeof el.load==="function")el.load();
}
});
})();`;
}
