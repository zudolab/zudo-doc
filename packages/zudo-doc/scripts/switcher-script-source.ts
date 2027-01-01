// Package-build input only. Consumers import the generated string constants.
import { switchLocaleHref } from "../src/i18n-version/switcher-url-state.js";
import { computeVersionSwitcherState } from "../src/i18n-version/switcher-url-state.js";
import { AFTER_NAVIGATE_EVENT } from "../src/transitions/page-events.js";
import { CURRENT_PATH_SCRIPT_PRELUDE } from "../src/current-path/index.js";
import { UNAVAILABLE_VERSIONS_ATTR } from "../src/version-availability/index.js";

// Headers persist across same-language swaps. Inspect the live body on every
// refresh, since a static host can serve 404.html at any (even docs-like) URL.
const SWITCHER_PATH = `${CURRENT_PATH_SCRIPT_PRELUDE}
function switcherPath(config,lang){
if(document.querySelector("main .zd-not-found")){
return config.base+(lang===config.defaultLocale?"":"/"+lang)+"/404";
}
return readCurrentPath(CURRENT_PATH_DATASET_KEY);
}`;

export const LANGUAGE_SWITCHER_INIT_SCRIPT = `(function(){
var FLAG="__zdLanguageSwitcherInit";
${SWITCHER_PATH}
var switchLocaleHref=${switchLocaleHref.toString()};
function close(c,restoreFocus){
var toggle=c.querySelector("[data-language-toggle]");
var menu=c.querySelector("[data-language-menu]");
if(!toggle||!menu)return;
if(menu.open)menu.close();
toggle.setAttribute("aria-expanded","false");
if(restoreFocus)toggle.focus({preventScroll:true});
}
function refresh(){
var containers=document.querySelectorAll("[data-language-switcher]");
for(var i=0;i<containers.length;i++){
var c=containers[i];
close(c,false);
if(!c.hasAttribute("data-default-locale"))continue;
var config={base:c.getAttribute("data-base")||"",defaultLocale:c.getAttribute("data-default-locale")||"",trailingSlash:c.getAttribute("data-trailing-slash")==="true"};
var currentLang=c.getAttribute("data-current-locale")||config.defaultLocale;
var path=switcherPath(config,currentLang);
var anchors=c.querySelectorAll("a[lang]");
for(var j=0;j<anchors.length;j++){
var a=anchors[j];
var target=a.getAttribute("lang");
if(!target)continue;
a.setAttribute("href",switchLocaleHref(path,config,currentLang,target));
}
}
}
if(window[FLAG]){window[FLAG]();return;}
window[FLAG]=refresh;
document.addEventListener("click",function(e){
var target=e.target;
var c=target.closest&&target.closest("[data-language-switcher]");
if(!c)return;
var menu=c.querySelector("[data-language-menu]");
if(!menu)return;
var toggle=target.closest("[data-language-toggle]");
if(toggle){
if(menu.open){close(c,true);return;}
menu.showModal();
toggle.setAttribute("aria-expanded","true");
var current=menu.querySelector("[aria-current]");
if(current)current.focus();
return;
}
if(target===menu){
var r=menu.getBoundingClientRect();
if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close(c,true);
}else if(target.closest("[data-language-close],[aria-current]"))close(c,true);
else if(target.closest("a[lang]"))close(c,false);
});
document.addEventListener("cancel",function(e){
if(e.target.matches&&e.target.matches("[data-language-menu]")){
e.preventDefault();
close(e.target.closest("[data-language-switcher]"),true);
}
},true);
document.addEventListener("keydown",function(e){
if(e.isComposing||e.defaultPrevented)return;
var menu=e.target.closest&&e.target.closest("[data-language-menu][open]");
if(!menu)return;
if(e.key==="Escape"){
e.preventDefault();
close(menu.closest("[data-language-switcher]"),true);
return;
}
var rows=Array.from(menu.querySelectorAll("[lang]"));
var i=rows.indexOf(e.target);
if(!rows.length)return;
if(e.key==="Home")i=0;
else if(e.key==="End")i=rows.length-1;
else if(e.key==="ArrowDown")i=(i+1)%rows.length;
else if(e.key==="ArrowUp")i=i<=0?rows.length-1:i-1;
else return;
e.preventDefault();
rows[i].focus();
});
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",refresh);}else{refresh();}
document.addEventListener(${JSON.stringify(AFTER_NAVIGATE_EVENT)},refresh);
})();`;

export const VERSION_SWITCHER_REWIRE_SCRIPT = `(function(){
var FLAG="__zdVersionSwitcherRewire";
if(window[FLAG])return;
window[FLAG]=true;
var ATTR=${JSON.stringify(UNAVAILABLE_VERSIONS_ATTR)};
${SWITCHER_PATH}
var computeVersionSwitcherState=${computeVersionSwitcherState.toString()};
function setActive(a,active){
a.classList.toggle("font-bold",active);
a.classList.toggle("text-accent",active);
a.classList.toggle("text-fg",!active);
if(active){a.setAttribute("aria-current","page");}else{a.removeAttribute("aria-current");}
}
function setDisabled(a,disabled,unavailableLabel){
a.classList.toggle("hover:bg-accent/10",!disabled);
a.classList.toggle("hover:underline",!disabled);
a.classList.toggle("focus-visible:underline",!disabled);
a.classList.toggle("text-muted/50",disabled);
a.classList.toggle("cursor-not-allowed",disabled);
a.classList.toggle("pointer-events-none",disabled);
if(disabled){
a.setAttribute("aria-disabled","true");
a.setAttribute("tabindex","-1");
a.setAttribute("title",unavailableLabel);
a.classList.remove("font-bold","text-accent","text-fg");
a.removeAttribute("aria-current");
}else{
a.removeAttribute("aria-disabled");
a.removeAttribute("tabindex");
a.removeAttribute("title");
}
}
function rewire(){
var articleEl=document.querySelector("["+ATTR+"]");
var hasAvailabilityData=articleEl!==null;
var unavailableSlugs=hasAvailabilityData?(articleEl.getAttribute(ATTR)||"").split(",").filter(Boolean):[];
var containers=document.querySelectorAll("[data-version-rewire]");
for(var i=0;i<containers.length;i++){
var c=containers[i];
var config={base:c.getAttribute("data-base")||"",defaultLocale:c.getAttribute("data-default-locale")||"",trailingSlash:c.getAttribute("data-trailing-slash")==="true",currentLocale:c.getAttribute("data-current-locale")||""};
var unavailableLabel=c.getAttribute("data-unavailable-label")||"";
var versionAnchors=c.querySelectorAll("[data-version-slug]");
var slugs=[];
for(var j=0;j<versionAnchors.length;j++){
var s=versionAnchors[j].getAttribute("data-version-slug");
if(s)slugs.push(s);
}
var state=computeVersionSwitcherState(switcherPath(config,config.currentLocale),config,slugs);
var latest=c.querySelector("[data-version-latest]");
if(latest){
latest.setAttribute("href",state.latestHref);
setActive(latest,state.activeVersion===null);
}
for(var k=0;k<versionAnchors.length;k++){
var a=versionAnchors[k];
var slug=a.getAttribute("data-version-slug");
if(!slug)continue;
var href=state.versionHrefs[slug];
if(href!=null)a.setAttribute("href",href);
if(hasAvailabilityData){
var disabled=unavailableSlugs.indexOf(slug)!==-1;
setDisabled(a,disabled,unavailableLabel);
if(!disabled)setActive(a,state.activeVersion===slug);
}else{
var alreadyDisabled=a.getAttribute("aria-disabled")==="true";
if(!alreadyDisabled)setActive(a,state.activeVersion===slug);
}
}
var label=c.querySelector("[data-version-trigger-label]");
if(label){
if(state.activeVersion===null){
if(latest)label.textContent=latest.textContent;
}else{
var activeLabel=null;
for(var m=0;m<versionAnchors.length;m++){
if(versionAnchors[m].getAttribute("data-version-slug")===state.activeVersion){activeLabel=versionAnchors[m].textContent;break;}
}
label.textContent=activeLabel!=null?activeLabel:state.activeVersion;
}
}
}
}
// The initial call is deferred to DOMContentLoaded when the script (inline in
// <header>, which parses before <article>) would otherwise run before the
// article element exists. Running early would read a missing ATTR as "no
// unavailable slugs" and clobber the SSR-correct disabled state with
// everything-enabled — a first-paint variant of the bug this rewire exists
// to fix (see the doc comment above; SSR already rendered the right state for
// this page, so a brief deferral loses nothing).
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",rewire);}else{rewire();}
document.addEventListener(${JSON.stringify(AFTER_NAVIGATE_EVENT)},rewire);
})();`;
